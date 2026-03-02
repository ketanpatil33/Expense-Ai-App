package com.myapp

import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import android.util.Log
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.modules.core.DeviceEventManagerModule

// Package names of known UPI / banking apps in India
private val UPI_PACKAGES = setOf(
    "com.google.android.apps.nbu.paisa.user",   // Google Pay
    "com.phonepe.app",                           // PhonePe
    "net.one97.paytm",                           // Paytm
    "in.org.npci.upiapp",                        // BHIM UPI
    "com.whatsapp",                              // WhatsApp Pay
    "com.amazon.mShop.android.shopping",         // Amazon Pay
    "com.sbi.lotusintouch",                      // SBI YONO
    "com.sbi.SBIFreedomPlus",                   // SBI Freedom
    "com.csam.icici.bank.imobile",              // ICICI iMobile Pay
    "com.axis.mobile",                           // Axis Mobile
    "com.enstage.wibmo.hdfc",                   // HDFC PayZapp
    "com.lcode.simpl",                           // HDFC Mobile Banking
    "com.kotak.mobile.KayMobile",               // Kotak Mobile
    "com.mobikwik_new",                         // MobiKwik
    "com.freecharge.android",                   // FreeCharge
    "com.airtel.money.app",                     // Airtel Money
    "com.android.mms",                          // Default SMS app
    "com.samsung.android.messaging",            // Samsung Messages
    "com.google.android.apps.messaging",        // Google Messages
    "com.android.messaging",                    // AOSP Messaging
)

// Keywords that strongly suggest a payment notification
private val PAYMENT_KEYWORDS = setOf(
    "debited", "credited", "paid", "payment", "transaction",
    "upi", "sent", "received", "transferred", "purchase",
    "debit", "spend", "₹", "rs.", "rs ", "inr"
)

class NotificationListener : NotificationListenerService() {

    companion object {
        private const val TAG = "ExpenseAI"
        private var reactContext: ReactApplicationContext? = null

        fun setReactContext(ctx: ReactApplicationContext) {
            reactContext = ctx
        }

        fun emit(text: String) {
            try {
                reactContext
                    ?.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                    ?.emit("onPaymentNotification", text)
            } catch (e: Exception) {
                Log.e(TAG, "Failed to emit event: ${e.message}")
            }
        }
    }

    override fun onNotificationPosted(sbn: StatusBarNotification) {
        try {
            val packageName = sbn.packageName ?: return

            // Check if it's a known UPI / banking / SMS app
            val isKnownApp = UPI_PACKAGES.contains(packageName)
            val looksLikeBank = packageName.contains("bank", ignoreCase = true) ||
                    packageName.contains("pay", ignoreCase = true) ||
                    packageName.contains("upi", ignoreCase = true)

            if (!isKnownApp && !looksLikeBank) return

            val extras = sbn.notification?.extras ?: return
            val title = extras.getCharSequence("android.title")?.toString() ?: ""
            val text = extras.getCharSequence("android.text")?.toString() ?: ""
            val bigText = extras.getCharSequence("android.bigText")?.toString() ?: ""

            // Prefer bigText (expanded notification) over short text
            val body = if (bigText.isNotEmpty()) bigText else text
            val combined = "$title $body"
            val lower = combined.lowercase()

            // Must contain a payment keyword AND a numeric amount
            val hasKeyword = PAYMENT_KEYWORDS.any { lower.contains(it) }
            val hasAmount = lower.contains(Regex("[₹]|rs\\.?\\s*\\d|inr\\s*\\d|\\d+\\.?\\d*\\s*(rs|inr)"))

            if (hasKeyword && hasAmount) {
                Log.d(TAG, "Payment notification from $packageName: $combined")
                emit(combined.trim())
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error processing notification: ${e.message}")
        }
    }

    override fun onNotificationRemoved(sbn: StatusBarNotification) {
        // Not needed
    }
}
