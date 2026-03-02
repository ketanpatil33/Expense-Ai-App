/**
 * Expo Config Plugin — Android NotificationListenerService
 *
 * This plugin:
 *   1. Declares the NotificationListenerService in AndroidManifest.xml
 *   2. Copies the three Kotlin native files into the generated android/ folder
 *   3. Registers NotificationPackage in MainApplication.kt
 *
 * Applied automatically when `eas build` runs `expo prebuild`.
 */

const {
  withAndroidManifest,
  withMainApplication,
  withDangerousMod,
} = require("@expo/config-plugins");
const fs = require("fs");
const path = require("path");

// ─── 1. Manifest: add the service declaration ────────────────────────────────
function withManifestService(config) {
  return withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application[0];
    if (!app.service) app.service = [];

    const alreadyAdded = app.service.some(
      (s) => s.$["android:name"] === ".NotificationListener"
    );

    if (!alreadyAdded) {
      app.service.push({
        $: {
          "android:name": ".NotificationListener",
          "android:label": "ExpenseAI Notification Listener",
          "android:permission":
            "android.permission.BIND_NOTIFICATION_LISTENER_SERVICE",
          "android:exported": "true",
        },
        "intent-filter": [
          {
            action: [
              {
                $: {
                  "android:name":
                    "android.service.notification.NotificationListenerService",
                },
              },
            ],
          },
        ],
      });
    }

    return cfg;
  });
}

// ─── 2. Copy Kotlin files into the generated android/ source tree ─────────────
function withKotlinFiles(config) {
  return withDangerousMod(config, [
    "android",
    (cfg) => {
      const packagePath =
        (cfg.android && cfg.android.package
          ? cfg.android.package
          : "com.myapp"
        ).replace(/\./g, "/");

      const destDir = path.join(
        cfg.modRequest.platformProjectRoot,
        "app",
        "src",
        "main",
        "java",
        packagePath
      );

      fs.mkdirSync(destDir, { recursive: true });

      const srcDir = path.join(__dirname, "..", "native", "android");
      const files = [
        "NotificationListener.kt",
        "NotificationModule.kt",
        "NotificationPackage.kt",
      ];

      files.forEach((file) => {
        const src = path.join(srcDir, file);
        const dest = path.join(destDir, file);
        if (fs.existsSync(src)) {
          // Replace the placeholder package name with the real one
          const realPkg = (cfg.android && cfg.android.package) || "com.myapp";
          let content = fs.readFileSync(src, "utf8");
          content = content.replace(/^package com\.myapp/m, `package ${realPkg}`);
          fs.writeFileSync(dest, content, "utf8");
          console.log(`[withNotificationListener] Copied ${file} → ${dest}`);
        } else {
          console.warn(`[withNotificationListener] Source not found: ${src}`);
        }
      });

      return cfg;
    },
  ]);
}

// ─── 3. Register NotificationPackage in MainApplication.kt ──────────────────
function withMainAppPackage(config) {
  return withMainApplication(config, (cfg) => {
    const realPkg = (cfg.android && cfg.android.package) || "com.myapp";
    let src = cfg.modResults.contents;

    // Add import (idempotent)
    const importLine = `import ${realPkg}.NotificationPackage`;
    if (!src.includes(importLine)) {
      // Insert after the last 'import' statement in the block
      src = src.replace(
        /(import com\.facebook\.react\.ReactApplication)/,
        `${importLine}\n$1`
      );
    }

    // Add package to getPackages() (idempotent, multiple format variants)
    if (!src.includes("NotificationPackage()")) {
      // Kotlin list return style
      src = src.replace(
        /PackageList\(this\)\.packages/,
        `PackageList(this).packages.also { it.add(NotificationPackage()) }`
      );

      // Fallback: manual list
      if (!src.includes("NotificationPackage()")) {
        src = src.replace(
          /packages\.add\(MainReactPackage\(\)\)/,
          `packages.add(MainReactPackage())\n            packages.add(NotificationPackage())`
        );
      }
    }

    cfg.modResults.contents = src;
    return cfg;
  });
}

// ─── Compose all mods ────────────────────────────────────────────────────────
module.exports = function withNotificationListener(config) {
  config = withManifestService(config);
  config = withKotlinFiles(config);
  config = withMainAppPackage(config);
  return config;
};
