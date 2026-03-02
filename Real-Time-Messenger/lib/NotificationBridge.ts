/**
 * NotificationBridge — JavaScript interface to the native NotificationModule.
 *
 * On a real Android device with the native APK build:
 *   - isGranted()          → checks if Notification Access is granted
 *   - openSettings()       → opens Android Notification Access settings
 *   - addListener(fn)      → fires fn(notificationText) on every payment notification
 *   - removeListener(sub)  → unsubscribes
 *
 * In Expo Go / web (no native module available):
 *   - isGranted() always returns false
 *   - openSettings() does nothing
 *   - addListener() does nothing but won't crash
 */

import { NativeModules, NativeEventEmitter, Platform } from "react-native";

const { NotificationModule } = NativeModules;

const EVENT_NAME = "onPaymentNotification";

/**
 * True only when the native module has been compiled into the APK.
 * Will be false in Expo Go and on the web.
 */
export const isNativeAvailable: boolean =
  Platform.OS === "android" && !!NotificationModule;

/**
 * Check whether the user has granted Notification Access.
 * Always returns false outside a native build.
 */
export async function isGranted(): Promise<boolean> {
  if (!isNativeAvailable) return false;
  try {
    return await NotificationModule.isNotificationAccessGranted();
  } catch {
    return false;
  }
}

/**
 * Open the system Notification Access settings screen.
 */
export async function openSettings(): Promise<void> {
  if (!isNativeAvailable) return;
  try {
    await NotificationModule.openNotificationSettings();
  } catch {
    /* ignore */
  }
}

/**
 * Subscribe to incoming payment notification text events.
 * Returns an unsubscribe function.
 *
 * The callback receives the raw notification string, e.g.:
 *   "Rs.500 paid to Swiggy via Google Pay UPI. Ref: 123456"
 */
export function addNotificationListener(
  callback: (notificationText: string) => void
): () => void {
  if (!isNativeAvailable) return () => {};

  const emitter = new NativeEventEmitter(NotificationModule);
  const subscription = emitter.addListener(EVENT_NAME, callback);
  return () => subscription.remove();
}
