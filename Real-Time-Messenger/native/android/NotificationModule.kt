package com.myapp

import android.content.Context
import android.content.Intent
import android.provider.Settings
import android.text.TextUtils
import android.util.Log
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule

class NotificationModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    init {
        // Share the ReactContext with the service so it can emit events
        NotificationListener.setReactContext(reactContext)
    }

    override fun getName(): String = "NotificationModule"

    /**
     * Check whether the user has granted Notification Access permission.
     * Returns a Boolean promise.
     */
    @ReactMethod
    fun isNotificationAccessGranted(promise: Promise) {
        try {
            val packageName = reactContext.packageName
            val flat = Settings.Secure.getString(
                reactContext.contentResolver,
                "enabled_notification_listeners"
            )
            val granted = !TextUtils.isEmpty(flat) && flat.contains(packageName)
            promise.resolve(granted)
        } catch (e: Exception) {
            Log.e("ExpenseAI", "isNotificationAccessGranted error: ${e.message}")
            promise.resolve(false)
        }
    }

    /**
     * Open the system Notification Access settings screen so the user can
     * grant permission to this app.
     */
    @ReactMethod
    fun openNotificationSettings(promise: Promise) {
        try {
            val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
            intent.flags = Intent.FLAG_ACTIVITY_NEW_TASK
            reactContext.startActivity(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            Log.e("ExpenseAI", "openNotificationSettings error: ${e.message}")
            promise.reject("ERROR", e.message)
        }
    }

    // Required for React Native event emitter (new architecture)
    @ReactMethod
    fun addListener(eventName: String) {}

    @ReactMethod
    fun removeListeners(count: Int) {}
}
