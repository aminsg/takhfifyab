package ir.takhfifyab.app

import android.Manifest
import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Build
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import okhttp3.Cookie
import okhttp3.CookieJar
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar
import java.util.UUID
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean

class DiscountAlertReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action ?: ACTION_CHECK
        val cfg = loadConfig(context)
        if (
            action == Intent.ACTION_BOOT_COMPLETED ||
            action == Intent.ACTION_MY_PACKAGE_REPLACED ||
            action == ACTION_QUICKBOOT_POWERON
        ) {
            if (cfg.enabled) {
                ensureChannel(context)
                scheduleNext(context, cfg.intervalMinutes)
                DiscountAlertJobService.schedule(context, cfg.intervalMinutes)
            }
            return
        }
        val force = intent?.getBooleanExtra(EXTRA_FORCE, false) == true
        if (!cfg.enabled && !force) {
            cancelScheduled(context)
            return
        }
        if (cfg.enabled) {
            scheduleNext(context, cfg.intervalMinutes)
        }
        val pending = goAsync()
        runCheckAsync(context.applicationContext, force, source = if (force) "manual" else "alarm") {
            try {
                pending.finish()
            } catch (_: Throwable) {
                // ignore
            }
        }
    }

    data class WatchItem(
        val id: String,
        val site: String,
        val title: String,
        val targetPrice: Long,
    )

    data class AlertConfig(
        val enabled: Boolean,
        val minDiscount: Int,
        val intervalMinutes: Int,
        val sites: List<String>,
        val categories: List<String>,
        val keywords: List<String>,
        val quietEnabled: Boolean,
        val quietStartHour: Int,
        val quietEndHour: Int,
        val watchlist: List<WatchItem>,
        val lat: Double,
        val lon: Double,
        val deviceId: String,
    )

    private data class MatchedOffer(
        val key: String,
        val id: String,
        val site: String,
        val title: String,
        val finalPrice: Long,
        val discountPct: Int,
        val categoryId: String,
    )

    private data class FetchResult(
        val site: String,
        val ok: Boolean,
        val status: Int,
        val error: String,
        val totalChecked: Int,
        val offers: List<MatchedOffer>,
    )

    companion object {
        const val PREFS_NAME = "takhfif_alert_prefs"
        const val KEY_CONFIG = "alert_config_json"
        const val KEY_NOTIFIED = "notified_offer_keys_json"
        const val KEY_LAST_CHECK = "last_check_ms"
        const val KEY_LAST_NOTIFY = "last_notify_ms"
        const val KEY_NEXT_RUN = "next_run_ms"
        const val KEY_LAST_SUMMARY = "last_summary_json"
        const val KEY_LAST_STATUS = "last_status_json"
        const val KEY_WIDGET_DEALS = "widget_deals_json"
        const val KEY_WIDGET_UPDATED_AT = "widget_updated_at_ms"

        const val ACTION_CHECK = "ir.takhfifyab.app.ACTION_CHECK_DISCOUNTS"
        const val ACTION_QUICKBOOT_POWERON = "android.intent.action.QUICKBOOT_POWERON"
        const val EXTRA_FORCE = "force"
        const val EXTRA_ALERT_PAYLOAD = "discount_alert_payload"

        // Fresh high-importance channel so devices that muted/silenced v1 get heads-up + sound.
        const val CHANNEL_ID = "takhfif_discount_alerts_v2"
        const val DIGEST_NOTIFICATION_ID = 1001
        private const val REQUEST_CODE_ALARM = 4102
        private const val DEDUPE_TTL_MS = 6L * 60L * 60L * 1000L

        private val ALL_SUPPORTED_SITES = listOf("okala", "digikala", "jet", "snapp", "basalam")

        private const val UA =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"

        private val executor = Executors.newSingleThreadExecutor()
        private val isChecking = AtomicBoolean(false)

        private val cookieStore = mutableListOf<Cookie>()
        @Volatile
        private var snappToken: String? = null
        @Volatile
        private var snappTokenExpiresAt: Long = 0L

        private val sharedCookieJar = object : CookieJar {
            override fun saveFromResponse(url: HttpUrl, cookies: List<Cookie>) {
                val now = System.currentTimeMillis()
                synchronized(cookieStore) {
                    cookieStore.removeAll { it.expiresAt < now }
                    for (c in cookies) {
                        cookieStore.removeAll { it.name == c.name && it.domain == c.domain && it.path == c.path }
                        if (c.expiresAt >= now) cookieStore.add(c)
                    }
                }
            }

            override fun loadForRequest(url: HttpUrl): List<Cookie> {
                val now = System.currentTimeMillis()
                synchronized(cookieStore) {
                    cookieStore.removeAll { it.expiresAt < now }
                    return cookieStore.filter { it.matches(url) }
                }
            }
        }

        private val httpClient: OkHttpClient by lazy {
            OkHttpClient.Builder()
                .connectTimeout(12, TimeUnit.SECONDS)
                .readTimeout(20, TimeUnit.SECONDS)
                .followRedirects(true)
                .followSslRedirects(true)
                .cookieJar(sharedCookieJar)
                .build()
        }

        // Used for DigiCDN 307 challenge where Set-Cookie must be captured and replayed manually.
        private val noRedirectClient: OkHttpClient by lazy {
            httpClient.newBuilder()
                .followRedirects(false)
                .followSslRedirects(false)
                .cookieJar(CookieJar.NO_COOKIES)
                .build()
        }

        private val SITE_NAMES = mapOf(
            "okala" to "اکالا",
            "digikala" to "دیجی‌کالا",
            "jet" to "دیجی‌کالا جت",
            "snapp" to "اسنپ‌مارکت",
            "basalam" to "باسلام",
        )

        private val CATEGORY_NAMES = mapOf(
            "dairy" to "لبنیات",
            "protein" to "پروتئینی و گوشتی",
            "poultry_fish" to "مرغ و ماهی",
            "fruit" to "میوه و سبزیجات",
            "drinks" to "نوشیدنی‌ها",
            "snacks" to "تنقلات",
            "breakfast" to "صبحانه",
            "groceries" to "خواربار",
            "cleaning" to "شوینده و نظافت",
            "hygiene" to "بهداشتی",
        )

        private val CATEGORY_KEYWORDS: List<Pair<String, List<String>>> = listOf(
            "dairy" to listOf("شیر", "ماست", "پنیر", "کره", "خامه", "دوغ", "کشک", "پروبیوتیک", "لبنی"),
            "poultry_fish" to listOf("مرغ", "ماهی", "میگو", "بوقلمون", "جوجه", "فیله مرغ", "تن ماهی"),
            "protein" to listOf("گوشت", "سوسیس", "کالباس", "همبرگر", "ناگت", "استیک", "چرخ کرده", "گوشتی"),
            "fruit" to listOf("میوه", "سیب", "موز", "پرتقال", "گوجه", "خیار", "سیب زمینی", "پیاز", "سبزی", "لیمو", "توت"),
            "drinks" to listOf("نوشابه", "آبمیوه", "آب معدنی", "دلستر", "چای", "قهوه", "نسکافه", "دمنوش", "شربت", "نوشیدنی", "انرژی زا"),
            "snacks" to listOf("چیپس", "پفک", "شکلات", "بیسکویت", "کیک", "ویفر", "آجیل", "پاستیل", "آدامس", "تخمه", "کرانچی", "کلوچه", "تنقلات"),
            "breakfast" to listOf("عسل", "مربا", "حلوا", "ارده", "تخم مرغ", "کورن فلکس", "کره بادام", "شکلات صبحانه", "صبحانه", "نان"),
            "groceries" to listOf("برنج", "روغن", "ماکارونی", "رب", "قند", "شکر", "آرد", "حبوبات", "عدس", "لوبیا", "سس", "ادویه", "کنسرو", "خواربار", "پاستا", "سرکه", "خیارشور"),
            "cleaning" to listOf("مایع ظرف", "مایع لباس", "پودر لباس", "نرم کننده", "سفیدکننده", "شیشه پاک", "دستمال کاغذی", "کیسه زباله", "شوینده", "اسکاچ", "جرم گیر", "تاید"),
            "hygiene" to listOf("شامپو", "صابون", "خمیر دندان", "مسواک", "پوشک", "نوار بهداشتی", "مام", "دئودورانت", "کرم", "لوسیون", "مایع دست", "ژل", "بهداشتی"),
        )

        private fun normalizeFa(raw: String): String {
            return raw
                .replace('ي', 'ی')
                .replace('ك', 'ک')
                .replace('\u200c', ' ')
                .lowercase()
                .trim()
        }

        private fun faDigits(value: Any): String {
            val map = "۰۱۲۳۴۵۶۷۸۹"
            return value.toString().map { ch ->
                if (ch in '0'..'9') map[ch - '0'] else ch
            }.joinToString("")
        }

        private fun detectCategoryId(title: String): String {
            val norm = normalizeFa(title)
            if (norm.isEmpty()) return ""
            for ((catId, keywords) in CATEGORY_KEYWORDS) {
                if (keywords.any { norm.contains(it) }) return catId
            }
            return ""
        }

        fun isQuietHoursNow(cfg: AlertConfig): Boolean {
            if (!cfg.quietEnabled) return false
            val start = cfg.quietStartHour.coerceIn(0, 23)
            val end = cfg.quietEndHour.coerceIn(0, 23)
            if (start == end) return false
            val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
            return if (start < end) {
                hour in start until end
            } else {
                // Wraps midnight, e.g. 23 -> 8
                hour >= start || hour < end
            }
        }

        fun hasNotificationPermission(context: Context): Boolean {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                val granted = ContextCompat.checkSelfPermission(
                    context,
                    Manifest.permission.POST_NOTIFICATIONS
                ) == PackageManager.PERMISSION_GRANTED
                if (!granted) return false
            }
            return NotificationManagerCompat.from(context).areNotificationsEnabled()
        }

        fun canScheduleExactAlarms(context: Context): Boolean {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
            val am = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return false
            return am.canScheduleExactAlarms()
        }

        fun isIgnoringBatteryOptimizations(context: Context): Boolean {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true
            val pm = context.getSystemService(Context.POWER_SERVICE) as? PowerManager ?: return true
            return pm.isIgnoringBatteryOptimizations(context.packageName)
        }

        fun loadConfig(context: Context): AlertConfig {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val raw = prefs.getString(KEY_CONFIG, null)
            val obj = try {
                if (raw.isNullOrBlank()) JSONObject() else JSONObject(raw)
            } catch (_: Throwable) {
                JSONObject()
            }
            val sitesArr = obj.optJSONArray("sites")
            val sites = mutableListOf<String>()
            if (sitesArr != null) {
                for (i in 0 until sitesArr.length()) {
                    val s = sitesArr.optString(i, "").trim()
                    if (s in ALL_SUPPORTED_SITES && s !in sites) sites.add(s)
                }
            }
            if (sites.isEmpty()) {
                sites.addAll(listOf("okala", "digikala", "jet"))
            }
            val catsArr = obj.optJSONArray("categories")
            val categories = mutableListOf<String>()
            if (catsArr != null) {
                for (i in 0 until catsArr.length()) {
                    val c = catsArr.optString(i, "").trim()
                    if (c.isNotEmpty() && c in CATEGORY_NAMES && c !in categories) categories.add(c)
                }
            }
            val kwArr = obj.optJSONArray("keywords")
            val keywords = mutableListOf<String>()
            if (kwArr != null) {
                for (i in 0 until kwArr.length()) {
                    val k = normalizeFa(kwArr.optString(i, ""))
                    if (k.length >= 2 && k !in keywords) keywords.add(k)
                }
            }
            val watchArr = obj.optJSONArray("watchlist")
            val watchlist = mutableListOf<WatchItem>()
            if (watchArr != null) {
                for (i in 0 until watchArr.length()) {
                    val w = watchArr.optJSONObject(i) ?: continue
                    val target = w.optLong("targetPrice", 0L)
                    if (target <= 0L) continue
                    val id = w.optString("id", "").trim()
                    val title = w.optString("title", "").trim()
                    val site = w.optString("site", "").trim()
                    if (id.isEmpty() && title.isEmpty()) continue
                    watchlist.add(WatchItem(id = id, site = site, title = title, targetPrice = target))
                }
            }
            val storedDeviceId = obj.optString("deviceId", "").ifBlank {
                prefs.getString("device_id", null) ?: UUID.randomUUID().toString().also {
                    prefs.edit().putString("device_id", it).apply()
                }
            }
            val lat = obj.optDouble("lat", 35.7574525).takeIf { it.isFinite() && it in -90.0..90.0 } ?: 35.7574525
            val lon = obj.optDouble("lon", 51.409882).takeIf { it.isFinite() && it in -180.0..180.0 } ?: 51.409882
            return AlertConfig(
                enabled = obj.optBoolean("enabled", false),
                minDiscount = obj.optInt("minDiscount", 55).coerceIn(10, 90),
                intervalMinutes = obj.optInt("intervalMinutes", 30).coerceIn(15, 240),
                sites = sites,
                categories = categories,
                keywords = keywords.take(20),
                quietEnabled = obj.optBoolean("quietEnabled", false),
                quietStartHour = obj.optInt("quietStartHour", 23).coerceIn(0, 23),
                quietEndHour = obj.optInt("quietEndHour", 8).coerceIn(0, 23),
                watchlist = watchlist.take(40),
                lat = lat,
                lon = lon,
                deviceId = storedDeviceId,
            )
        }

        fun saveAndSchedule(context: Context, configJson: String) {
            val prevCfg = loadConfig(context)
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            prefs.edit().putString(KEY_CONFIG, configJson).apply()
            val nextCfg = loadConfig(context)
            ensureChannel(context)

            if (!nextCfg.enabled) {
                cancelScheduled(context)
                return
            }

            // Do NOT push back an existing pending timer every time the app opens or updates address.
            val now = System.currentTimeMillis()
            val savedNext = prefs.getLong(KEY_NEXT_RUN, 0L)
            val needReschedule =
                !prevCfg.enabled ||
                    prevCfg.intervalMinutes != nextCfg.intervalMinutes ||
                    savedNext <= now ||
                    savedNext > now + nextCfg.intervalMinutes * 60_000L + 120_000L

            if (needReschedule) {
                scheduleNext(context, nextCfg.intervalMinutes)
                DiscountAlertJobService.schedule(context, nextCfg.intervalMinutes)
            }
        }

        fun updateWidgetDealsJson(context: Context, jsonArrayStr: String) {
            try {
                val arr = JSONArray(jsonArrayStr)
                val cleaned = JSONArray()
                for (i in 0 until minOf(arr.length(), 4)) {
                    val item = arr.optJSONObject(i) ?: continue
                    val title = item.optString("title", "").trim()
                    if (title.isEmpty()) continue
                    cleaned.put(
                        JSONObject()
                            .put("title", title)
                            .put("site", item.optString("site", ""))
                            .put("discountPct", item.optInt("discountPct", 0))
                    )
                }
                context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                    .edit()
                    .putString(KEY_WIDGET_DEALS, cleaned.toString())
                    .putLong(KEY_WIDGET_UPDATED_AT, System.currentTimeMillis())
                    .apply()
                HotDealsWidgetProvider.updateAll(context)
            } catch (_: Throwable) {
                // ignore
            }
        }

        fun refreshWidgetDealsAsync(context: Context, onFinish: (() -> Unit)? = null) {
            val appCtx = context.applicationContext
            val cfg = loadConfig(appCtx)
            executor.execute {
                try {
                    val all = fetchAllSites(cfg, minDiscount = cfg.minDiscount).second
                    saveWidgetSnapshot(appCtx, all)
                } catch (_: Throwable) {
                    // ignore
                } finally {
                    onFinish?.invoke()
                }
            }
        }

        private fun saveWidgetSnapshot(context: Context, offers: List<MatchedOffer>) {
            val top = offers
                .sortedByDescending { it.discountPct }
                .take(4)
            if (top.isEmpty()) return
            val arr = JSONArray()
            for (o in top) {
                arr.put(
                    JSONObject()
                        .put("title", o.title)
                        .put("site", o.site)
                        .put("discountPct", o.discountPct)
                )
            }
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putString(KEY_WIDGET_DEALS, arr.toString())
                .putLong(KEY_WIDGET_UPDATED_AT, System.currentTimeMillis())
                .apply()
            HotDealsWidgetProvider.updateAll(context)
        }

        fun ensureChannel(context: Context) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
                val channel = NotificationChannel(
                    CHANNEL_ID,
                    "هشدار تخفیف‌های ویژه",
                    NotificationManager.IMPORTANCE_HIGH
                ).apply {
                    description = "اطلاع‌رسانی یکجا برای تخفیف‌های بالای حد انتخاب‌شده و قیمت‌های هدف در اکالا، دیجی‌کالا، جت، اسنپ‌مارکت و باسلام"
                    enableVibration(true)
                    setShowBadge(true)
                }
                manager.createNotificationChannel(channel)
            }
        }

        private fun alarmPendingIntent(context: Context): PendingIntent {
            val intent = Intent(context, DiscountAlertReceiver::class.java).apply {
                action = ACTION_CHECK
            }
            val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            return PendingIntent.getBroadcast(context, REQUEST_CODE_ALARM, intent, flags)
        }

        fun scheduleNext(context: Context, intervalMinutes: Int) {
            val am = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
            val clampedMin = intervalMinutes.coerceIn(15, 240)
            val triggerAt = System.currentTimeMillis() + clampedMin * 60_000L
            val pi = alarmPendingIntent(context)
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    if (am.canScheduleExactAlarms()) {
                        am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi)
                    } else {
                        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi)
                    }
                } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi)
                } else {
                    am.set(AlarmManager.RTC_WAKEUP, triggerAt, pi)
                }
            } catch (_: SecurityException) {
                try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi)
                    } else {
                        am.set(AlarmManager.RTC_WAKEUP, triggerAt, pi)
                    }
                } catch (_: Throwable) {
                    // rely on JobScheduler fallback
                }
            } catch (_: Throwable) {
                // rely on JobScheduler fallback
            }

            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putLong(KEY_NEXT_RUN, triggerAt)
                .apply()
        }

        fun cancelScheduled(context: Context) {
            val am = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager
            am?.cancel(alarmPendingIntent(context))
            DiscountAlertJobService.cancel(context)
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putLong(KEY_NEXT_RUN, 0L)
                .apply()
        }

        fun triggerNow(context: Context, force: Boolean = true, onDone: ((String) -> Unit)? = null) {
            runCheckAsync(context.applicationContext, force = force, source = "manual") {
                onDone?.invoke(getStatusJson(context.applicationContext))
            }
        }

        fun runCheckAsync(
            context: Context,
            force: Boolean,
            source: String,
            onFinish: (() -> Unit)? = null,
        ) {
            val appCtx = context.applicationContext
            val cfg = loadConfig(appCtx)
            executor.execute {
                try {
                    if (isChecking.compareAndSet(false, true)) {
                        try {
                            runCheckAndNotify(appCtx, cfg, force, source)
                        } finally {
                            isChecking.set(false)
                        }
                    }
                } catch (_: Throwable) {
                    // Never crash background receivers
                } finally {
                    onFinish?.invoke()
                }
            }
        }

        fun getStatusJson(context: Context): String {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val cfg = loadConfig(context)
            val lastRaw = prefs.getString(KEY_LAST_STATUS, null)
            val obj = try {
                if (lastRaw.isNullOrBlank()) JSONObject() else JSONObject(lastRaw)
            } catch (_: Throwable) {
                JSONObject()
            }
            obj.put("enabled", cfg.enabled)
            obj.put("intervalMinutes", cfg.intervalMinutes)
            obj.put("minDiscount", cfg.minDiscount)
            obj.put("quietNow", isQuietHoursNow(cfg))
            obj.put("watchlistCount", cfg.watchlist.size)
            obj.put("lastCheckAt", prefs.getLong(KEY_LAST_CHECK, 0L))
            obj.put("lastNotifyAt", prefs.getLong(KEY_LAST_NOTIFY, 0L))
            obj.put("nextRunAt", prefs.getLong(KEY_NEXT_RUN, 0L))
            obj.put("hasPermission", hasNotificationPermission(context))
            obj.put("canExactAlarm", canScheduleExactAlarms(context))
            obj.put("ignoringBattery", isIgnoringBatteryOptimizations(context))
            return obj.toString()
        }

        private fun saveLastStatus(
            prefs: SharedPreferences,
            checkedAt: Long,
            source: String,
            reason: String,
            notified: Boolean,
            matchedCount: Int,
            freshCount: Int,
            targetHitsCount: Int,
            results: List<FetchResult>,
        ) {
            val siteStats = JSONObject()
            for (r in results) {
                siteStats.put(
                    r.site,
                    JSONObject()
                        .put("ok", r.ok)
                        .put("status", r.status)
                        .put("found", r.offers.size)
                        .put("checked", r.totalChecked)
                        .put("error", r.error)
                )
            }
            val status = JSONObject()
                .put("checkedAt", checkedAt)
                .put("source", source)
                .put("reason", reason)
                .put("notified", notified)
                .put("matchedCount", matchedCount)
                .put("freshCount", freshCount)
                .put("targetHitsCount", targetHitsCount)
                .put("sites", siteStats)
            prefs.edit().putString(KEY_LAST_STATUS, status.toString()).apply()
        }

        fun showDigestNotification(context: Context, payload: JSONObject): Boolean {
            if (!hasNotificationPermission(context)) return false
            ensureChannel(context)

            val count = payload.optInt("count", 0)
            val targetHits = payload.optInt("targetHitsCount", 0)
            val minDiscount = payload.optInt("minDiscount", 55)
            val maxDiscount = payload.optInt("maxDiscount", minDiscount)
            val sitesArr = payload.optJSONArray("sites") ?: JSONArray()
            val catsArr = payload.optJSONArray("categories") ?: JSONArray()
            val storeCounts = payload.optJSONObject("storeCounts") ?: JSONObject()

            val siteParts = mutableListOf<String>()
            for (i in 0 until sitesArr.length()) {
                val key = sitesArr.optString(i, "")
                val name = SITE_NAMES[key] ?: continue
                val c = storeCounts.optInt(key, 0)
                if (c > 0) siteParts.add("$name (${faDigits(c)})") else siteParts.add(name)
            }
            val catNames = mutableListOf<String>()
            for (i in 0 until catsArr.length()) {
                val name = CATEGORY_NAMES[catsArr.optString(i, "")] ?: continue
                if (name !in catNames) catNames.add(name)
            }

            val title = when {
                targetHits > 0 && count > 0 -> "${faDigits(targetHits)} کالا به قیمت هدف رسید + ${faDigits(count)} تخفیف ویژه"
                targetHits > 0 -> "${faDigits(targetHits)} کالای علاقه‌مندی به قیمت هدف رسید!"
                count > 0 -> "${faDigits(count)} تخفیف ویژه بالای ${faDigits(minDiscount)}٪ پیدا شد"
                else -> "تخفیف‌های بالای ${faDigits(minDiscount)}٪ آماده است"
            }
            val lines = mutableListOf<String>()
            if (siteParts.isNotEmpty()) lines.add(siteParts.joinToString("، "))
            if (catNames.isNotEmpty()) lines.add("دسته‌ها: ${catNames.take(3).joinToString("، ")}")
            if (maxDiscount > 0) lines.add("تا ${faDigits(maxDiscount)}٪ تخفیف")
            lines.add("برای تأیید فیلتر و مشاهده ضربه بزنید")
            val body = lines.joinToString(" · ")

            val openIntent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
                putExtra(EXTRA_ALERT_PAYLOAD, payload.toString())
            }
            val piFlags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            val contentIntent = PendingIntent.getActivity(context, DIGEST_NOTIFICATION_ID, openIntent, piFlags)

            val notification = NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_discount)
                .setColor(Color.parseColor("#E23744"))
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_PROMO)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setAutoCancel(true)
                .setOnlyAlertOnce(false)
                .setContentIntent(contentIntent)
                .build()

            return try {
                NotificationManagerCompat.from(context).notify(DIGEST_NOTIFICATION_ID, notification)
                true
            } catch (_: SecurityException) {
                false
            }
        }

        private fun fetchAllSites(cfg: AlertConfig, minDiscount: Int): Pair<List<FetchResult>, List<MatchedOffer>> {
            val results = mutableListOf<FetchResult>()
            val allOffers = mutableListOf<MatchedOffer>()

            if ("digikala" in cfg.sites) {
                val r = fetchDigikalaFresh(minDiscount)
                results.add(r)
                allOffers.addAll(r.offers)
            }
            if ("jet" in cfg.sites) {
                val r = fetchDigikalaJet(cfg.lat, cfg.lon, minDiscount)
                results.add(r)
                allOffers.addAll(r.offers)
            }
            if ("okala" in cfg.sites) {
                val r = fetchOkalaDeals(cfg.lat, cfg.lon, cfg.deviceId, minDiscount)
                results.add(r)
                allOffers.addAll(r.offers)
            }
            if ("snapp" in cfg.sites) {
                val r = fetchSnappDeals(cfg.lat, cfg.lon, cfg.deviceId, minDiscount)
                results.add(r)
                allOffers.addAll(r.offers)
            }
            if ("basalam" in cfg.sites) {
                val r = fetchBasalamDeals(minDiscount)
                results.add(r)
                allOffers.addAll(r.offers)
            }
            return Pair(results, allOffers)
        }

        private fun matchesWatchlist(offer: MatchedOffer, watch: WatchItem): Boolean {
            if (offer.finalPrice <= 0L || offer.finalPrice > watch.targetPrice) return false
            if (watch.id.isNotEmpty() && offer.id == watch.id && (watch.site.isEmpty() || offer.site == watch.site)) {
                return true
            }
            val wt = normalizeFa(watch.title)
            val ot = normalizeFa(offer.title)
            return wt.length >= 4 && ot.isNotEmpty() && ot.contains(wt.take(18))
        }

        private fun runCheckAndNotify(context: Context, cfg: AlertConfig, force: Boolean, source: String) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val now = System.currentTimeMillis()
            prefs.edit().putLong(KEY_LAST_CHECK, now).apply()

            if (!force && !cfg.enabled) {
                saveLastStatus(prefs, now, source, "disabled", false, 0, 0, 0, emptyList())
                return
            }

            if (!force && isQuietHoursNow(cfg)) {
                saveLastStatus(prefs, now, source, "quiet_hours", false, 0, 0, 0, emptyList())
                return
            }

            // Dynamic cooldown so 15-minute intervals are not silently blocked by a hardcoded 25-minute cap.
            val cooldownMs = ((cfg.intervalMinutes - 3).coerceIn(10, 25)) * 60_000L
            val lastNotify = prefs.getLong(KEY_LAST_NOTIFY, 0L)
            if (!force && lastNotify > 0L && now - lastNotify < cooldownMs) {
                saveLastStatus(prefs, now, source, "cooldown", false, 0, 0, 0, emptyList())
                return
            }

            // If user has watchlist items, collect offers across all discounts so target-price matches aren't missed.
            val fetchThreshold = if (cfg.watchlist.isNotEmpty()) 1 else cfg.minDiscount
            val (results, fetchedAll) = fetchAllSites(cfg, fetchThreshold)

            // Update home screen widget with highest-discount deals >= cfg.minDiscount
            val widgetCandidates = fetchedAll.filter { it.discountPct >= cfg.minDiscount }
            if (widgetCandidates.isNotEmpty()) {
                saveWidgetSnapshot(context, widgetCandidates)
            } else if (fetchedAll.isNotEmpty()) {
                saveWidgetSnapshot(context, fetchedAll)
            }

            // Match watchlist target-price hits
            val targetHits = if (cfg.watchlist.isEmpty()) {
                emptyList()
            } else {
                fetchedAll.filter { offer -> cfg.watchlist.any { w -> matchesWatchlist(offer, w) } }
            }

            // Match discount-threshold + category + custom keywords
            val filteredDeals = fetchedAll.filter { offer ->
                if (offer.discountPct < cfg.minDiscount) return@filter false
                if (cfg.categories.isNotEmpty() && offer.categoryId !in cfg.categories) return@filter false
                if (cfg.keywords.isNotEmpty()) {
                    val normTitle = normalizeFa(offer.title)
                    if (cfg.keywords.none { kw -> normTitle.contains(kw) }) return@filter false
                }
                true
            }

            val seenMap = loadNotifiedMap(prefs, now)
            val freshDeals = if (force) filteredDeals else filteredDeals.filter { !seenMap.has(it.key) }
            val freshTargets = if (force) targetHits else targetHits.filter { !seenMap.has("target:${it.key}") }

            if (filteredDeals.isEmpty() && targetHits.isEmpty()) {
                saveLastStatus(prefs, now, source, "no_matches", false, 0, 0, 0, results)
                return
            }
            if (freshDeals.isEmpty() && freshTargets.isEmpty()) {
                saveLastStatus(prefs, now, source, "all_seen", false, filteredDeals.size, 0, targetHits.size, results)
                return
            }

            val storeCounts = JSONObject()
            val matchedSites = mutableListOf<String>()
            val matchedCats = mutableListOf<String>()
            var maxDisc = 0
            for (offer in freshDeals) {
                storeCounts.put(offer.site, storeCounts.optInt(offer.site, 0) + 1)
                if (offer.site !in matchedSites) matchedSites.add(offer.site)
                if (offer.categoryId.isNotEmpty() && offer.categoryId !in matchedCats) {
                    matchedCats.add(offer.categoryId)
                }
                if (offer.discountPct > maxDisc) maxDisc = offer.discountPct
            }
            for (offer in freshTargets) {
                if (offer.site !in matchedSites) matchedSites.add(offer.site)
            }

            val sample = (freshTargets + freshDeals).maxByOrNull { it.discountPct }?.title ?: ""
            val payload = JSONObject().apply {
                put("minDiscount", cfg.minDiscount)
                put("maxDiscount", maxDisc)
                put("count", freshDeals.size)
                put("targetHitsCount", freshTargets.size)
                put("sites", JSONArray(matchedSites))
                put("categories", JSONArray(matchedCats.take(4)))
                put("category", if (cfg.categories.size == 1) cfg.categories.first() else "")
                put("storeCounts", storeCounts)
                put("sampleTitle", sample)
                put("checkedAt", now)
            }

            val hasPerm = hasNotificationPermission(context)
            val notified = if (hasPerm) showDigestNotification(context, payload) else false

            if (notified) {
                for (offer in freshDeals) seenMap.put(offer.key, now)
                for (offer in freshTargets) seenMap.put("target:${offer.key}", now)
                prefs.edit()
                    .putString(KEY_NOTIFIED, seenMap.toString())
                    .putLong(KEY_LAST_NOTIFY, now)
                    .putString(KEY_LAST_SUMMARY, payload.toString())
                    .apply()
            }

            saveLastStatus(
                prefs = prefs,
                checkedAt = now,
                source = source,
                reason = if (notified) "ok" else if (!hasPerm) "no_permission" else "notify_failed",
                notified = notified,
                matchedCount = filteredDeals.size,
                freshCount = freshDeals.size,
                targetHitsCount = freshTargets.size,
                results = results,
            )
        }

        private fun loadNotifiedMap(prefs: SharedPreferences, now: Long): JSONObject {
            val raw = prefs.getString(KEY_NOTIFIED, null)
            val src = try {
                if (raw.isNullOrBlank()) JSONObject() else JSONObject(raw)
            } catch (_: Throwable) {
                JSONObject()
            }
            val cleaned = JSONObject()
            val keys = src.keys()
            while (keys.hasNext()) {
                val k = keys.next()
                val at = src.optLong(k, 0L)
                if (at > 0L && now - at < DEDUPE_TTL_MS) {
                    cleaned.put(k, at)
                }
            }
            return cleaned
        }

        private fun mergeCookieHeader(jar: MutableMap<String, String>, setCookies: List<String>) {
            for (line in setCookies) {
                val pair = line.substringBefore(';').trim()
                val eq = pair.indexOf('=')
                if (eq > 0) {
                    jar[pair.substring(0, eq).trim()] = pair
                }
            }
        }

        private fun getDigikalaJson(initialUrl: String): Pair<Int, JSONObject?> {
            var currentUrl = initialUrl
            val jar = mutableMapOf<String, String>()
            var lastStatus = 0
            for (attempt in 0 until 5) {
                val reqBuilder = Request.Builder()
                    .url(currentUrl)
                    .header("User-Agent", UA)
                    .header("Accept", "application/json")
                    .header("Accept-Language", "fa-IR,fa;q=0.9,en;q=0.8")
                    .header("Origin", "https://www.digikala.com")
                    .header("Referer", "https://www.digikala.com/")
                    .header("x-web-client", "desktop")
                    .header("x-web-client-id", "web")
                if (jar.isNotEmpty()) {
                    reqBuilder.header("Cookie", jar.values.joinToString("; "))
                }
                noRedirectClient.newCall(reqBuilder.build()).execute().use { resp ->
                    lastStatus = resp.code
                    val setCookies = resp.headers.values("Set-Cookie")
                    if (setCookies.isNotEmpty()) mergeCookieHeader(jar, setCookies)
                    if (resp.code in 300..399) {
                        val loc = resp.header("Location")
                        if (!loc.isNullOrBlank()) {
                            val base = currentUrl.toHttpUrlOrNull()
                            val next = base?.resolve(loc)
                            if (next != null && next.isHttps && next.host.endsWith("digikala.com", ignoreCase = true)) {
                                currentUrl = next.toString()
                            }
                        }
                        return@use
                    }
                    val text = resp.body?.string().orEmpty()
                    if (!resp.isSuccessful) {
                        return Pair(resp.code, null)
                    }
                    return Pair(resp.code, JSONObject(text.ifBlank { "{}" }))
                }
            }
            return Pair(lastStatus, null)
        }

        private fun fetchDigikalaFresh(minDiscount: Int): FetchResult {
            val out = mutableListOf<MatchedOffer>()
            var checked = 0
            return try {
                val (status, body) = getDigikalaJson(
                    "https://api.digikala.com/fresh/v1/incredible-offers/products/?page=1&sort=7&has_selling_stock=1"
                )
                if (body == null) {
                    return FetchResult("digikala", false, status, "HTTP $status", 0, emptyList())
                }
                val products = body.optJSONObject("data")?.optJSONArray("products")
                    ?: return FetchResult("digikala", true, status, "", 0, emptyList())
                val seen = mutableSetOf<String>()
                for (i in 0 until products.length()) {
                    val p = products.optJSONObject(i) ?: continue
                    if (p.optString("status") != "marketable") continue
                    checked++
                    val price = p.optJSONObject("default_variant")?.optJSONObject("price") ?: continue
                    val pct = price.optInt("discount_percent", 0)
                    if (pct < minDiscount) continue
                    val selling = price.optLong("selling_price", 0L)
                    val id = p.optString("id", "").trim()
                    val title = p.optString("title_fa", "").trim()
                    if (id.isEmpty() || title.isEmpty() || !seen.add(id)) continue
                    out.add(
                        MatchedOffer(
                            key = "digikala:$id",
                            id = id,
                            site = "digikala",
                            title = title,
                            finalPrice = selling / 10L,
                            discountPct = pct,
                            categoryId = detectCategoryId(title),
                        )
                    )
                }
                FetchResult("digikala", true, status, "", checked, out)
            } catch (err: Throwable) {
                FetchResult("digikala", false, 0, err.message ?: "خطای شبکه", checked, emptyList())
            }
        }

        private fun fetchDigikalaJet(lat: Double, lon: Double, minDiscount: Int): FetchResult {
            val out = mutableListOf<MatchedOffer>()
            val seen = mutableSetOf<String>()
            var checked = 0
            var anyOk = false
            var lastStatus = 0
            var lastError = ""

            val endpoints = listOf(
                "https://api.digikalajet.ir/v1/dynamic-pages/enfejarshahrivar/?latitude=$lat&longitude=$lon",
                "https://api.digikalajet.ir/dynamic-amazing/?add_cart_source=dynamic_amazing_deal_zone_button&ch=jj&latitude=$lat&longitude=$lon",
            )

            for (url in endpoints) {
                try {
                    val req = Request.Builder()
                        .url(url)
                        .header("User-Agent", UA)
                        .header("Accept", "application/json")
                        .header("Origin", "https://www.digikalajet.com")
                        .header("Referer", "https://www.digikalajet.com/")
                        .build()
                    httpClient.newCall(req).execute().use { resp ->
                        lastStatus = resp.code
                        if (!resp.isSuccessful) {
                            lastError = "HTTP ${resp.code}"
                            return@use
                        }
                        anyOk = true
                        val body = JSONObject(resp.body?.string()?.ifBlank { "{}" } ?: "{}")
                        val dataObj = body.optJSONObject("data") ?: return@use

                        val productArrays = mutableListOf<JSONArray>()
                        dataObj.optJSONArray("products")?.let { productArrays.add(it) }
                        val comps = dataObj.optJSONArray("components")
                        if (comps != null) {
                            for (i in 0 until comps.length()) {
                                comps.optJSONObject(i)?.optJSONObject("data")?.optJSONArray("products")?.let {
                                    productArrays.add(it)
                                }
                            }
                        }

                        for (products in productArrays) {
                            for (j in 0 until products.length()) {
                                val p = products.optJSONObject(j) ?: continue
                                val stock = p.optJSONObject("stock")
                                if (stock != null && !stock.optBoolean("has_stock", true)) continue
                                checked++
                                val price = p.optJSONObject("price") ?: continue
                                val rial = price.optDouble("price", 0.0)
                                val disc = price.optDouble("discount", 0.0)
                                val pctRaw = price.optInt("discount_percentage", 0)
                                val pct = if (pctRaw > 0) pctRaw else if (rial > 0 && disc > 0) ((100.0 * disc) / rial).toInt() else 0
                                if (pct < minDiscount) continue
                                val finalToman = ((rial - disc).coerceAtLeast(0.0) / 10.0).toLong()
                                val id = p.optString("id", "").trim()
                                val title = p.optString("title", "").trim()
                                if (id.isEmpty() || title.isEmpty() || !seen.add(id)) continue
                                out.add(
                                    MatchedOffer(
                                        key = "jet:$id",
                                        id = id,
                                        site = "jet",
                                        title = title,
                                        finalPrice = finalToman,
                                        discountPct = pct,
                                        categoryId = detectCategoryId(title),
                                    )
                                )
                            }
                        }
                    }
                } catch (err: Throwable) {
                    lastError = err.message ?: "خطای شبکه"
                }
            }

            return FetchResult("jet", anyOk, lastStatus, if (anyOk) "" else lastError, checked, out)
        }

        private fun fetchOkalaDeals(lat: Double, lon: Double, deviceId: String, minDiscount: Int): FetchResult {
            val out = mutableListOf<MatchedOffer>()
            val seen = mutableSetOf<String>()
            var checked = 0

            val storesReq = Request.Builder()
                .url("https://apigateway.okala.com/api/opex/v4/stores/nearby?latitude=$lat&longitude=$lon")
                .header("User-Agent", UA)
                .header("Accept", "application/json")
                .header("Origin", "https://www.okala.com")
                .header("Referer", "https://www.okala.com/")
                .header("source", "okala")
                .header("ui-version", "2.0")
                .header("x-user-unique-id", deviceId)
                .header("Accept-Language", "fa-IR,fa;q=0.9,en;q=0.8")
                .build()
            val openIds = mutableListOf<Int>()
            try {
                httpClient.newCall(storesReq).execute().use { resp ->
                    if (!resp.isSuccessful) {
                        return FetchResult("okala", false, resp.code, "stores HTTP ${resp.code}", 0, emptyList())
                    }
                    val body = JSONObject(resp.body?.string()?.ifBlank { "{}" } ?: "{}")
                    val rows = body.optJSONObject("data")?.optJSONArray("stores")
                        ?: return FetchResult("okala", true, resp.code, "", 0, emptyList())
                    for (i in 0 until rows.length()) {
                        val s = rows.optJSONObject(i) ?: continue
                        val slot = s.optJSONObject("earliestSlot")
                        if (slot?.optBoolean("isClosed", false) == true) continue
                        if (!s.optBoolean("isServes", true)) continue
                        val id = s.optInt("storeId", 0)
                        if (id > 0) openIds.add(id)
                        if (openIds.size >= 15) break
                    }
                }
            } catch (err: Throwable) {
                return FetchResult("okala", false, 0, err.message ?: "خطای شبکه", 0, emptyList())
            }
            if (openIds.isEmpty()) {
                return FetchResult("okala", true, 200, "فروشگاه بازی یافت نشد", 0, emptyList())
            }

            var anyOk = false
            var lastStatus = 0
            var lastError = ""

            try {
                val storeObjs = JSONArray()
                for (id in openIds) storeObjs.put(JSONObject().put("id", id))
                val payload = JSONObject()
                    .put("pageType", "HomePage")
                    .put("stores", storeObjs)
                    .toString()
                    .toRequestBody("application/json".toMediaType())

                val offersReq = Request.Builder()
                    .url("https://apigateway.okala.com/api/carousel/v4/offers")
                    .post(payload)
                    .header("User-Agent", UA)
                    .header("Accept", "application/json")
                    .header("Origin", "https://www.okala.com")
                    .header("Referer", "https://www.okala.com/")
                    .header("source", "okala")
                    .header("ui-version", "2.0")
                    .header("x-user-unique-id", deviceId)
                    .header("Accept-Language", "fa-IR,fa;q=0.9,en;q=0.8")
                    .build()
                httpClient.newCall(offersReq).execute().use { resp ->
                    lastStatus = resp.code
                    if (!resp.isSuccessful) {
                        lastError = "HTTP ${resp.code}"
                        return@use
                    }
                    anyOk = true
                    val body = JSONObject(resp.body?.string()?.ifBlank { "{}" } ?: "{}")
                    val carousels = body.optJSONArray("carousels") ?: return@use
                    for (i in 0 until carousels.length()) {
                        val products = carousels.optJSONObject(i)?.optJSONArray("products") ?: continue
                        checked += parseOkalaProducts(products, minDiscount, seen, out)
                    }
                }
            } catch (err: Throwable) {
                lastError = err.message ?: "خطای شبکه"
            }

            for (storeId in openIds.take(4)) {
                try {
                    val hdReq = Request.Builder()
                        .url("https://apigateway.okala.com/api/carousel/v4/offers/highest-discount?take=24&page=1&storeId=$storeId")
                        .header("User-Agent", UA)
                        .header("Accept", "application/json")
                        .header("Origin", "https://www.okala.com")
                        .header("Referer", "https://www.okala.com/")
                        .header("source", "okala")
                        .header("ui-version", "2.0")
                        .header("x-user-unique-id", deviceId)
                        .header("Accept-Language", "fa-IR,fa;q=0.9,en;q=0.8")
                        .build()
                    httpClient.newCall(hdReq).execute().use { resp ->
                        lastStatus = resp.code
                        if (!resp.isSuccessful) return@use
                        anyOk = true
                        val body = JSONObject(resp.body?.string()?.ifBlank { "{}" } ?: "{}")
                        val entities = body.optJSONArray("entities") ?: return@use
                        checked += parseOkalaProducts(entities, minDiscount, seen, out)
                    }
                } catch (_: Throwable) {
                    // continue
                }
            }

            return FetchResult("okala", anyOk, lastStatus, if (anyOk) "" else lastError, checked, out)
        }

        private fun getSnappAnonymousToken(deviceId: String): String? {
            val now = System.currentTimeMillis()
            val cached = snappToken
            if (!cached.isNullOrBlank() && snappTokenExpiresAt > now + 60_000L) return cached
            return try {
                val payload = JSONObject().put(
                    "data",
                    JSONObject()
                        .put("device_uid", deviceId)
                        .put("client_id", "snappfood_pwa")
                        .put("client_secret", "snappfood_pwa_secret")
                        .put("grant_type", "client_credentials")
                        .put("scope", "mobile_v2 mobile_v1 webview")
                ).toString().toRequestBody("application/json".toMediaType())

                val req = Request.Builder()
                    .url("https://svc.snapp.market/oauth2/default/token?client=PWA&deviceType=PWA&appVersion=1.403.1")
                    .post(payload)
                    .header("User-Agent", UA)
                    .header("Accept", "application/json")
                    .header("Origin", "https://snapp.market")
                    .header("Referer", "https://snapp.market/")
                    .build()
                httpClient.newCall(req).execute().use { resp ->
                    if (!resp.isSuccessful) return null
                    val body = JSONObject(resp.body?.string()?.ifBlank { "{}" } ?: "{}")
                    val token = body.optJSONObject("data")?.optString("access_token", "").orEmpty()
                    if (token.isBlank()) return null
                    snappToken = token
                    snappTokenExpiresAt = now + 5L * 3600L * 1000L
                    token
                }
            } catch (_: Throwable) {
                null
            }
        }

        private fun fetchSnappDeals(lat: Double, lon: Double, deviceId: String, minDiscount: Int): FetchResult {
            val out = mutableListOf<MatchedOffer>()
            val seen = mutableSetOf<String>()
            var checked = 0
            return try {
                val token = getSnappAnonymousToken(deviceId)
                    ?: return FetchResult("snapp", false, 0, "خطای توکن اسنپ‌مارکت", 0, emptyList())
                val req = Request.Builder()
                    .url("https://svc.snapp.market/landing/market-party/$lat/$lon?client=PWA&deviceType=PWA&appVersion=1.403.1&deal_type=supermarket&isPro=false")
                    .header("User-Agent", UA)
                    .header("Accept", "application/json")
                    .header("Origin", "https://snapp.market")
                    .header("Referer", "https://snapp.market/")
                    .header("Authorization", "Bearer $token")
                    .build()
                httpClient.newCall(req).execute().use { resp ->
                    if (!resp.isSuccessful) {
                        return FetchResult("snapp", false, resp.code, "HTTP ${resp.code}", 0, emptyList())
                    }
                    val body = JSONObject(resp.body?.string()?.ifBlank { "{}" } ?: "{}")
                    val data = body.optJSONObject("data") ?: return FetchResult("snapp", true, resp.code, "", 0, emptyList())
                    for (groupName in listOf("products", "personalizedProducts")) {
                        val list = data.optJSONObject(groupName)?.optJSONArray("List") ?: continue
                        for (i in 0 until list.length()) {
                            val p = list.optJSONObject(i) ?: continue
                            if (p.optBoolean("is_out_of_stock", false)) continue
                            checked++
                            val price = p.optLong("price", 0L)
                            val disc = p.optLong("discount", 0L)
                            val pctRaw = p.optInt("discountRatio", 0)
                            val pct = if (pctRaw > 0) pctRaw else if (price > 0L && disc > 0L) ((100L * disc) / price).toInt() else 0
                            if (pct < minDiscount) continue
                            val finalToman = (price - disc).coerceAtLeast(0L)
                            val id = p.optString("product_variation_id", p.optString("id", "")).trim()
                            val title = p.optString("title", "").trim()
                            if (id.isEmpty() || title.isEmpty() || !seen.add(id)) continue
                            out.add(
                                MatchedOffer(
                                    key = "snapp:$id",
                                    id = id,
                                    site = "snapp",
                                    title = title,
                                    finalPrice = finalToman,
                                    discountPct = pct,
                                    categoryId = detectCategoryId(title),
                                )
                            )
                        }
                    }
                    FetchResult("snapp", true, resp.code, "", checked, out)
                }
            } catch (err: Throwable) {
                FetchResult("snapp", false, 0, err.message ?: "خطای شبکه", checked, emptyList())
            }
        }

        private fun fetchBasalamDeals(minDiscount: Int): FetchResult {
            val out = mutableListOf<MatchedOffer>()
            val seen = mutableSetOf<String>()
            var checked = 0
            return try {
                val req = Request.Builder()
                    .url("https://services.basalam.com/web/v1/search/product/search?sort=discount&from=0&size=48&filters.hasDiscount=true&filters.categories=1")
                    .header("User-Agent", UA)
                    .header("Accept", "application/json")
                    .header("Origin", "https://basalam.com")
                    .header("Referer", "https://basalam.com/")
                    .build()
                httpClient.newCall(req).execute().use { resp ->
                    if (!resp.isSuccessful) {
                        return FetchResult("basalam", false, resp.code, "HTTP ${resp.code}", 0, emptyList())
                    }
                    val body = JSONObject(resp.body?.string()?.ifBlank { "{}" } ?: "{}")
                    val products = body.optJSONArray("products") ?: return FetchResult("basalam", true, resp.code, "", 0, emptyList())
                    for (i in 0 until products.length()) {
                        val p = products.optJSONObject(i) ?: continue
                        if (!p.optBoolean("IsAvailable", true) || p.optInt("stock", 1) == 0) continue
                        checked++
                        val rial = p.optLong("price", 0L)
                        val oldRial = p.optLong("primaryPrice", 0L)
                        if (rial <= 0L || oldRial <= rial) continue
                        val pct = ((100L * (oldRial - rial)) / oldRial).toInt()
                        if (pct < minDiscount) continue
                        val id = p.optString("id", "").trim()
                        val title = p.optString("name", "").trim()
                        if (id.isEmpty() || title.isEmpty() || !seen.add(id)) continue
                        out.add(
                            MatchedOffer(
                                key = "basalam:$id",
                                id = id,
                                site = "basalam",
                                title = title,
                                finalPrice = rial / 10L,
                                discountPct = pct,
                                categoryId = detectCategoryId(title),
                            )
                        )
                    }
                    FetchResult("basalam", true, resp.code, "", checked, out)
                }
            } catch (err: Throwable) {
                FetchResult("basalam", false, 0, err.message ?: "خطای شبکه", checked, emptyList())
            }
        }

        private fun parseOkalaProducts(
            products: JSONArray,
            minDiscount: Int,
            seen: MutableSet<String>,
            out: MutableList<MatchedOffer>,
        ): Int {
            var count = 0
            for (j in 0 until products.length()) {
                val p = products.optJSONObject(j) ?: continue
                val hasQty = if (p.has("hasQuantity") && !p.isNull("hasQuantity")) {
                    p.optBoolean("hasQuantity", true)
                } else {
                    p.optDouble("quantity", 1.0) > 0
                }
                if (!hasQty || p.optInt("supplyStatus", 0) == 2) continue
                count++
                val pct = p.optInt("discountPercent", 0)
                if (pct < minDiscount) continue
                val okPrice = p.optLong("okPrice", 0L)
                val id = p.optString("id", p.optString("productId", "")).trim()
                val title = p.optString("name", "").trim()
                if (id.isEmpty() || title.isEmpty() || !seen.add(id)) continue
                out.add(
                    MatchedOffer(
                        key = "okala:$id",
                        id = id,
                        site = "okala",
                        title = title,
                        finalPrice = okPrice / 10L,
                        discountPct = pct,
                        categoryId = detectCategoryId(title),
                    )
                )
            }
            return count
        }
    }
}
