package ir.takhfifyab.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.view.View
import android.widget.RemoteViews
import org.json.JSONArray
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class HotDealsWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        for (appWidgetId in appWidgetIds) {
            updateOne(context, appWidgetManager, appWidgetId)
        }
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        if (intent.action == ACTION_REFRESH) {
            val pending = goAsync()
            DiscountAlertReceiver.refreshWidgetDealsAsync(context.applicationContext) {
                try {
                    updateAll(context.applicationContext)
                } finally {
                    pending.finish()
                }
            }
        }
    }

    companion object {
        const val ACTION_REFRESH = "ir.takhfifyab.app.ACTION_REFRESH_WIDGET"

        private val SITE_NAMES = mapOf(
            "okala" to "اکالا",
            "digikala" to "دیجی‌کالا",
            "jet" to "جت",
            "snapp" to "اسنپ",
            "basalam" to "باسلام",
        )

        private val ROW_IDS = intArrayOf(
            R.id.widget_row_1,
            R.id.widget_row_2,
            R.id.widget_row_3,
            R.id.widget_row_4,
        )
        private val TITLE_IDS = intArrayOf(
            R.id.widget_item_1_title,
            R.id.widget_item_2_title,
            R.id.widget_item_3_title,
            R.id.widget_item_4_title,
        )
        private val PCT_IDS = intArrayOf(
            R.id.widget_item_1_pct,
            R.id.widget_item_2_pct,
            R.id.widget_item_3_pct,
            R.id.widget_item_4_pct,
        )

        private fun faDigits(value: Any): String {
            val map = "۰۱۲۳۴۵۶۷۸۹"
            return value.toString().map { ch ->
                if (ch in '0'..'9') map[ch - '0'] else ch
            }.joinToString("")
        }

        fun updateAll(context: Context) {
            val manager = AppWidgetManager.getInstance(context) ?: return
            val ids = manager.getAppWidgetIds(ComponentName(context, HotDealsWidgetProvider::class.java))
            if (ids.isEmpty()) return
            for (id in ids) {
                updateOne(context, manager, id)
            }
        }

        private fun updateOne(context: Context, manager: AppWidgetManager, widgetId: Int) {
            val views = RemoteViews(context.packageName, R.layout.widget_hot_deals)

            val openIntent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
            }
            val openPi = PendingIntent.getActivity(
                context,
                5101,
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.widget_root, openPi)

            val refreshIntent = Intent(context, HotDealsWidgetProvider::class.java).apply {
                action = ACTION_REFRESH
            }
            val refreshPi = PendingIntent.getBroadcast(
                context,
                5102,
                refreshIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.widget_refresh, refreshPi)

            val prefs = context.getSharedPreferences(DiscountAlertReceiver.PREFS_NAME, Context.MODE_PRIVATE)
            val raw = prefs.getString(DiscountAlertReceiver.KEY_WIDGET_DEALS, "[]") ?: "[]"
            val updatedAt = prefs.getLong(DiscountAlertReceiver.KEY_WIDGET_UPDATED_AT, 0L)
            val cfg = DiscountAlertReceiver.loadConfig(context)
            views.setTextViewText(R.id.widget_title, "تخفیف‌های بالای ${faDigits(cfg.minDiscount)}٪")

            val deals = try {
                JSONArray(raw)
            } catch (_: Throwable) {
                JSONArray()
            }

            if (deals.length() == 0) {
                views.setViewVisibility(R.id.widget_empty, View.VISIBLE)
                for (id in ROW_IDS) views.setViewVisibility(id, View.GONE)
            } else {
                views.setViewVisibility(R.id.widget_empty, View.GONE)
                for (i in 0 until ROW_IDS.size) {
                    if (i < deals.length()) {
                        val obj = deals.optJSONObject(i)
                        val title = obj?.optString("title", "").orEmpty()
                        val siteKey = obj?.optString("site", "").orEmpty()
                        val siteLabel = SITE_NAMES[siteKey] ?: ""
                        val pct = obj?.optInt("discountPct", 0) ?: 0
                        val prefix = if (siteLabel.isNotEmpty()) "$siteLabel · " else ""
                        views.setTextViewText(TITLE_IDS[i], "$prefix$title")
                        views.setTextViewText(PCT_IDS[i], "${faDigits(pct)}٪")
                        views.setViewVisibility(ROW_IDS[i], View.VISIBLE)
                    } else {
                        views.setViewVisibility(ROW_IDS[i], View.GONE)
                    }
                }
            }

            if (updatedAt > 0L) {
                val timeStr = SimpleDateFormat("HH:mm", Locale.US).format(Date(updatedAt))
                views.setTextViewText(R.id.widget_footer, "آخرین بروزرسانی: ${faDigits(timeStr)}")
                views.setViewVisibility(R.id.widget_footer, View.VISIBLE)
            } else {
                views.setViewVisibility(R.id.widget_footer, View.GONE)
            }

            manager.updateAppWidget(widgetId, views)
        }
    }
}
