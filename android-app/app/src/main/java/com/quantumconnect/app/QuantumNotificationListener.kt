package com.quantumconnect.app

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

data class CapturedAlert(
    val packageName: String,
    val title: String,
    val body: String,
    val timestamp: Long
)

class QuantumNotificationListener : NotificationListenerService() {

    companion object {
        private val _recentAlerts = MutableStateFlow<List<CapturedAlert>>(emptyList())
        val recentAlerts: StateFlow<List<CapturedAlert>> = _recentAlerts.asStateFlow()

        private val _recentNotificationCount = MutableStateFlow(0)
        val recentNotificationCount: StateFlow<Int> = _recentNotificationCount.asStateFlow()
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        val extras = sbn?.notification?.extras ?: return
        val pkg = sbn.packageName ?: return
        if (pkg == applicationContext.packageName) return

        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim().orEmpty()
        val body = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.trim().orEmpty()
        if (title.isEmpty() && body.isEmpty()) return

        val alert = CapturedAlert(
            packageName = pkg,
            title = title.ifEmpty { pkg },
            body = body,
            timestamp = sbn.postTime
        )

        val updated = (listOf(alert) + _recentAlerts.value).take(50)
        _recentAlerts.value = updated
        _recentNotificationCount.value = updated.size
    }
}
