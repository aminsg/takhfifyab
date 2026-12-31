package ir.takhfifyab.app

import android.Manifest
import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

class DiscountAlertReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action ?: ACTION_CHECK
        val cfg = loadConfig(context)
        if (action == Intent.ACTION_BOOT_COMPLETED) {
            if (cfg.enabled) {
                scheduleNext(context, cfg.intervalMinutes)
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
        executor.execute {
            try {
                runCheckAndNotify(context.applicationContext, cfg, force)
            } catch (_: Throwable) {
                // Swallow background errors cleanly so the app never crashes.
            } finally {
                pending.finish()
            }
        }
    }

    data class AlertConfig(
        val enabled: Boolean,
        val minDiscount: Int,
        val intervalMinutes: Int,
        val sites: List<String>,
        val categories: List<String>,
        val lat: Double,
        val lon: Double,
        val deviceId: String,
    )

    private data class MatchedOffer(
        val key: String,
        val site: String,
        val title: String,
        val discountPct: Int,
        val categoryId: String,
    )

    companion object {
        const val PREFS_NAME = "takhfif_alert_prefs"
        const val KEY_CONFIG = "alert_config_json"
        const val KEY_NOTIFIED = "notified_offer_keys_json"
        const val KEY_LAST_CHECK = "last_check_ms"
        const val KEY_LAST_NOTIFY = "last_notify_ms"
        const val KEY_LAST_SUMMARY = "last_summary_json"

        const val ACTION_CHECK = "ir.takhfifyab.app.ACTION_CHECK_DISCOUNTS"
        const val EXTRA_FORCE = "force"
        const val EXTRA_ALERT_PAYLOAD = "discount_alert_payload"

        const val CHANNEL_ID = "takhfif_discount_alerts"
        const val DIGEST_NOTIFICATION_ID = 1001
        private const val REQUEST_CODE_ALARM = 4102
        private const val DEDUPE_TTL_MS = 6L * 60L * 60L * 1000L
        private const val MIN_COOLDOWN_MS = 25L * 60L * 1000L

        private const val UA =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"

        private val executor = Executors.newSingleThreadExecutor()

        private val httpClient: OkHttpClient by lazy {
            OkHttpClient.Builder()
                .connectTimeout(12, TimeUnit.SECONDS)
                .readTimeout(20, TimeUnit.SECONDS)
                .followRedirects(true)
                .followSslRedirects(true)
                .build()
        }

        private val SITE_NAMES = mapOf(
            "okala" to "اکالا",
            "digikala" to "دیجی‌کالا",
            "jet" to "دیجی‌کالا جت",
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
                    if (s in listOf("okala", "digikala", "jet") && s !in sites) sites.add(s)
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
                lat = lat,
                lon = lon,
                deviceId = storedDeviceId,
            )
        }

        fun saveAndSchedule(context: Context, configJson: String) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            prefs.edit().putString(KEY_CONFIG, configJson).apply()
            val cfg = loadConfig(context)
            ensureChannel(context)
            if (cfg.enabled) {
                scheduleNext(context, cfg.intervalMinutes)
            } else {
                cancelScheduled(context)
            }
        }

        fun ensureChannel(context: Context) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
                val channel = NotificationChannel(
                    CHANNEL_ID,
                    "هشدار تخفیف‌های ویژه",
                    NotificationManager.IMPORTANCE_DEFAULT
                ).apply {
                    description = "اطلاع‌رسانی یکجا برای تخفیف‌های بالای حد انتخاب‌شده در اکالا و دیجی‌کالا"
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
            val triggerAt = System.currentTimeMillis() + intervalMinutes.coerceIn(15, 240) * 60_000L
            val pi = alarmPendingIntent(context)
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi)
                } else {
                    am.set(AlarmManager.RTC_WAKEUP, triggerAt, pi)
                }
            } catch (_: Throwable) {
                am.set(AlarmManager.RTC_WAKEUP, triggerAt, pi)
            }
        }

        fun cancelScheduled(context: Context) {
            val am = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
            am.cancel(alarmPendingIntent(context))
        }

        fun triggerNow(context: Context, force: Boolean = true) {
            val cfg = loadConfig(context)
            executor.execute {
                try {
                    runCheckAndNotify(context.applicationContext, cfg, force)
                } catch (_: Throwable) {
                    // ignore
                }
            }
        }

        fun showDigestNotification(context: Context, payload: JSONObject) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                val granted = ContextCompat.checkSelfPermission(
                    context,
                    Manifest.permission.POST_NOTIFICATIONS
                ) == PackageManager.PERMISSION_GRANTED
                if (!granted) return
            }
            ensureChannel(context)

            val count = payload.optInt("count", 0)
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

            val title = if (count > 0) {
                "${faDigits(count)} تخفیف ویژه بالای ${faDigits(minDiscount)}٪ پیدا شد"
            } else {
                "تخفیف‌های بالای ${faDigits(minDiscount)}٪ آماده است"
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
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                .setAutoCancel(true)
                .setOnlyAlertOnce(false)
                .setContentIntent(contentIntent)
                .build()

            NotificationManagerCompat.from(context).notify(DIGEST_NOTIFICATION_ID, notification)
        }

        private fun runCheckAndNotify(context: Context, cfg: AlertConfig, force: Boolean) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val now = System.currentTimeMillis()
            prefs.edit().putLong(KEY_LAST_CHECK, now).apply()

            val lastNotify = prefs.getLong(KEY_LAST_NOTIFY, 0L)
            if (!force && now - lastNotify < MIN_COOLDOWN_MS) {
                return
            }

            val allOffers = mutableListOf<MatchedOffer>()
            if ("digikala" in cfg.sites) {
                allOffers.addAll(fetchDigikalaFresh(cfg.minDiscount))
            }
            if ("jet" in cfg.sites) {
                allOffers.addAll(fetchDigikalaJet(cfg.lat, cfg.lon, cfg.minDiscount))
            }
            if ("okala" in cfg.sites) {
                allOffers.addAll(fetchOkalaDeals(cfg.lat, cfg.lon, cfg.deviceId, cfg.minDiscount))
            }

            val categoryFiltered = if (cfg.categories.isEmpty()) {
                allOffers
            } else {
                allOffers.filter { it.categoryId in cfg.categories }
            }

            val seenMap = loadNotifiedMap(prefs, now)
            val fresh = if (force) {
                categoryFiltered
            } else {
                categoryFiltered.filter { !seenMap.has(it.key) }
            }

            if (fresh.isEmpty()) {
                return
            }

            val storeCounts = JSONObject()
            val matchedSites = mutableListOf<String>()
            val matchedCats = mutableListOf<String>()
            var maxDisc = 0
            for (offer in fresh) {
                storeCounts.put(offer.site, storeCounts.optInt(offer.site, 0) + 1)
                if (offer.site !in matchedSites) matchedSites.add(offer.site)
                if (offer.categoryId.isNotEmpty() && offer.categoryId !in matchedCats) {
                    matchedCats.add(offer.categoryId)
                }
                if (offer.discountPct > maxDisc) maxDisc = offer.discountPct
                seenMap.put(offer.key, now)
            }

            val payload = JSONObject().apply {
                put("minDiscount", cfg.minDiscount)
                put("maxDiscount", maxDisc)
                put("count", fresh.size)
                put("sites", JSONArray(matchedSites))
                put("categories", JSONArray(matchedCats.take(4)))
                put("category", if (cfg.categories.size == 1) cfg.categories.first() else "")
                put("storeCounts", storeCounts)
                put("sampleTitle", fresh.maxByOrNull { it.discountPct }?.title ?: "")
                put("checkedAt", now)
            }

            prefs.edit()
                .putString(KEY_NOTIFIED, seenMap.toString())
                .putLong(KEY_LAST_NOTIFY, now)
                .putString(KEY_LAST_SUMMARY, payload.toString())
                .apply()

            showDigestNotification(context, payload)
        }

        private fun loadNotifiedMap(prefs: android.content.SharedPreferences, now: Long): JSONObject {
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

        private fun fetchDigikalaFresh(minDiscount: Int): List<MatchedOffer> {
            val out = mutableListOf<MatchedOffer>()
            val req = Request.Builder()
                .url("https://api.digikala.com/fresh/v1/incredible-offers/products/?page=1&sort=7&has_selling_stock=1")
                .header("User-Agent", UA)
                .header("Accept", "application/json")
                .build()
            try {
                httpClient.newCall(req).execute().use { resp ->
                    if (!resp.isSuccessful) return emptyList()
                    val body = JSONObject(resp.body?.string() ?: "{}")
                    val products = body.optJSONObject("data")?.optJSONArray("products") ?: return emptyList()
                    for (i in 0 until products.length()) {
                        val p = products.optJSONObject(i) ?: continue
                        if (p.optString("status") != "marketable") continue
                        val price = p.optJSONObject("default_variant")?.optJSONObject("price") ?: continue
                        val pct = price.optInt("discount_percent", 0)
                        if (pct < minDiscount) continue
                        val id = p.optString("id", "").trim()
                        val title = p.optString("title_fa", "").trim()
                        if (id.isEmpty() || title.isEmpty()) continue
                        out.add(
                            MatchedOffer(
                                key = "digikala:$id",
                                site = "digikala",
                                title = title,
                                discountPct = pct,
                                categoryId = detectCategoryId(title),
                            )
                        )
                    }
                }
            } catch (_: Throwable) {
                // ignore network error
            }
            return out
        }

        private fun fetchDigikalaJet(lat: Double, lon: Double, minDiscount: Int): List<MatchedOffer> {
            val out = mutableListOf<MatchedOffer>()
            val req = Request.Builder()
                .url("https://api.digikalajet.ir/v1/dynamic-pages/enfejarshahrivar/?latitude=$lat&longitude=$lon")
                .header("User-Agent", UA)
                .header("Accept", "application/json")
                .header("Origin", "https://www.digikalajet.com")
                .header("Referer", "https://www.digikalajet.com/")
                .build()
            try {
                httpClient.newCall(req).execute().use { resp ->
                    if (!resp.isSuccessful) return emptyList()
                    val body = JSONObject(resp.body?.string() ?: "{}")
                    val comps = body.optJSONObject("data")?.optJSONArray("components") ?: return emptyList()
                    val seen = mutableSetOf<String>()
                    for (i in 0 until comps.length()) {
                        val products = comps.optJSONObject(i)?.optJSONObject("data")?.optJSONArray("products") ?: continue
                        for (j in 0 until products.length()) {
                            val p = products.optJSONObject(j) ?: continue
                            val stock = p.optJSONObject("stock")
                            if (stock != null && !stock.optBoolean("has_stock", true)) continue
                            val price = p.optJSONObject("price") ?: continue
                            val rial = price.optDouble("price", 0.0)
                            val disc = price.optDouble("discount", 0.0)
                            val pctRaw = price.optInt("discount_percentage", 0)
                            val pct = if (pctRaw > 0) pctRaw else if (rial > 0 && disc > 0) ((100.0 * disc) / rial).toInt() else 0
                            if (pct < minDiscount) continue
                            val id = p.optString("id", "").trim()
                            val title = p.optString("title", "").trim()
                            if (id.isEmpty() || title.isEmpty() || !seen.add(id)) continue
                            out.add(
                                MatchedOffer(
                                    key = "jet:$id",
                                    site = "jet",
                                    title = title,
                                    discountPct = pct,
                                    categoryId = detectCategoryId(title),
                                )
                            )
                        }
                    }
                }
            } catch (_: Throwable) {
                // ignore network error
            }
            return out
        }

        private fun fetchOkalaDeals(lat: Double, lon: Double, deviceId: String, minDiscount: Int): List<MatchedOffer> {
            val out = mutableListOf<MatchedOffer>()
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
                    if (!resp.isSuccessful) return emptyList()
                    val body = JSONObject(resp.body?.string() ?: "{}")
                    val rows = body.optJSONObject("data")?.optJSONArray("stores") ?: return emptyList()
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
            } catch (_: Throwable) {
                return emptyList()
            }
            if (openIds.isEmpty()) return emptyList()

            val storeObjs = JSONArray()
            for (id in openIds) {
                storeObjs.put(JSONObject().put("id", id))
            }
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
            try {
                httpClient.newCall(offersReq).execute().use { resp ->
                    if (!resp.isSuccessful) return emptyList()
                    val body = JSONObject(resp.body?.string() ?: "{}")
                    val carousels = body.optJSONArray("carousels") ?: return emptyList()
                    val seen = mutableSetOf<String>()
                    for (i in 0 until carousels.length()) {
                        val products = carousels.optJSONObject(i)?.optJSONArray("products") ?: continue
                        for (j in 0 until products.length()) {
                            val p = products.optJSONObject(j) ?: continue
                            val hasQty = if (p.has("hasQuantity") && !p.isNull("hasQuantity")) {
                                p.optBoolean("hasQuantity", true)
                            } else {
                                p.optDouble("quantity", 1.0) > 0
                            }
                            if (!hasQty || p.optInt("supplyStatus", 0) == 2) continue
                            val pct = p.optInt("discountPercent", 0)
                            if (pct < minDiscount) continue
                            val id = p.optString("id", p.optString("productId", "")).trim()
                            val title = p.optString("name", "").trim()
                            if (id.isEmpty() || title.isEmpty() || !seen.add(id)) continue
                            out.add(
                                MatchedOffer(
                                    key = "okala:$id",
                                    site = "okala",
                                    title = title,
                                    discountPct = pct,
                                    categoryId = detectCategoryId(title),
                                )
                            )
                        }
                    }
                }
            } catch (_: Throwable) {
                // ignore
            }
            return out
        }
    }
}
