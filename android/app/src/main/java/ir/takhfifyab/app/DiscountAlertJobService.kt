package ir.takhfifyab.app

import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.os.Build

/**
 * Built-in Android JobScheduler fallback for periodic discount checks.
 * Requires no external dependencies, persists across device reboots, and works
 * alongside AlarmManager to survive Doze / OEM battery throttling better.
 */
class DiscountAlertJobService : JobService() {

    override fun onStartJob(params: JobParameters?): Boolean {
        val cfg = DiscountAlertReceiver.loadConfig(applicationContext)
        if (!cfg.enabled) {
            return false
        }
        DiscountAlertReceiver.runCheckAsync(
            context = applicationContext,
            force = false,
            source = "job",
        ) {
            jobFinished(params, false)
        }
        return true
    }

    override fun onStopJob(params: JobParameters?): Boolean {
        return true
    }

    companion object {
        private const val JOB_ID = 4103

        fun schedule(context: Context, intervalMinutes: Int) {
            val scheduler = context.getSystemService(Context.JOB_SCHEDULER_SERVICE) as? JobScheduler ?: return
            val clampedMs = intervalMinutes.coerceIn(15, 240) * 60_000L
            val component = ComponentName(context, DiscountAlertJobService::class.java)
            val builder = JobInfo.Builder(JOB_ID, component)
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPersisted(true)

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                val flexMs = (clampedMs / 4L).coerceAtLeast(5L * 60_000L)
                builder.setPeriodic(clampedMs, flexMs)
            } else {
                builder.setPeriodic(clampedMs)
            }

            try {
                scheduler.schedule(builder.build())
            } catch (_: Throwable) {
                // ignore OEM scheduler restrictions
            }
        }

        fun cancel(context: Context) {
            val scheduler = context.getSystemService(Context.JOB_SCHEDULER_SERVICE) as? JobScheduler ?: return
            try {
                scheduler.cancel(JOB_ID)
            } catch (_: Throwable) {
                // ignore
            }
        }
    }
}
