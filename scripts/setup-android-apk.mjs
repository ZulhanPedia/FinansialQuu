import fs from 'fs';
import path from 'path';

const PKG_PATH = 'com/zulhanpedia/finansialquu';
const androidRoot = path.resolve('android');
const mainJavaDir = path.join(androidRoot, 'app/src/main/java', PKG_PATH);
const manifestPath = path.join(androidRoot, 'app/src/main/AndroidManifest.xml');
const filePathsXml = path.join(androidRoot, 'app/src/main/res/xml/file_paths.xml');
const variablesGradlePath = path.join(androidRoot, 'variables.gradle');
const appGradlePath = path.join(androidRoot, 'app/build.gradle');
const mainActivityPath = path.join(mainJavaDir, 'MainActivity.java');
const pluginPath = path.join(mainJavaDir, 'ApkInstallerPlugin.java');

// 1. Add REQUEST_INSTALL_PACKAGES permission in AndroidManifest.xml
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');
  if (!manifest.includes('REQUEST_INSTALL_PACKAGES')) {
    manifest = manifest.replace(
      '<uses-permission android:name="android.permission.INTERNET" />',
      '<uses-permission android:name="android.permission.INTERNET" />\n    <uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />'
    );
    fs.writeFileSync(manifestPath, manifest, 'utf8');
  }
}

// 2. Ensure FileProvider paths include cache-path for APK update downloads
if (fs.existsSync(path.dirname(filePathsXml))) {
  const xmlContent = `<?xml version="1.0" encoding="utf-8"?>
<paths xmlns:android="http://schemas.android.com/apk/res/android">
    <external-path name="my_images" path="." />
    <cache-path name="apk_updates" path="." />
    <files-path name="apk_files" path="." />
    <external-cache-path name="ext_apk_updates" path="." />
</paths>
`;
  fs.writeFileSync(filePathsXml, xmlContent, 'utf8');
}

// 3. Inject native ApkInstallerPlugin for in-app APK update download & install
fs.mkdirSync(mainJavaDir, { recursive: true });
const pluginJava = `package com.zulhanpedia.finansialquu;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "ApkInstaller")
public class ApkInstallerPlugin extends Plugin {
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        String apkUrl = call.getString("url");
        String fileName = call.getString("fileName", "FinansialQuu-update.apk");
        if (apkUrl == null || apkUrl.trim().isEmpty()) {
            call.reject("URL file APK tidak valid.");
            return;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                && !getContext().getPackageManager().canRequestPackageInstalls()) {
            Intent permIntent = new Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + getContext().getPackageName())
            );
            permIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(permIntent);

            JSObject res = new JSObject();
            res.put("launched", false);
            res.put("needsPermission", true);
            res.put("message", "Aktifkan izin Sumber Tidak Dikenal untuk FinansialQuu, lalu tekan Install lagi.");
            call.resolve(res);
            return;
        }

        executor.execute(() -> {
            HttpURLConnection conn = null;
            try {
                String currentUrl = apkUrl;
                int redirects = 0;
                while (redirects < 6) {
                    URL url = new URL(currentUrl);
                    conn = (HttpURLConnection) url.openConnection();
                    conn.setInstanceFollowRedirects(false);
                    conn.setConnectTimeout(15000);
                    conn.setReadTimeout(30000);
                    int code = conn.getResponseCode();
                    if (code == HttpURLConnection.HTTP_MOVED_TEMP
                            || code == HttpURLConnection.HTTP_MOVED_PERM
                            || code == HttpURLConnection.HTTP_SEE_OTHER
                            || code == 307
                            || code == 308) {
                        String nextLoc = conn.getHeaderField("Location");
                        conn.disconnect();
                        if (nextLoc == null) break;
                        currentUrl = nextLoc;
                        redirects++;
                    } else {
                        break;
                    }
                }

                if (conn == null || conn.getResponseCode() >= 400) {
                    call.reject("Gagal mengunduh APK dari GitHub (HTTP " + (conn != null ? conn.getResponseCode() : 0) + ").");
                    return;
                }

                long totalBytes = conn.getContentLengthLong();
                File outFile = new File(getContext().getCacheDir(), fileName);
                try (InputStream in = conn.getInputStream(); FileOutputStream out = new FileOutputStream(outFile)) {
                    byte[] buf = new byte[8192];
                    long downloaded = 0;
                    int read;
                    int lastPct = -1;
                    while ((read = in.read(buf)) != -1) {
                        out.write(buf, 0, read);
                        downloaded += read;
                        if (totalBytes > 0) {
                            int pct = (int) ((downloaded * 100L) / totalBytes);
                            if (pct != lastPct) {
                                lastPct = pct;
                                JSObject evt = new JSObject();
                                evt.put("progress", pct);
                                notifyListeners("downloadProgress", evt);
                            }
                        }
                    }
                }

                Uri apkUri = FileProvider.getUriForFile(
                    getContext(),
                    getContext().getPackageName() + ".fileprovider",
                    outFile
                );

                Intent installIntent = new Intent(Intent.ACTION_VIEW);
                installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(installIntent);

                JSObject res = new JSObject();
                res.put("launched", true);
                res.put("message", "File APK selesai diunduh. Lanjutkan konfirmasi pemasangan di layar Android Anda.");
                call.resolve(res);
            } catch (Exception ex) {
                call.reject("Gagal mengunduh/memasang APK: " + ex.getMessage());
            } finally {
                if (conn != null) conn.disconnect();
            }
        });
    }
}
`;
fs.writeFileSync(pluginPath, pluginJava, 'utf8');

// 4. Register ApkInstallerPlugin & Android back-gesture history handling in MainActivity.java
const mainActivityJava = `package com.zulhanpedia.finansialquu;

import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ApkInstallerPlugin.class);
        super.onCreate(savedInstanceState);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() != null
                        && getBridge().getWebView() != null
                        && getBridge().getWebView().canGoBack()) {
                    getBridge().getWebView().goBack();
                } else {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                    setEnabled(true);
                }
            }
        });
    }
}
`;
fs.mkdirSync(mainJavaDir, { recursive: true });
fs.writeFileSync(mainActivityPath, mainActivityJava, 'utf8');

// 5. Enforce Android 10+ (minSdkVersion 29), targetSdk 35, versionCode/versionName, and release signing
if (fs.existsSync(variablesGradlePath)) {
  let vars = fs.readFileSync(variablesGradlePath, 'utf8');
  vars = vars.replace(/minSdkVersion\s*=\s*\d+/, 'minSdkVersion = 29');
  vars = vars.replace(/compileSdkVersion\s*=\s*\d+/, 'compileSdkVersion = 35');
  vars = vars.replace(/targetSdkVersion\s*=\s*\d+/, 'targetSdkVersion = 35');
  fs.writeFileSync(variablesGradlePath, vars, 'utf8');
}

const vCode = process.env.APP_VERSION_CODE;
const vName = process.env.APP_VERSION_NAME;
if (fs.existsSync(appGradlePath)) {
  let gradle = fs.readFileSync(appGradlePath, 'utf8');
  if (vCode) {
    gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${vCode}`);
  }
  if (vName) {
    gradle = gradle.replace(/versionName\s+"[^"]+"/, `versionName "${vName}"`);
  }
  gradle = gradle.replace(/minSdkVersion\s+(?:rootProject\.ext\.minSdkVersion|\d+)/, 'minSdkVersion 29');
  gradle = gradle.replace(/targetSdkVersion\s+(?:rootProject\.ext\.targetSdkVersion|\d+)/, 'targetSdkVersion 35');

  if (!gradle.includes('key.properties')) {
    const signingBlock = `
def keystorePropertiesFile = rootProject.file("key.properties")
def keystoreProperties = new Properties()
if (keystorePropertiesFile.exists()) {
    keystoreProperties.load(new FileInputStream(keystorePropertiesFile))
}

android {
    signingConfigs {
        release {
            if (keystorePropertiesFile.exists()) {
                keyAlias keystoreProperties['keyAlias']
                keyPassword keystoreProperties['keyPassword']
                storeFile file(keystoreProperties['storeFile'])
                storePassword keystoreProperties['storePassword']
            }
        }
    }
`;
    gradle = gradle.replace('android {', signingBlock);
    gradle = gradle.replace(
      /buildTypes\s*\{\s*release\s*\{/,
      `buildTypes {
        release {
            if (keystorePropertiesFile.exists()) {
                signingConfig signingConfigs.release
            }`
    );
  }
  fs.writeFileSync(appGradlePath, gradle, 'utf8');
}

// 6. Sync unified FinansialQuu Wallet+Coin launcher icon into Android mipmap-* & adaptive icon XML
const resDir = path.join(androidRoot, 'app/src/main/res');
const icon192 = path.resolve('public/pwa-192x192.png');
const icon512 = path.resolve('public/pwa-512x512.png');
const iconMaskable = path.resolve('public/pwa-maskable-512x512.png');
const mipmapBuckets = [
  { dir: 'mipmap-mdpi', src: icon192 },
  { dir: 'mipmap-hdpi', src: icon192 },
  { dir: 'mipmap-xhdpi', src: icon512 },
  { dir: 'mipmap-xxhdpi', src: icon512 },
  { dir: 'mipmap-xxxhdpi', src: icon512 },
];

for (const bucket of mipmapBuckets) {
  const targetDir = path.join(resDir, bucket.dir);
  fs.mkdirSync(targetDir, { recursive: true });
  if (fs.existsSync(bucket.src)) {
    fs.copyFileSync(bucket.src, path.join(targetDir, 'ic_launcher.png'));
    fs.copyFileSync(bucket.src, path.join(targetDir, 'ic_launcher_round.png'));
  }
  if (fs.existsSync(iconMaskable)) {
    fs.copyFileSync(iconMaskable, path.join(targetDir, 'ic_launcher_foreground.png'));
  }
}

const valuesDir = path.join(resDir, 'values');
fs.mkdirSync(valuesDir, { recursive: true });
fs.writeFileSync(
  path.join(valuesDir, 'ic_launcher_background.xml'),
  [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<resources>',
    '    <color name="ic_launcher_background">#1E3A8A</color>',
    '</resources>',
  ].join('\n') + '\n',
  'utf8'
);

const anyDpiDir = path.join(resDir, 'mipmap-anydpi-v26');
fs.mkdirSync(anyDpiDir, { recursive: true });
const adaptiveXml =
  [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">',
    '    <background android:drawable="@color/ic_launcher_background"/>',
    '    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>',
    '</adaptive-icon>',
  ].join('\n') + '\n';
fs.writeFileSync(path.join(anyDpiDir, 'ic_launcher.xml'), adaptiveXml, 'utf8');
fs.writeFileSync(path.join(anyDpiDir, 'ic_launcher_round.xml'), adaptiveXml, 'utf8');

console.log('Android 10+ (minSdk 29) APK installer & icon setup complete for com.zulhanpedia.finansialquu');
