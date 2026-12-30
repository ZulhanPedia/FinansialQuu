import JSZip from 'jszip';
import { FINANSIALKU_APPS_SCRIPT } from './appsScriptCode.ts';

export const FINALSIALQUU_PACKAGE_ID = 'com.zulhanpedia.finansialquu';
export const FINALSIALQUU_APP_NAME = 'FinansialQuu';

export const CAPACITOR_CONFIG = `{
  "appId": "com.zulhanpedia.finansialquu",
  "appName": "FinansialQuu",
  "webDir": "dist",
  "server": {
    "androidScheme": "https"
  }
}
`;

export const PORTABLE_PACKAGE_JSON = `{
  "name": "finansialquu",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "lint": "tsc --noEmit"
  },
  "dependencies": {
    "@tailwindcss/vite": "^4.3.3",
    "@vitejs/plugin-react": "^6.1.1",
    "jszip": "^3.10.2",
    "lucide-react": "^0.546.0",
    "react": "^19.0.1",
    "react-dom": "^19.0.1",
    "tesseract.js": "^7.0.0",
    "vite": "^8.3.0"
  },
  "devDependencies": {
    "@types/node": "^22.14.0",
    "@types/react": "^19.3.0",
    "@types/react-dom": "^19.3.0",
    "autoprefixer": "^10.4.21",
    "tailwindcss": "^4.3.3",
    "typescript": "^5.8.3",
    "vite-plugin-pwa": "^2.0.0"
  }
}
`;

export const PORTABLE_VITE_CONFIG = `import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const isApkBuild = process.env.VITE_BUILD_TARGET === 'apk';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    ...(!isApkBuild
      ? [
          VitePWA({
            registerType: 'autoUpdate',
            includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png'],
            manifest: {
              id: '/',
              name: 'FinansialQuu — Catatan Keuangan & Tabungan',
              short_name: 'FinansialQuu',
              description: 'Aplikasi pencatat keuangan pribadi, scan struk offline, dan sinkronisasi Google Spreadsheet di perangkat Anda.',
              theme_color: '#2563EB',
              background_color: '#ECEEF1',
              display: 'standalone',
              start_url: '/',
              scope: '/',
              icons: [
                { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
                { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
                { src: '/pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
              ]
            },
            workbox: {
              maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
              globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}']
            }
          })
        ]
      : []),
    {
      name: 'copy-unbundled-src-assets',
      apply: 'build',
      closeBundle(error) {
        if (error) return;
        const distDir = path.resolve(__dirname, 'dist');
        const srcAssets = path.resolve(__dirname, 'src/assets');
        const distAssets = path.resolve(distDir, 'src/assets');
        if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
          fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
        }
        if (isApkBuild && fs.existsSync(distDir)) {
          const cleanupSw = [
            'self.addEventListener("install", () => self.skipWaiting());',
            'self.addEventListener("activate", (event) => {',
            '  event.waitUntil(',
            '    caches.keys()',
            '      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))',
            '      .then(() => self.registration.unregister())',
            '      .then(() => self.clients.matchAll())',
            '      .then((clients) => clients.forEach((c) => c.navigate(c.url)))',
            '  );',
            '});'
          ].join('\\n') + '\\n';
          fs.writeFileSync(path.join(distDir, 'sw.js'), cleanupSw, 'utf8');
        }
      }
    }
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.')
    }
  }
});
`;

export const SETUP_ANDROID_APK_SCRIPT = `import fs from 'fs';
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

const receiptPluginPath = path.join(mainJavaDir, 'ReceiptCameraPlugin.java');
const biometricPluginPath = path.join(mainJavaDir, 'FinansialQuuBiometricPlugin.java');

// 1. Add REQUEST_INSTALL_PACKAGES, CAMERA & media permissions in AndroidManifest.xml
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');
  if (!manifest.includes('REQUEST_INSTALL_PACKAGES')) {
    manifest = manifest.replace(
      '<uses-permission android:name="android.permission.INTERNET" />',
      '<uses-permission android:name="android.permission.INTERNET" />\\n    <uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />'
    );
  }
  if (!manifest.includes('android.permission.CAMERA')) {
    manifest = manifest.replace(
      '<uses-permission android:name="android.permission.INTERNET" />',
      '<uses-permission android:name="android.permission.INTERNET" />\\n    <uses-permission android:name="android.permission.CAMERA" />'
    );
  }
  if (!manifest.includes('android.permission.READ_MEDIA_IMAGES')) {
    manifest = manifest.replace(
      '<uses-permission android:name="android.permission.INTERNET" />',
      '<uses-permission android:name="android.permission.INTERNET" />\\n    <uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />\\n    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />'
    );
  }
  if (!manifest.includes('FinansialQuuWidgetProvider')) {
    const widgetManifestBlock = [
      '        <receiver',
      '            android:name=".FinansialQuuWidgetProvider"',
      '            android:exported="true"',
      '            android:label="FinansialQuu">',
      '            <intent-filter>',
      '                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />',
      '            </intent-filter>',
      '            <meta-data',
      '                android:name="android.appwidget.provider"',
      '                android:resource="@xml/fq_widget_info" />',
      '        </receiver>',
      '        <activity',
      '            android:name=".QuickEntryWidgetActivity"',
      '            android:exported="false"',
      '            android:theme="@style/Theme.FqQuickOverlay"',
      '            android:taskAffinity=""',
      '            android:excludeFromRecents="true"',
      '            android:launchMode="singleInstance"',
      '            android:windowSoftInputMode="stateVisible|adjustResize" />',
      '    </application>',
    ].join('\\n');
    manifest = manifest.replace('</application>', widgetManifestBlock);
  }
  if (!manifest.includes('android.intent.category.LAUNCHER</category>') && !manifest.includes('<queries>')) {
    const queriesBlock = [
      '    <queries>',
      '        <intent>',
      '            <action android:name="android.intent.action.MAIN" />',
      '            <category android:name="android.intent.category.LAUNCHER" />',
      '        </intent>',
      '    </queries>',
      '</manifest>',
    ].join('\\n');
    manifest = manifest.replace('</manifest>', queriesBlock);
  }
  if (!manifest.includes('android.permission.RECEIVE_BOOT_COMPLETED')) {
    manifest = manifest.replace(
      '<uses-permission android:name="android.permission.INTERNET" />',
      '<uses-permission android:name="android.permission.INTERNET" />\\n    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />'
    );
  }
  if (!manifest.includes('FinansialQuuNotificationListener')) {
    const notifServiceBlock = [
      '        <service',
      '            android:name=".FinansialQuuNotificationListener"',
      '            android:label="FinansialQuu Auto Catat"',
      '            android:permission="android.permission.BIND_NOTIFICATION_LISTENER_SERVICE"',
      '            android:stopWithTask="false"',
      '            android:exported="true">',
      '            <intent-filter>',
      '                <action android:name="android.service.notification.NotificationListenerService" />',
      '            </intent-filter>',
      '        </service>',
      '    </application>',
    ].join('\\n');
    manifest = manifest.replace('</application>', notifServiceBlock);
  } else if (!manifest.includes('android:stopWithTask="false"')) {
    manifest = manifest.replace(
      'android:name=".FinansialQuuNotificationListener"',
      'android:name=".FinansialQuuNotificationListener"\\n            android:stopWithTask="false"'
    );
  }
  if (!manifest.includes('FinansialQuuNotifBootReceiver')) {
    const bootReceiverBlock = [
      '        <receiver',
      '            android:name=".FinansialQuuNotifBootReceiver"',
      '            android:enabled="true"',
      '            android:exported="true">',
      '            <intent-filter>',
      '                <action android:name="android.intent.action.BOOT_COMPLETED" />',
      '                <action android:name="android.intent.action.LOCKED_BOOT_COMPLETED" />',
      '                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />',
      '            </intent-filter>',
      '        </receiver>',
      '    </application>',
    ].join('\\n');
    manifest = manifest.replace('</application>', bootReceiverBlock);
  }
  fs.writeFileSync(manifestPath, manifest, 'utf8');
}

// 2. Ensure FileProvider paths include cache-path for APK update downloads
if (fs.existsSync(path.dirname(filePathsXml))) {
  const xmlContent = \`<?xml version="1.0" encoding="utf-8"?>
<paths xmlns:android="http://schemas.android.com/apk/res/android">
    <external-path name="my_images" path="." />
    <cache-path name="apk_updates" path="." />
    <files-path name="apk_files" path="." />
    <external-cache-path name="ext_apk_updates" path="." />
</paths>
\`;
  fs.writeFileSync(filePathsXml, xmlContent, 'utf8');
}

// 3. Inject native ApkInstallerPlugin for in-app APK update download & install
fs.mkdirSync(mainJavaDir, { recursive: true });
const pluginJava = \`package com.zulhanpedia.finansialquu;

import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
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

    @PluginMethod
    public void saveBase64File(PluginCall call) {
        String base64 = call.getString("base64");
        String fileName = call.getString("fileName", "FinansialQuu-Laporan.xlsx");
        String mimeType = call.getString("mimeType", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        boolean openAfterSave = Boolean.TRUE.equals(call.getBoolean("openAfterSave", true));

        if (base64 == null || base64.isEmpty()) {
            call.reject("Isi file kosong.");
            return;
        }

        executor.execute(() -> {
            try {
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                Uri savedUri = null;

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Downloads.DISPLAY_NAME, fileName);
                    values.put(MediaStore.Downloads.MIME_TYPE, mimeType);
                    values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                    try {
                        savedUri = getContext().getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                    } catch (Exception mimeErr) {
                        ContentValues fallbackValues = new ContentValues();
                        fallbackValues.put(MediaStore.Downloads.DISPLAY_NAME, fileName);
                        fallbackValues.put(MediaStore.Downloads.MIME_TYPE, "application/octet-stream");
                        fallbackValues.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                        savedUri = getContext().getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, fallbackValues);
                    }
                    if (savedUri != null) {
                        try (OutputStream os = getContext().getContentResolver().openOutputStream(savedUri)) {
                            if (os != null) {
                                os.write(bytes);
                            }
                        }
                    }
                }

                if (savedUri == null) {
                    File cacheFile = new File(getContext().getCacheDir(), fileName);
                    try (FileOutputStream fos = new FileOutputStream(cacheFile)) {
                        fos.write(bytes);
                    }
                    savedUri = FileProvider.getUriForFile(
                        getContext(),
                        getContext().getPackageName() + ".fileprovider",
                        cacheFile
                    );
                }

                if (openAfterSave && savedUri != null) {
                    try {
                        Intent viewIntent = new Intent(Intent.ACTION_VIEW);
                        viewIntent.setDataAndType(savedUri, mimeType);
                        viewIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                        getContext().startActivity(viewIntent);
                    } catch (Exception ignored) {
                        // Jika tidak ada aplikasi pembaca file di HP, file tetap aman tersimpan di Download
                    }
                }

                JSObject res = new JSObject();
                res.put("saved", true);
                res.put("fileName", fileName);
                res.put("message", "File tersimpan di folder Download: " + fileName);
                call.resolve(res);
            } catch (Exception ex) {
                call.reject("Gagal menyimpan file: " + ex.getMessage());
            }
        });
    }
}
\`;
fs.writeFileSync(pluginPath, pluginJava, 'utf8');

// 3b. Inject native ReceiptCameraPlugin supporting BOTH real Android Camera and Gallery photo picker
const receiptCameraJava = \`package com.zulhanpedia.finansialquu;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Matrix;
import android.media.ExifInterface;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;

@CapacitorPlugin(
    name = "ReceiptCamera",
    permissions = {
        @Permission(alias = "camera", strings = { Manifest.permission.CAMERA })
    }
)
public class ReceiptCameraPlugin extends Plugin {
    private File pendingPhotoFile;

    @PluginMethod
    public void capturePhoto(PluginCall call) {
        if (getPermissionState("camera") != PermissionState.GRANTED) {
            requestPermissionForAlias("camera", call, "cameraPermsCallback");
            return;
        }
        launchCamera(call);
    }

    @PluginMethod
    public void pickFromGallery(PluginCall call) {
        try {
            Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
            intent.setType("image/*");
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            Intent chooser = Intent.createChooser(intent, "Pilih Foto Struk");
            startActivityForResult(call, chooser, "onGalleryResult");
        } catch (Exception ex) {
            call.reject("Tidak dapat membuka galeri foto: " + ex.getMessage());
        }
    }

    @PermissionCallback
    private void cameraPermsCallback(PluginCall call) {
        if (getPermissionState("camera") == PermissionState.GRANTED) {
            launchCamera(call);
        } else {
            call.reject("Izin kamera diperlukan untuk memotret struk.");
        }
    }

    private void launchCamera(PluginCall call) {
        try {
            File cacheDir = getContext().getCacheDir();
            File photoFile = File.createTempFile("struk_", ".jpg", cacheDir);
            pendingPhotoFile = photoFile;

            Uri photoUri = FileProvider.getUriForFile(
                getContext(),
                getContext().getPackageName() + ".fileprovider",
                photoFile
            );

            Intent intent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            intent.putExtra(MediaStore.EXTRA_OUTPUT, photoUri);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.JELLY_BEAN) {
                intent.setClipData(ClipData.newRawUri("", photoUri));
            }
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            startActivityForResult(call, intent, "onCameraResult");
        } catch (Exception ex) {
            call.reject("Tidak dapat membuka kamera perangkat: " + ex.getMessage());
        }
    }

    @ActivityCallback
    private void onCameraResult(PluginCall call, ActivityResult result) {
        File photoFile = pendingPhotoFile;
        pendingPhotoFile = null;

        if (call == null) {
            if (photoFile != null && photoFile.exists()) {
                photoFile.delete();
            }
            return;
        }

        if (result == null || result.getResultCode() != Activity.RESULT_OK || photoFile == null || !photoFile.exists()) {
            if (photoFile != null && photoFile.exists()) {
                photoFile.delete();
            }
            JSObject cancelled = new JSObject();
            cancelled.put("cancelled", true);
            call.resolve(cancelled);
            return;
        }

        try {
            processImageFileToCall(photoFile, call);
        } finally {
            if (photoFile.exists()) {
                photoFile.delete();
            }
        }
    }

    @ActivityCallback
    private void onGalleryResult(PluginCall call, ActivityResult result) {
        if (call == null) return;

        if (result == null || result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            JSObject cancelled = new JSObject();
            cancelled.put("cancelled", true);
            call.resolve(cancelled);
            return;
        }

        Uri pickedUri = result.getData().getData();
        File tempFile = null;
        try {
            tempFile = File.createTempFile("galeri_", ".jpg", getContext().getCacheDir());
            try (InputStream in = getContext().getContentResolver().openInputStream(pickedUri);
                 FileOutputStream out = new FileOutputStream(tempFile)) {
                if (in == null) {
                    call.reject("Tidak dapat membaca foto yang dipilih dari galeri.");
                    return;
                }
                byte[] buf = new byte[8192];
                int len;
                while ((len = in.read(buf)) != -1) {
                    out.write(buf, 0, len);
                }
            }
            processImageFileToCall(tempFile, call);
        } catch (Exception ex) {
            call.reject("Gagal memproses foto dari galeri: " + ex.getMessage());
        } finally {
            if (tempFile != null && tempFile.exists()) {
                tempFile.delete();
            }
        }
    }

    private void processImageFileToCall(File photoFile, PluginCall call) {
        try {
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            BitmapFactory.decodeFile(photoFile.getAbsolutePath(), bounds);

            int maxDim = 1600;
            int sampleSize = 1;
            int w = bounds.outWidth;
            int h = bounds.outHeight;
            while ((w / sampleSize) > maxDim || (h / sampleSize) > maxDim) {
                sampleSize *= 2;
            }

            BitmapFactory.Options opts = new BitmapFactory.Options();
            opts.inSampleSize = sampleSize;
            Bitmap bmp = BitmapFactory.decodeFile(photoFile.getAbsolutePath(), opts);

            if (bmp == null) {
                call.reject("Foto gagal dibaca. Pastikan file berupa gambar JPG/PNG.");
                return;
            }

            try {
                ExifInterface exif = new ExifInterface(photoFile.getAbsolutePath());
                int orientation = exif.getAttributeInt(
                    ExifInterface.TAG_ORIENTATION,
                    ExifInterface.ORIENTATION_NORMAL
                );
                int deg = 0;
                if (orientation == ExifInterface.ORIENTATION_ROTATE_90) deg = 90;
                else if (orientation == ExifInterface.ORIENTATION_ROTATE_180) deg = 180;
                else if (orientation == ExifInterface.ORIENTATION_ROTATE_270) deg = 270;
                if (deg != 0) {
                    Matrix matrix = new Matrix();
                    matrix.postRotate(deg);
                    Bitmap rotated = Bitmap.createBitmap(bmp, 0, 0, bmp.getWidth(), bmp.getHeight(), matrix, true);
                    if (rotated != bmp) {
                        bmp.recycle();
                        bmp = rotated;
                    }
                }
            } catch (Exception ignored) {
                // Keep original orientation if EXIF unavailable
            }

            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            bmp.compress(Bitmap.CompressFormat.JPEG, 88, baos);
            bmp.recycle();

            String b64 = Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP);
            JSObject out = new JSObject();
            out.put("cancelled", false);
            out.put("dataUrl", "data:image/jpeg;base64," + b64);
            call.resolve(out);
        } catch (Exception ex) {
            call.reject("Gagal memproses foto: " + ex.getMessage());
        }
    }
}
\`;
fs.writeFileSync(receiptPluginPath, receiptCameraJava, 'utf8');

// 3c. Inject Android Home Screen Widget Provider, Floating Quick Entry Activity & Capacitor Bridge Plugin
const widgetProviderPath = path.join(mainJavaDir, 'FinansialQuuWidgetProvider.java');
const quickActivityPath = path.join(mainJavaDir, 'QuickEntryWidgetActivity.java');
const widgetPluginPath = path.join(mainJavaDir, 'FinansialQuuWidgetPlugin.java');

const widgetProviderJava = \`package com.zulhanpedia.finansialquu;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.view.View;
import android.widget.RemoteViews;
import androidx.core.content.ContextCompat;
import org.json.JSONArray;
import org.json.JSONObject;

public class FinansialQuuWidgetProvider extends AppWidgetProvider {
    public static final String PREFS_NAME = "fq_widget_store";
    public static final String KEY_SNAPSHOT = "snapshot_json";
    public static final String KEY_PENDING = "pending_entries_json";
    public static final String KEY_PENDING_MENU = "pending_open_menu";
    public static final String EXTRA_OPEN_MENU = "fq_open_menu";

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateWidget(context, appWidgetManager, appWidgetId);
        }
    }

    public static void updateAllWidgets(Context context) {
        try {
            AppWidgetManager manager = AppWidgetManager.getInstance(context);
            ComponentName component = new ComponentName(context, FinansialQuuWidgetProvider.class);
            int[] ids = manager.getAppWidgetIds(component);
            if (ids != null && ids.length > 0) {
                for (int id : ids) {
                    updateWidget(context, manager, id);
                }
            }
        } catch (Exception ignored) {
        }
    }

    private static PendingIntent makeAppPendingIntent(Context context, String menu, int requestCode) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.putExtra(EXTRA_OPEN_MENU, menu);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getActivity(context, requestCode, intent, flags);
    }

    private static PendingIntent makeQuickEntryPendingIntent(Context context) {
        Intent intent = new Intent(context, QuickEntryWidgetActivity.class);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getActivity(context, 3001, intent, flags);
    }

    private static void bindRow(
        Context context,
        RemoteViews views,
        int rowId,
        int titleId,
        int subId,
        int amountId,
        JSONObject item,
        boolean hideBalances
    ) {
        if (item == null) {
            views.setViewVisibility(rowId, View.GONE);
            return;
        }
        views.setViewVisibility(rowId, View.VISIBLE);
        String title = item.optString("title", "Transaksi");
        String subtitle = item.optString("subtitle", "");
        String amountText = item.optString("amountText", "");
        String kind = item.optString("kind", "expense");

        views.setTextViewText(titleId, title);
        views.setTextViewText(subId, subtitle);

        if ("pending".equals(kind)) {
            views.setTextViewText(amountId, "Antrean");
            views.setTextColor(amountId, ContextCompat.getColor(context, R.color.fq_widget_amber));
        } else {
            views.setTextViewText(amountId, hideBalances ? "Rp •••" : amountText);
            int colorRes = R.color.fq_widget_text_primary;
            if ("income".equals(kind)) {
                colorRes = R.color.fq_widget_income;
            } else if ("transfer".equals(kind)) {
                colorRes = R.color.fq_widget_accent;
            }
            views.setTextColor(amountId, ContextCompat.getColor(context, colorRes));
        }
    }

    private static void updateWidget(Context context, AppWidgetManager manager, int appWidgetId) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.fq_widget_layout);
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);

        String totalBalanceText = "Rp 0";
        boolean hideBalances = false;
        JSONArray recentArr = new JSONArray();
        try {
            String rawSnap = prefs.getString(KEY_SNAPSHOT, "");
            if (rawSnap != null && !rawSnap.isEmpty()) {
                JSONObject snap = new JSONObject(rawSnap);
                totalBalanceText = snap.optString("totalBalanceText", "Rp 0");
                hideBalances = snap.optBoolean("hideBalances", false);
                JSONArray r = snap.optJSONArray("recent");
                if (r != null) recentArr = r;
            }
        } catch (Exception ignored) {
        }

        JSONArray pendingArr = new JSONArray();
        try {
            String rawPending = prefs.getString(KEY_PENDING, "[]");
            if (rawPending != null && !rawPending.isEmpty()) {
                pendingArr = new JSONArray(rawPending);
            }
        } catch (Exception ignored) {
        }

        views.setTextViewText(R.id.fq_widget_balance, hideBalances ? "Rp •••••••" : totalBalanceText);

        int pendingCount = pendingArr.length();
        if (pendingCount > 0) {
            views.setViewVisibility(R.id.fq_widget_pending_badge, View.VISIBLE);
            views.setTextViewText(R.id.fq_widget_pending_badge, pendingCount + " antrean");
        } else {
            views.setViewVisibility(R.id.fq_widget_pending_badge, View.GONE);
        }

        // Gabungkan antrean terbaru di atas riwayat agar ketikan dari widget langsung terlihat
        JSONArray displayItems = new JSONArray();
        for (int i = pendingArr.length() - 1; i >= 0 && displayItems.length() < 3; i--) {
            JSONObject p = pendingArr.optJSONObject(i);
            if (p == null) continue;
            try {
                JSONObject row = new JSONObject();
                row.put("title", p.optString("text", "Catatan cepat"));
                row.put("subtitle", "Menunggu masuk Riwayat & Sheets");
                row.put("amountText", "Antrean");
                row.put("kind", "pending");
                displayItems.put(row);
            } catch (Exception ignored) {
            }
        }
        for (int i = 0; i < recentArr.length() && displayItems.length() < 3; i++) {
            JSONObject rItem = recentArr.optJSONObject(i);
            if (rItem != null) displayItems.put(rItem);
        }

        if (displayItems.length() == 0) {
            views.setViewVisibility(R.id.fq_widget_empty, View.VISIBLE);
            views.setViewVisibility(R.id.fq_widget_row_1, View.GONE);
            views.setViewVisibility(R.id.fq_widget_row_2, View.GONE);
            views.setViewVisibility(R.id.fq_widget_row_3, View.GONE);
        } else {
            views.setViewVisibility(R.id.fq_widget_empty, View.GONE);
            bindRow(context, views, R.id.fq_widget_row_1, R.id.fq_widget_row_1_title, R.id.fq_widget_row_1_sub, R.id.fq_widget_row_1_amt, displayItems.optJSONObject(0), hideBalances);
            bindRow(context, views, R.id.fq_widget_row_2, R.id.fq_widget_row_2_title, R.id.fq_widget_row_2_sub, R.id.fq_widget_row_2_amt, displayItems.optJSONObject(1), hideBalances);
            bindRow(context, views, R.id.fq_widget_row_3, R.id.fq_widget_row_3_title, R.id.fq_widget_row_3_sub, R.id.fq_widget_row_3_amt, displayItems.optJSONObject(2), hideBalances);
        }

        PendingIntent openHomePi = makeAppPendingIntent(context, "dashboard", 3002);
        PendingIntent openTxPi = makeAppPendingIntent(context, "transactions", 3003);
        PendingIntent quickPi = makeQuickEntryPendingIntent(context);

        views.setOnClickPendingIntent(R.id.fq_widget_header, openHomePi);
        views.setOnClickPendingIntent(R.id.fq_widget_quick_bar, quickPi);
        views.setOnClickPendingIntent(R.id.fq_widget_history_box, openTxPi);

        manager.updateAppWidget(appWidgetId, views);
    }
}
\`;
fs.writeFileSync(widgetProviderPath, widgetProviderJava, 'utf8');

const quickActivityJava = \`package com.zulhanpedia.finansialquu;

import android.app.Activity;
import android.app.DatePickerDialog;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Bundle;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.KeyEvent;
import android.view.View;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.AdapterView;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.ImageButton;
import android.widget.LinearLayout;
import android.widget.Spinner;
import android.widget.TextView;
import android.widget.Toast;
import androidx.core.content.ContextCompat;
import org.json.JSONArray;
import org.json.JSONObject;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class QuickEntryWidgetActivity extends Activity {
    private EditText inputField;
    private LinearLayout smartPanel;
    private LinearLayout debtTypeRow;
    private LinearLayout savingsTypeRow;
    private Button btnDebt;
    private Button btnReceivable;
    private Button btnPayDebt;
    private Button btnReceiveDebt;
    private Button btnSaveDeposit;
    private Button btnSaveWithdraw;
    private TextView labelName;
    private EditText nameField;
    private Spinner walletSpinner;
    private CheckBox updateWalletCheck;
    private Button dateBtn;

    private final List<String> walletIds = new ArrayList<>();
    private final List<String> walletNames = new ArrayList<>();

    private String detectedMode = "normal"; // "normal", "debt", "debt_payment", "savings"
    private String selectedDebtKind = "debt"; // "debt" or "receivable"
    private String selectedSavingsAction = "deposit"; // "deposit" or "withdraw"
    private String selectedDateIso = "";
    private String todayIso = "";

    private boolean userTouchedMode = false;
    private boolean userTouchedName = false;
    private boolean userTouchedWallet = false;
    private boolean userTouchedUpdateCheck = false;
    private boolean isProgrammaticUpdate = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.fq_quick_overlay);

        SimpleDateFormat localFmt = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        todayIso = localFmt.format(new Date());
        selectedDateIso = todayIso;

        View backdrop = findViewById(R.id.fq_overlay_backdrop);
        View card = findViewById(R.id.fq_overlay_card);
        inputField = findViewById(R.id.fq_overlay_input);
        Button saveBtn = findViewById(R.id.fq_overlay_save);
        ImageButton closeBtn = findViewById(R.id.fq_overlay_close);

        smartPanel = findViewById(R.id.fq_overlay_smart_panel);
        debtTypeRow = findViewById(R.id.fq_overlay_debt_types);
        savingsTypeRow = findViewById(R.id.fq_overlay_savings_types);
        btnDebt = findViewById(R.id.fq_btn_debt);
        btnReceivable = findViewById(R.id.fq_btn_receivable);
        btnPayDebt = findViewById(R.id.fq_btn_pay_debt);
        btnReceiveDebt = findViewById(R.id.fq_btn_receive_debt);
        btnSaveDeposit = findViewById(R.id.fq_btn_save_deposit);
        btnSaveWithdraw = findViewById(R.id.fq_btn_save_withdraw);
        labelName = findViewById(R.id.fq_overlay_name_label);
        nameField = findViewById(R.id.fq_overlay_name_input);
        walletSpinner = findViewById(R.id.fq_overlay_wallet_spinner);
        updateWalletCheck = findViewById(R.id.fq_overlay_update_wallet);
        dateBtn = findViewById(R.id.fq_overlay_date_btn);

        loadWalletsFromSnapshot();
        refreshDateButtonText();
        updateToggleStyles();

        backdrop.setOnClickListener(v -> finishOverlay());
        card.setOnClickListener(v -> {
            // Konsumsi ketukan agar tidak menutup kartu melayang
        });
        closeBtn.setOnClickListener(v -> finishOverlay());
        saveBtn.setOnClickListener(v -> saveQuickText());

        btnDebt.setOnClickListener(v -> {
            userTouchedMode = true;
            detectedMode = "debt";
            selectedDebtKind = "debt";
            updateToggleStyles();
        });
        btnReceivable.setOnClickListener(v -> {
            userTouchedMode = true;
            detectedMode = "debt";
            selectedDebtKind = "receivable";
            updateToggleStyles();
        });
        btnPayDebt.setOnClickListener(v -> {
            userTouchedMode = true;
            detectedMode = "debt_payment";
            selectedDebtKind = "debt";
            updateToggleStyles();
        });
        btnReceiveDebt.setOnClickListener(v -> {
            userTouchedMode = true;
            detectedMode = "debt_payment";
            selectedDebtKind = "receivable";
            updateToggleStyles();
        });
        btnSaveDeposit.setOnClickListener(v -> {
            userTouchedMode = true;
            detectedMode = "savings";
            selectedSavingsAction = "deposit";
            updateToggleStyles();
        });
        btnSaveWithdraw.setOnClickListener(v -> {
            userTouchedMode = true;
            detectedMode = "savings";
            selectedSavingsAction = "withdraw";
            updateToggleStyles();
        });

        nameField.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) {}
            @Override public void afterTextChanged(Editable s) {
                if (!isProgrammaticUpdate) userTouchedName = true;
            }
        });

        walletSpinner.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override
            public void onItemSelected(AdapterView<?> parent, View view, int position, long id) {
                if (!isProgrammaticUpdate) userTouchedWallet = true;
            }
            @Override public void onNothingSelected(AdapterView<?> parent) {}
        });

        updateWalletCheck.setOnCheckedChangeListener((btn, isChecked) -> {
            if (!isProgrammaticUpdate) userTouchedUpdateCheck = true;
        });

        dateBtn.setOnClickListener(v -> openDatePicker());

        inputField.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) {}
            @Override public void afterTextChanged(Editable s) {
                analyzeLiveInput(s != null ? s.toString() : "");
            }
        });

        inputField.setOnEditorActionListener((v, actionId, event) -> {
            if (actionId == EditorInfo.IME_ACTION_DONE
                || actionId == EditorInfo.IME_ACTION_SEND
                || (event != null && event.getKeyCode() == KeyEvent.KEYCODE_ENTER && event.getAction() == KeyEvent.ACTION_DOWN)) {
                saveQuickText();
                return true;
            }
            return false;
        });

        inputField.requestFocus();
        inputField.postDelayed(() -> {
            InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
            if (imm != null) {
                imm.showSoftInput(inputField, InputMethodManager.SHOW_IMPLICIT);
            }
        }, 120);
    }

    private void loadWalletsFromSnapshot() {
        walletIds.clear();
        walletNames.clear();
        try {
            SharedPreferences prefs = getSharedPreferences(FinansialQuuWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
            String rawSnap = prefs.getString(FinansialQuuWidgetProvider.KEY_SNAPSHOT, "");
            if (rawSnap != null && !rawSnap.isEmpty()) {
                JSONObject snap = new JSONObject(rawSnap);
                JSONArray wArr = snap.optJSONArray("wallets");
                if (wArr != null) {
                    for (int i = 0; i < wArr.length(); i++) {
                        JSONObject w = wArr.optJSONObject(i);
                        if (w == null) continue;
                        String id = w.optString("id", "").trim();
                        String name = w.optString("name", "").trim();
                        if (!name.isEmpty()) {
                            walletIds.add(id);
                            walletNames.add(name);
                        }
                    }
                }
            }
        } catch (Exception ignored) {
        }
        if (walletNames.isEmpty()) {
            walletIds.add("");
            walletNames.add("Tunai (Default)");
        }
        ArrayAdapter<String> adapter = new ArrayAdapter<>(
            this,
            android.R.layout.simple_spinner_item,
            walletNames
        );
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        walletSpinner.setAdapter(adapter);
    }

    private void openDatePicker() {
        Calendar cal = Calendar.getInstance();
        try {
            String[] parts = selectedDateIso.split("-");
            if (parts.length == 3) {
                cal.set(Calendar.YEAR, Integer.parseInt(parts[0]));
                cal.set(Calendar.MONTH, Integer.parseInt(parts[1]) - 1);
                cal.set(Calendar.DAY_OF_MONTH, Integer.parseInt(parts[2]));
            }
        } catch (Exception ignored) {
        }
        DatePickerDialog dlg = new DatePickerDialog(
            this,
            (view, year, month, dayOfMonth) -> {
                selectedDateIso = String.format(Locale.US, "%04d-%02d-%02d", year, month + 1, dayOfMonth);
                refreshDateButtonText();
            },
            cal.get(Calendar.YEAR),
            cal.get(Calendar.MONTH),
            cal.get(Calendar.DAY_OF_MONTH)
        );
        dlg.show();
    }

    private void refreshDateButtonText() {
        if (selectedDateIso.equals(todayIso)) {
            dateBtn.setText("Tgl: Hari ini");
        } else {
            dateBtn.setText("Tgl: " + selectedDateIso);
        }
    }

    private void styleChip(Button btn, boolean active) {
        btn.setBackgroundResource(active ? R.drawable.fq_widget_chip_active : R.drawable.fq_widget_input_bg);
        int textColor = active
            ? Color.WHITE
            : ContextCompat.getColor(this, R.color.fq_widget_text_primary);
        btn.setTextColor(textColor);
    }

    private void updateToggleStyles() {
        if ("normal".equals(detectedMode)) {
            smartPanel.setVisibility(View.GONE);
            return;
        }
        smartPanel.setVisibility(View.VISIBLE);
        boolean isSavings = "savings".equals(detectedMode);
        debtTypeRow.setVisibility(isSavings ? View.GONE : View.VISIBLE);
        savingsTypeRow.setVisibility(isSavings ? View.VISIBLE : View.GONE);
        updateWalletCheck.setVisibility(isSavings ? View.GONE : View.VISIBLE);
        labelName.setText(isSavings ? "Target:" : "Nama:");
        nameField.setHint(isSavings ? "Misal: Laptop" : "Misal: Udin");

        styleChip(btnDebt, "debt".equals(detectedMode) && "debt".equals(selectedDebtKind));
        styleChip(btnReceivable, "debt".equals(detectedMode) && "receivable".equals(selectedDebtKind));
        styleChip(btnPayDebt, "debt_payment".equals(detectedMode) && "debt".equals(selectedDebtKind));
        styleChip(btnReceiveDebt, "debt_payment".equals(detectedMode) && "receivable".equals(selectedDebtKind));
        styleChip(btnSaveDeposit, isSavings && "deposit".equals(selectedSavingsAction));
        styleChip(btnSaveWithdraw, isSavings && "withdraw".equals(selectedSavingsAction));
    }

    private int findMatchingWalletIndex(String lowerInput) {
        for (int i = 0; i < walletNames.size(); i++) {
            String wLower = walletNames.get(i).toLowerCase(Locale.ROOT).trim();
            if (wLower.length() < 2) continue;
            String cleanName = wLower.replace(" (default)", "");
            if (cleanName.length() >= 2 && Pattern.compile("\\\\\\\\b" + Pattern.quote(cleanName) + "\\\\\\\\b").matcher(lowerInput).find()) {
                return i;
            }
        }
        return -1;
    }

    private String stripWalletAndNumbers(String text) {
        String s = text;
        for (String w : walletNames) {
            String cleanName = w.replace(" (Default)", "").trim();
            if (cleanName.length() >= 2) {
                s = s.replaceAll("(?i)\\\\\\\\b" + Pattern.quote(cleanName) + "\\\\\\\\b", " ");
            }
        }
        s = s.replaceAll("(?i)\\\\\\\\b(?:rp\\\\\\\\.?\\\\\\\\s*)?\\\\\\\\d+(?:[.,]\\\\\\\\d+)*\\\\\\\\s*(?:rb|ribu|k|jt|juta|m)?\\\\\\\\b", " ");
        return s.replaceAll("\\\\\\\\s+", " ").trim();
    }

    private String titleCase(String raw) {
        String clean = raw.replaceAll("\\\\\\\\s+", " ").trim();
        if (clean.isEmpty()) return "";
        String[] parts = clean.split(" ");
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < Math.min(parts.length, 3); i++) {
            String p = parts[i];
            if (p.isEmpty()) continue;
            if (sb.length() > 0) sb.append(' ');
            sb.append(Character.toUpperCase(p.charAt(0)));
            if (p.length() > 1) sb.append(p.substring(1).toLowerCase(Locale.ROOT));
        }
        return sb.toString();
    }

    private void analyzeLiveInput(String raw) {
        String lower = raw.toLowerCase(Locale.ROOT).trim();
        if (lower.isEmpty()) {
            detectedMode = "normal";
            userTouchedMode = false;
            userTouchedName = false;
            userTouchedWallet = false;
            userTouchedUpdateCheck = false;
            updateToggleStyles();
            return;
        }

        boolean hasSavings = Pattern.compile("\\\\\\\\b(?:nabung|menabung|tabung|tabungan|celengan)\\\\\\\\b").matcher(lower).find();
        boolean hasDebtPay = Pattern.compile("\\\\\\\\b(?:bayar|nyicil|cicil|lunasi|lunas|balikin|kembalikan)\\\\\\\\s+(?:hutang|utang|pinjaman|piutang)\\\\\\\\b").matcher(lower).find()
            || Pattern.compile("\\\\\\\\b(?:terima|dapat)\\\\\\\\s+(?:bayar|pelunasan|cicilan)\\\\\\\\s+(?:hutang|utang|piutang)\\\\\\\\b").matcher(lower).find();
        boolean hasDebt = Pattern.compile("\\\\\\\\b(?:hutang|utang|ngutang|berhutang|berutang|pinjam|minjem|piutang|pinjamin|pinjemin|minjemin)\\\\\\\\b").matcher(lower).find();

        if (!userTouchedMode) {
            if (hasSavings) {
                detectedMode = "savings";
                boolean isWithdraw = Pattern.compile("\\\\\\\\b(?:tarik|ambil|cairkan)\\\\\\\\s+(?:dari\\\\\\\\s+)?(?:tabungan|celengan)\\\\\\\\b").matcher(lower).find();
                selectedSavingsAction = isWithdraw ? "withdraw" : "deposit";
            } else if (hasDebtPay) {
                detectedMode = "debt_payment";
                selectedDebtKind = lower.contains("piutang") || lower.contains("terima") ? "receivable" : "debt";
            } else if (hasDebt) {
                detectedMode = "debt";
                boolean isReceivable = Pattern.compile("\\\\\\\\b(?:piutang|pinjamin|pinjemin|minjemin|dipinjam)\\\\\\\\b").matcher(lower).find();
                selectedDebtKind = isReceivable ? "receivable" : "debt";
            } else {
                detectedMode = "normal";
            }
        }

        if (!"normal".equals(detectedMode)) {
            isProgrammaticUpdate = true;
            if (!userTouchedWallet) {
                int wIdx = findMatchingWalletIndex(lower);
                if (wIdx >= 0) walletSpinner.setSelection(wIdx);
            }
            if (!userTouchedUpdateCheck && !"savings".equals(detectedMode)) {
                boolean explicitOff = Pattern.compile("\\\\\\\\b(?:tanpa\\\\\\\\s+saldo|catat\\\\\\\\s+saja|hanya\\\\\\\\s+catat|no\\\\\\\\s+saldo)\\\\\\\\b").matcher(lower).find();
                boolean explicitOn = Pattern.compile("\\\\\\\\b(?:tambah\\\\\\\\s+saldo|potong\\\\\\\\s+saldo|ubah\\\\\\\\s+saldo|masuk\\\\\\\\s+saldo|keluar\\\\\\\\s+saldo|hutang\\\\\\\\s+saldo|utang\\\\\\\\s+saldo|piutang\\\\\\\\s+saldo|pinjam\\\\\\\\s+saldo)\\\\\\\\b").matcher(lower).find();
                updateWalletCheck.setChecked(!explicitOff && explicitOn);
            }
            if (!userTouchedName) {
                String base = stripWalletAndNumbers(raw);
                if ("savings".equals(detectedMode)) {
                    String goal = base.replaceAll("(?i)\\\\\\\\b(?:nabung|menabung|tabung|setor|isi|tambah|masuk|tarik|ambil|cairkan|tabungan|celengan|target|untuk|buat|ke|dari|di|uang|sebesar|senilai)\\\\\\\\b", " ");
                    nameField.setText(titleCase(goal));
                } else {
                    String person = "";
                    Matcher prep = Pattern.compile("(?i)\\\\\\\\b(?:dari|sama|kepada|ke|oleh|untuk|buat)\\\\\\\\s+([a-z][a-z0-9.'_-]*(?:\\\\\\\\s+[a-z][a-z0-9.'_-]*)?)").matcher(base);
                    if (prep.find()) {
                        person = prep.group(1);
                    } else {
                        person = base.replaceAll("(?i)\\\\\\\\b(?:saya|aku|gw|gue|bayar|cicil|nyicil|lunas|lunasi|balikin|kembalikan|terima|dapat|hutang|utang|ngutang|berhutang|pinjam|minjem|piutang|pinjaman|pinjamin|pinjemin|saldo|uang|dana|tanpa|catat|saja|hanya|tambah|potong|ubah|masuk|keluar|kemarin|ke|dari|sama|pakai|via|lewat|sebesar|senilai)\\\\\\\\b", " ");
                    }
                    person = person.replaceAll("(?i)\\\\\\\\b(?:saldo|uang|dana|tanpa|catat|saja|hanya|tambah|potong|ubah|masuk|keluar|kemarin|pakai|via|lewat)\\\\\\\\b", " ");
                    nameField.setText(titleCase(person));
                }
            }
            isProgrammaticUpdate = false;
        }

        updateToggleStyles();
    }

    private void saveQuickText() {
        String text = inputField.getText() != null ? inputField.getText().toString().trim() : "";
        if (text.isEmpty()) {
            Toast.makeText(this, "Ketik catatan dulu, misal: kopi 5rb gopay", Toast.LENGTH_SHORT).show();
            return;
        }

        try {
            SharedPreferences prefs = getSharedPreferences(FinansialQuuWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
            String raw = prefs.getString(FinansialQuuWidgetProvider.KEY_PENDING, "[]");
            JSONArray arr = (raw != null && !raw.isEmpty()) ? new JSONArray(raw) : new JSONArray();

            JSONObject entry = new JSONObject();
            entry.put("id", "wq_" + UUID.randomUUID().toString().substring(0, 8));
            entry.put("text", text);
            SimpleDateFormat isoFmt = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US);
            isoFmt.setTimeZone(TimeZone.getTimeZone("UTC"));
            entry.put("createdAt", isoFmt.format(new Date()));

            if (!"normal".equals(detectedMode)) {
                JSONObject ov = new JSONObject();
                ov.put("kind", detectedMode);
                if (!selectedDateIso.isEmpty()) {
                    ov.put("date", selectedDateIso);
                }
                int pos = walletSpinner.getSelectedItemPosition();
                if (pos >= 0 && pos < walletIds.size() && !walletIds.get(pos).isEmpty()) {
                    ov.put("walletId", walletIds.get(pos));
                }
                String nameVal = nameField.getText() != null ? nameField.getText().toString().trim() : "";
                if ("savings".equals(detectedMode)) {
                    ov.put("savingsAction", selectedSavingsAction);
                    if (!nameVal.isEmpty()) ov.put("goalName", nameVal);
                } else {
                    ov.put("debtKind", selectedDebtKind);
                    ov.put("updateWallet", updateWalletCheck.isChecked());
                    if (!nameVal.isEmpty()) ov.put("personName", nameVal);
                }
                entry.put("overrides", ov);
            }

            arr.put(entry);

            prefs.edit().putString(FinansialQuuWidgetProvider.KEY_PENDING, arr.toString()).apply();
            FinansialQuuWidgetProvider.updateAllWidgets(this);

            Toast.makeText(this, "Tersimpan! Akan masuk ke Riwayat & Sheets.", Toast.LENGTH_SHORT).show();
        } catch (Exception ex) {
            Toast.makeText(this, "Gagal menyimpan catatan cepat.", Toast.LENGTH_SHORT).show();
        }
        finishOverlay();
    }

    private void finishOverlay() {
        if (inputField != null) {
            InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
            if (imm != null) {
                imm.hideSoftInputFromWindow(inputField.getWindowToken(), 0);
            }
        }
        finish();
        overridePendingTransition(0, 0);
    }
}
\`;
fs.writeFileSync(quickActivityPath, quickActivityJava, 'utf8');

const widgetPluginJava = \`package com.zulhanpedia.finansialquu;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "FinansialQuuWidget")
public class FinansialQuuWidgetPlugin extends Plugin {
    @PluginMethod
    public void syncSnapshot(PluginCall call) {
        String payloadJson = call.getString("payloadJson", "");
        Context ctx = getContext();
        SharedPreferences prefs = ctx.getSharedPreferences(FinansialQuuWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().putString(FinansialQuuWidgetProvider.KEY_SNAPSHOT, payloadJson).apply();
        FinansialQuuWidgetProvider.updateAllWidgets(ctx);

        JSObject res = new JSObject();
        res.put("ok", true);
        call.resolve(res);
    }

    @PluginMethod
    public void consumePendingEntries(PluginCall call) {
        Context ctx = getContext();
        SharedPreferences prefs = ctx.getSharedPreferences(FinansialQuuWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
        String entriesJson = prefs.getString(FinansialQuuWidgetProvider.KEY_PENDING, "[]");
        prefs.edit().putString(FinansialQuuWidgetProvider.KEY_PENDING, "[]").apply();
        FinansialQuuWidgetProvider.updateAllWidgets(ctx);

        JSObject res = new JSObject();
        res.put("entriesJson", entriesJson != null ? entriesJson : "[]");
        call.resolve(res);
    }

    @PluginMethod
    public void consumePendingMenu(PluginCall call) {
        Context ctx = getContext();
        SharedPreferences prefs = ctx.getSharedPreferences(FinansialQuuWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
        String menu = prefs.getString(FinansialQuuWidgetProvider.KEY_PENDING_MENU, "");
        if (menu != null && !menu.isEmpty()) {
            prefs.edit().remove(FinansialQuuWidgetProvider.KEY_PENDING_MENU).apply();
        }

        JSObject res = new JSObject();
        res.put("menu", menu != null ? menu : "");
        call.resolve(res);
    }
}
\`;
fs.writeFileSync(widgetPluginPath, widgetPluginJava, 'utf8');

const notifListenerPath = path.join(mainJavaDir, 'FinansialQuuNotificationListener.java');
const notifListenerJava = \`package com.zulhanpedia.finansialquu;

import android.app.Notification;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.text.SimpleDateFormat;
import java.util.Collections;
import java.util.Date;
import java.util.HashSet;
import java.util.Iterator;
import java.util.Locale;
import java.util.Set;
import java.util.TimeZone;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONObject;

public class FinansialQuuNotificationListener extends NotificationListenerService {
    public static final String PREFS_NAME = "fq_notif_store";
    public static final String KEY_ENABLED = "enabled";
    public static final String KEY_ALLOWED_APPS = "allowed_apps_json";
    public static final String KEY_PENDING_NOTIFS = "pending_notifs_json";
    public static final String KEY_AUTO_RECORDED = "auto_recorded_json";
    public static final String KEY_BG_LOGS = "bg_logs_json";
    public static final String KEY_RECENT_HASHES = "recent_hashes_json";
    public static final String KEY_BLOCKED_COUNT = "blocked_count";
    public static final String KEY_SERVICE_CONNECTED = "service_connected";
    public static final String KEY_TOTAL_SEEN = "total_seen";
    public static final String KEY_TOTAL_QUEUED = "total_queued";
    public static final String KEY_LAST_SEEN_AT = "last_seen_at";
    public static final String KEY_LAST_SEEN_APP = "last_seen_app";
    public static final String KEY_LAST_SEEN_STATUS = "last_seen_status";
    public static final String KEY_WEB_APP_URL = "ai_web_app_url";
    public static final String KEY_SECRET_PIN = "ai_secret_pin";
    public static final String KEY_CATEGORIES_JSON = "ai_categories_json";
    public static final String KEY_AUTO_MERGE = "auto_merge_transfers";

    private static final Object STORE_LOCK = new Object();
    private static final Set<String> IN_FLIGHT_IDS = Collections.synchronizedSet(new HashSet<>());
    private static final ExecutorService AI_EXECUTOR = Executors.newSingleThreadExecutor();
    private static final Handler REBIND_HANDLER = new Handler(Looper.getMainLooper());
    private static volatile FinansialQuuNotificationListener activeInstance = null;
    private static volatile boolean listenerBound = false;
    private static volatile long lastRebindAtMs = 0L;

    private static final Pattern OTP_RE = Pattern.compile(
        "(?i)\\\\\\\\b(?:otp|kode\\\\\\\\s+verifikasi|verification\\\\\\\\s+code|kode\\\\\\\\s+rahasia|kode\\\\\\\\s+keamanan|mpin|cvv|password|passcode|kata\\\\\\\\s+sandi|jangan\\\\\\\\s+berikan|jangan\\\\\\\\s+bagikan|do\\\\\\\\s+not\\\\\\\\s+share)\\\\\\\\b"
    );
    private static final Pattern HAS_DIGIT_RE = Pattern.compile("\\\\\\\\d");
    private static final Pattern MASK_ACCOUNT_RE = Pattern.compile("\\\\\\\\b\\\\\\\\d{4,}(\\\\\\\\d{4})\\\\\\\\b");

    public static FinansialQuuNotificationListener getActiveInstance() {
        return activeInstance;
    }

    public static boolean isConnected() {
        return activeInstance != null && listenerBound;
    }

    public static boolean hasNotificationAccess(Context ctx) {
        if (ctx == null) return false;
        try {
            String flat = Settings.Secure.getString(ctx.getContentResolver(), "enabled_notification_listeners");
            if (flat == null || flat.isEmpty()) return false;
            String pkg = ctx.getPackageName();
            return flat.contains(pkg + "/") || flat.contains(pkg);
        } catch (Exception ignored) {
            return false;
        }
    }

    public static void requestRebindIfAllowed(Context ctx, boolean force) {
        if (ctx == null) return;
        Context appCtx = ctx.getApplicationContext();
        if (!hasNotificationAccess(appCtx)) return;
        if (isConnected()) return;
        long now = System.currentTimeMillis();
        if (!force && (now - lastRebindAtMs) < 4000L) return;
        lastRebindAtMs = now;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            try {
                NotificationListenerService.requestRebind(
                    new ComponentName(appCtx, FinansialQuuNotificationListener.class)
                );
            } catch (Exception ignored) {}
        }
    }

    private static void scheduleDelayedRebind(Context ctx) {
        if (ctx == null) return;
        final Context appCtx = ctx.getApplicationContext();
        REBIND_HANDLER.removeCallbacksAndMessages(null);
        REBIND_HANDLER.postDelayed(() -> requestRebindIfAllowed(appCtx, true), 2000L);
        REBIND_HANDLER.postDelayed(() -> requestRebindIfAllowed(appCtx, true), 8000L);
        REBIND_HANDLER.postDelayed(() -> requestRebindIfAllowed(appCtx, true), 25000L);
    }

    public static Object getStoreLock() {
        return STORE_LOCK;
    }

    public static boolean isInFlight(String id) {
        return id != null && IN_FLIGHT_IDS.contains(id);
    }

    @Override
    public void onCreate() {
        super.onCreate();
        activeInstance = this;
    }

    @Override
    public void onDestroy() {
        if (activeInstance == this) {
            activeInstance = null;
            listenerBound = false;
        }
        try {
            getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putBoolean(KEY_SERVICE_CONNECTED, false)
                .apply();
        } catch (Exception ignored) {}
        if (hasNotificationAccess(this)) {
            requestRebindIfAllowed(this, false);
            scheduleDelayedRebind(this);
        }
        super.onDestroy();
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        super.onTaskRemoved(rootIntent);
        if (hasNotificationAccess(this) && !isConnected()) {
            requestRebindIfAllowed(this, true);
            scheduleDelayedRebind(this);
        }
    }

    @Override
    public void onListenerConnected() {
        super.onListenerConnected();
        activeInstance = this;
        listenerBound = true;
        REBIND_HANDLER.removeCallbacksAndMessages(null);
        try {
            getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putBoolean(KEY_SERVICE_CONNECTED, true)
                .apply();
        } catch (Exception ignored) {}
        scanAllActive();
    }

    @Override
    public void onListenerDisconnected() {
        super.onListenerDisconnected();
        if (activeInstance == this) {
            activeInstance = null;
            listenerBound = false;
        }
        try {
            getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putBoolean(KEY_SERVICE_CONNECTED, false)
                .apply();
        } catch (Exception ignored) {}
        if (hasNotificationAccess(this)) {
            requestRebindIfAllowed(this, true);
            scheduleDelayedRebind(this);
        }
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        activeInstance = this;
        listenerBound = true;
        processStatusBarNotification(sbn, false);
    }

    public int[] scanAllActive() {
        int scanned = 0;
        int queued = 0;
        try {
            StatusBarNotification[] actives = getActiveNotifications();
            if (actives != null) {
                for (StatusBarNotification sbn : actives) {
                    scanned++;
                    if (processStatusBarNotification(sbn, true)) {
                        queued++;
                    }
                }
            }
        } catch (Exception ignored) {
            // SecurityException or OEM limitation
        }
        return new int[] { scanned, queued };
    }

    private void recordDiagnostic(SharedPreferences prefs, String appLabel, String statusReason, boolean countSeen, boolean countQueued) {
        try {
            SimpleDateFormat isoFmt = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US);
            isoFmt.setTimeZone(TimeZone.getTimeZone("UTC"));
            synchronized (STORE_LOCK) {
                SharedPreferences.Editor ed = prefs.edit();
                if (countSeen) {
                    ed.putInt(KEY_TOTAL_SEEN, prefs.getInt(KEY_TOTAL_SEEN, 0) + 1);
                }
                if (countQueued) {
                    ed.putInt(KEY_TOTAL_QUEUED, prefs.getInt(KEY_TOTAL_QUEUED, 0) + 1);
                }
                ed.putString(KEY_LAST_SEEN_AT, isoFmt.format(new Date()));
                ed.putString(KEY_LAST_SEEN_APP, appLabel != null ? appLabel : "");
                ed.putString(KEY_LAST_SEEN_STATUS, statusReason != null ? statusReason : "");
                ed.commit();
            }
        } catch (Exception ignored) {}
    }

    private boolean isNetworkAvailable(Context ctx) {
        try {
            ConnectivityManager cm = (ConnectivityManager) ctx.getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) return false;
            Network active = cm.getActiveNetwork();
            if (active == null) return false;
            NetworkCapabilities caps = cm.getNetworkCapabilities(active);
            return caps != null && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
        } catch (Exception ex) {
            return true;
        }
    }

    private static String formatRupiah(long amount) {
        long abs = Math.abs(amount);
        DecimalFormatSymbols sym = new DecimalFormatSymbols(Locale.US);
        sym.setGroupingSeparator('.');
        DecimalFormat df = new DecimalFormat("#,###", sym);
        return (amount < 0 ? "-Rp " : "Rp ") + df.format(abs);
    }

    private String postAppsScriptWithRedirects(String urlStr, String jsonBody) throws Exception {
        String currentUrl = urlStr;
        boolean sendPost = true;
        for (int hop = 0; hop < 5; hop++) {
            HttpURLConnection conn = (HttpURLConnection) new URL(currentUrl).openConnection();
            conn.setConnectTimeout(12000);
            conn.setReadTimeout(20000);
            conn.setInstanceFollowRedirects(false);
            conn.setUseCaches(false);
            if (sendPost) {
                conn.setRequestMethod("POST");
                conn.setDoOutput(true);
                conn.setRequestProperty("Content-Type", "text/plain;charset=utf-8");
                byte[] bytes = jsonBody.getBytes(StandardCharsets.UTF_8);
                try (OutputStream os = conn.getOutputStream()) {
                    os.write(bytes);
                    os.flush();
                }
            } else {
                conn.setRequestMethod("GET");
            }

            int code = conn.getResponseCode();
            if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                String loc = conn.getHeaderField("Location");
                conn.disconnect();
                if (loc == null || loc.isEmpty()) {
                    throw new Exception("Redirect kosong dari Apps Script.");
                }
                currentUrl = loc;
                sendPost = false;
                continue;
            }

            InputStream is = (code >= 200 && code < 300) ? conn.getInputStream() : conn.getErrorStream();
            if (is == null) {
                conn.disconnect();
                throw new Exception("Respons kosong (HTTP " + code + ").");
            }
            StringBuilder sb = new StringBuilder();
            try (BufferedReader br = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
                String line;
                while ((line = br.readLine()) != null) {
                    sb.append(line);
                }
            } finally {
                conn.disconnect();
            }
            if (code < 200 || code >= 300) {
                throw new Exception("HTTP " + code);
            }
            return sb.toString();
        }
        throw new Exception("Terlalu banyak redirect dari Apps Script.");
    }

    private void removePendingById(SharedPreferences prefs, String targetId) {
        synchronized (STORE_LOCK) {
            try {
                JSONArray arr = new JSONArray(prefs.getString(KEY_PENDING_NOTIFS, "[]"));
                JSONArray nextArr = new JSONArray();
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject obj = arr.optJSONObject(i);
                    if (obj != null && targetId.equals(obj.optString("id", ""))) continue;
                    if (obj != null) nextArr.put(obj);
                }
                prefs.edit().putString(KEY_PENDING_NOTIFS, nextArr.toString()).commit();
            } catch (Exception ignored) {}
        }
    }

    private void appendBgLog(SharedPreferences prefs, String appName, String walletName, String status, String summary, String reason) {
        synchronized (STORE_LOCK) {
            try {
                JSONArray arr = new JSONArray(prefs.getString(KEY_BG_LOGS, "[]"));
                JSONArray next = new JSONArray();
                JSONObject row = new JSONObject();
                row.put("appName", appName);
                row.put("walletName", walletName);
                row.put("status", status);
                row.put("summary", summary.length() > 60 ? summary.substring(0, 60) : summary);
                row.put("reason", reason);
                next.put(row);
                for (int i = 0; i < arr.length() && next.length() < 25; i++) {
                    next.put(arr.get(i));
                }
                prefs.edit().putString(KEY_BG_LOGS, next.toString()).commit();
            } catch (Exception ignored) {}
        }
    }

    private void appendAutoRecordedAndUpdateWidget(Context ctx, SharedPreferences prefs, JSONObject item, JSONObject aiResult) {
        long amount = aiResult.optLong("amount", 0L);
        String classification = aiResult.optString("classification", "expense");
        String title = aiResult.optString("title", "Transaksi");
        String appName = item.optString("appName", "Bank");
        String walletName = item.optString("walletName", appName);
        if (walletName.isEmpty()) walletName = appName;

        synchronized (STORE_LOCK) {
            try {
                // 1. Remove from raw pending queue
                JSONArray pendingArr = new JSONArray(prefs.getString(KEY_PENDING_NOTIFS, "[]"));
                JSONArray nextPending = new JSONArray();
                String targetId = item.optString("id", "");
                for (int i = 0; i < pendingArr.length(); i++) {
                    JSONObject obj = pendingArr.optJSONObject(i);
                    if (obj != null && targetId.equals(obj.optString("id", ""))) continue;
                    if (obj != null) nextPending.put(obj);
                }

                // 2. Append pre-analyzed record for JS absorption (no duplicate AI call!)
                JSONObject recorded = new JSONObject(item.toString());
                recorded.put("ai", aiResult);
                JSONArray autoArr = new JSONArray(prefs.getString(KEY_AUTO_RECORDED, "[]"));
                JSONArray nextAuto = new JSONArray();
                int start = Math.max(0, autoArr.length() - 99);
                for (int i = start; i < autoArr.length(); i++) {
                    nextAuto.put(autoArr.get(i));
                }
                nextAuto.put(recorded);

                prefs.edit()
                    .putString(KEY_PENDING_NOTIFS, nextPending.toString())
                    .putString(KEY_AUTO_RECORDED, nextAuto.toString())
                    .commit();

                // 3. Immediately update Android Home Screen Widget snapshot & refresh UI!
                SharedPreferences wPrefs = ctx.getSharedPreferences(FinansialQuuWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
                String rawSnap = wPrefs.getString(FinansialQuuWidgetProvider.KEY_SNAPSHOT, "{}");
                JSONObject snap = (rawSnap != null && !rawSnap.isEmpty()) ? new JSONObject(rawSnap) : new JSONObject();

                long delta = 0L;
                String amountText;
                if ("income".equals(classification)) {
                    delta = amount;
                    amountText = "+" + formatRupiah(amount);
                } else if ("expense".equals(classification)) {
                    delta = -amount;
                    amountText = "-" + formatRupiah(amount);
                } else {
                    amountText = formatRupiah(amount);
                }

                if (snap.has("totalBalanceAmount")) {
                    long nextBalance = snap.optLong("totalBalanceAmount", 0L) + delta;
                    snap.put("totalBalanceAmount", nextBalance);
                    snap.put("totalBalanceText", formatRupiah(nextBalance));
                }

                SimpleDateFormat timeFmt = new SimpleDateFormat("HH:mm", Locale.US);
                String hhmm = timeFmt.format(new Date());
                JSONObject row = new JSONObject();
                row.put("title", title.isEmpty() ? ("Transaksi " + appName) : title);
                row.put("subtitle", walletName + " · " + hhmm);
                row.put("amountText", amountText);
                row.put("kind", classification);

                JSONArray oldRecent = snap.optJSONArray("recent");
                JSONArray newRecent = new JSONArray();
                newRecent.put(row);
                if (oldRecent != null) {
                    for (int i = 0; i < oldRecent.length() && newRecent.length() < 3; i++) {
                        newRecent.put(oldRecent.get(i));
                    }
                }
                snap.put("recent", newRecent);
                wPrefs.edit().putString(FinansialQuuWidgetProvider.KEY_SNAPSHOT, snap.toString()).commit();
                FinansialQuuWidgetProvider.updateAllWidgets(ctx);
            } catch (Exception ignored) {}
        }

        String badge = "income".equals(classification)
            ? ("+" + formatRupiah(amount))
            : "expense".equals(classification)
                ? ("-" + formatRupiah(amount))
                : formatRupiah(amount);
        recordDiagnostic(prefs, appName, "Tercatat di Widget (" + badge + ")", false, false);
    }

    private void processItemWithAiInBackground(final Context ctx, final JSONObject item) {
        AI_EXECUTOR.execute(new Runnable() {
            @Override
            public void run() {
                SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                String appName = item.optString("appName", "Bank");
                String walletName = item.optString("walletName", "");
                String title = item.optString("title", "");
                String text = item.optString("text", "");
                String itemId = item.optString("id", "");

                if (!prefs.getBoolean(KEY_ENABLED, false)) return;

                String webAppUrl = prefs.getString(KEY_WEB_APP_URL, "");
                String secretPin = prefs.getString(KEY_SECRET_PIN, "");
                if (webAppUrl == null || !webAppUrl.startsWith("https://script.google.com/")) {
                    recordDiagnostic(prefs, appName, "Masuk antrean (buka app untuk analisis AI)", false, false);
                    return;
                }

                if (!isNetworkAvailable(ctx)) {
                    recordDiagnostic(prefs, appName, "Offline — masuk antrean offline", false, false);
                    return;
                }

                if (!itemId.isEmpty() && !IN_FLIGHT_IDS.add(itemId)) {
                    return;
                }

                JSONArray categoriesArr;
                try {
                    categoriesArr = new JSONArray(prefs.getString(KEY_CATEGORIES_JSON, "[]"));
                } catch (Exception ex) {
                    categoriesArr = new JSONArray();
                }

                try {
                    // 1. Try dedicated gemini_parse_notification endpoint first
                    JSONObject req1 = new JSONObject();
                    req1.put("action", "gemini_parse_notification");
                    req1.put("pin", secretPin != null ? secretPin : "");
                    req1.put("appName", appName);
                    req1.put("title", title);
                    req1.put("text", text);
                    req1.put("walletName", walletName);
                    req1.put("categories", categoriesArr);
                    JSONArray models = new JSONArray();
                    models.put("gemini-3.5-flash-lite");
                    models.put("gemini-4-hydrogen");
                    models.put("gemini-2.5-flash-lite");
                    req1.put("models", models);

                    String respStr = postAppsScriptWithRedirects(webAppUrl, req1.toString());
                    JSONObject resp = new JSONObject(respStr);
                    String errMsg = resp.optString("error", "");

                    boolean usedLegacy = false;
                    if (!resp.optBoolean("ok", false) && errMsg.toLowerCase(Locale.US).contains("aksi post tidak dikenal")) {
                        // 2. Seamless fallback to live gemini_parse action
                        usedLegacy = true;
                        StringBuilder prompt = new StringBuilder();
                        prompt.append("KLASIFIKASI NOTIFIKASI BANK (HANYA transaksi yang SUDAH BERHASIL/MASUK/KELUAR. ");
                        prompt.append("Jika promo, diskon, voucher, iklan, cashback hingga, ajakan transaksi, info saldo tanpa mutasi, OTP/PIN/keamanan, atau gagal/batal, WAJIB set amount=0 dan title=IGNORE). ");
                        prompt.append("Aplikasi: ").append(appName).append(". ");
                        if (!walletName.isEmpty()) prompt.append("Dompet: ").append(walletName).append(". ");
                        if (!title.isEmpty()) prompt.append("Judul: ").append(title).append(". ");
                        if (!text.isEmpty()) prompt.append("Isi: ").append(text);

                        JSONObject req2 = new JSONObject();
                        req2.put("action", "gemini_parse");
                        req2.put("pin", secretPin != null ? secretPin : "");
                        req2.put("text", prompt.toString());
                        req2.put("categories", categoriesArr);
                        req2.put("models", models);

                        respStr = postAppsScriptWithRedirects(webAppUrl, req2.toString());
                        resp = new JSONObject(respStr);
                    }

                    if (!resp.optBoolean("ok", false) || !resp.has("data")) {
                        recordDiagnostic(prefs, appName, "Menunggu antrean offline (AI sibuk/gagal)", false, false);
                        return;
                    }

                    JSONObject data = resp.optJSONObject("data");
                    if (data == null) {
                        recordDiagnostic(prefs, appName, "Menunggu antrean offline (format AI kosong)", false, false);
                        return;
                    }

                    JSONObject aiResult = new JSONObject();
                    if (!usedLegacy) {
                        String clsRaw = data.optString("classification", "ignore").toLowerCase(Locale.US);
                        long amt = Math.round(data.optDouble("amount", 0.0));
                        boolean isTx = data.optBoolean("isTransaction", false)
                            && ("income".equals(clsRaw) || "expense".equals(clsRaw) || "transfer".equals(clsRaw))
                            && amt > 0;
                        if (!isTx) {
                            removePendingById(prefs, itemId);
                            appendBgLog(
                                prefs,
                                appName,
                                walletName,
                                "ignored",
                                title.isEmpty() ? text : title,
                                data.optString("reason", "Diabaikan Gemini AI (promo/non-transaksi).")
                            );
                            recordDiagnostic(prefs, appName, "Diabaikan Gemini AI (promo/non-transaksi)", false, false);
                            return;
                        }
                        aiResult.put("isTransaction", true);
                        aiResult.put("classification", clsRaw);
                        aiResult.put("confidence", data.optString("confidence", "medium"));
                        aiResult.put("amount", amt);
                        aiResult.put("title", data.optString("title", title.isEmpty() ? ("Transaksi " + appName) : title));
                        aiResult.put("counterparty", data.optString("counterparty", ""));
                        aiResult.put("categoryId", data.optString("categoryId", ""));
                        aiResult.put("reason", data.optString("reason", "Dicatat otomatis di latar belakang."));
                    } else {
                        String rawTitle = data.optString("title", "").trim();
                        String rawTitleLower = rawTitle.toLowerCase(Locale.US);
                        String rawType = data.optString("type", "expense").toLowerCase(Locale.US);
                        long amt = Math.round(data.optDouble("amount", 0.0));
                        boolean isIgnored = amt <= 0
                            || rawTitle.isEmpty()
                            || rawTitleLower.startsWith("ignore")
                            || rawTitleLower.contains("diabaikan")
                            || rawTitleLower.contains("bukan transaksi")
                            || rawTitleLower.contains("promo saja")
                            || rawTitleLower.contains("iklan");
                        if (isIgnored) {
                            removePendingById(prefs, itemId);
                            appendBgLog(
                                prefs,
                                appName,
                                walletName,
                                "ignored",
                                title.isEmpty() ? text : title,
                                "Diabaikan Gemini AI (bukan transaksi berhasil)."
                            );
                            recordDiagnostic(prefs, appName, "Diabaikan Gemini AI (promo/non-transaksi)", false, false);
                            return;
                        }
                        String cls = ("income".equals(rawType) || "transfer".equals(rawType)) ? rawType : "expense";
                        String catId = data.optString("matchedCategoryId", "").trim();
                        String catName = data.optString("suggestedCategoryName", "").trim().toLowerCase(Locale.US);
                        if (catId.isEmpty() && !catName.isEmpty() && !"transfer".equals(cls)) {
                            for (int i = 0; i < categoriesArr.length(); i++) {
                                JSONObject c = categoriesArr.optJSONObject(i);
                                if (c == null || !cls.equals(c.optString("type", ""))) continue;
                                String cn = c.optString("name", "").toLowerCase(Locale.US);
                                if (!cn.isEmpty() && (cn.equals(catName) || cn.contains(catName) || catName.contains(cn))) {
                                    catId = c.optString("id", "");
                                    break;
                                }
                            }
                        }
                        aiResult.put("isTransaction", true);
                        aiResult.put("classification", cls);
                        aiResult.put("confidence", "medium");
                        aiResult.put("amount", amt);
                        aiResult.put("title", rawTitle);
                        aiResult.put("counterparty", "");
                        aiResult.put("categoryId", catId);
                        aiResult.put(
                            "reason",
                            "income".equals(cls)
                                ? "Terdeteksi pemasukan berhasil oleh Gemini AI."
                                : "transfer".equals(cls)
                                    ? "Terdeteksi transfer saldo oleh Gemini AI."
                                    : "Terdeteksi pengeluaran berhasil oleh Gemini AI."
                        );
                    }

                    appendAutoRecordedAndUpdateWidget(ctx, prefs, item, aiResult);
                } catch (Exception ex) {
                    recordDiagnostic(prefs, appName, "Offline/timeout — masuk antrean offline", false, false);
                } finally {
                    if (!itemId.isEmpty()) {
                        IN_FLIGHT_IDS.remove(itemId);
                    }
                }
            }
        });
    }

    private boolean processStatusBarNotification(StatusBarNotification sbn, boolean fromActiveScan) {
        if (sbn == null || sbn.getNotification() == null) return false;
        String pkg = sbn.getPackageName();
        if (pkg == null || pkg.isEmpty() || pkg.equals(getPackageName())) return false;

        Notification n = sbn.getNotification();
        if ((n.flags & Notification.FLAG_ONGOING_EVENT) != 0) return false;

        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        if (!prefs.getBoolean(KEY_ENABLED, false)) return false;

        JSONObject allowedObj;
        try {
            allowedObj = new JSONObject(prefs.getString(KEY_ALLOWED_APPS, "{}"));
        } catch (Exception ex) {
            return false;
        }
        if (!allowedObj.has(pkg)) return false;

        JSONObject appCfg = allowedObj.optJSONObject(pkg);
        String appName = appCfg != null ? appCfg.optString("appName", pkg) : pkg;
        String walletId = appCfg != null ? appCfg.optString("walletId", "") : "";
        String walletName = appCfg != null ? appCfg.optString("walletName", "") : "";

        Bundle extras = n.extras;
        if (extras == null) {
            recordDiagnostic(prefs, appName, "Isi notifikasi kosong", true, false);
            return false;
        }

        CharSequence titleCs = extras.getCharSequence(Notification.EXTRA_TITLE);
        CharSequence titleBigCs = extras.getCharSequence(Notification.EXTRA_TITLE_BIG);
        CharSequence textCs = extras.getCharSequence(Notification.EXTRA_TEXT);
        CharSequence bigCs = extras.getCharSequence(Notification.EXTRA_BIG_TEXT);
        CharSequence subCs = extras.getCharSequence(Notification.EXTRA_SUB_TEXT);
        CharSequence[] linesCs = extras.getCharSequenceArray(Notification.EXTRA_TEXT_LINES);

        String title = titleCs != null ? titleCs.toString().trim() : "";
        String titleBig = titleBigCs != null ? titleBigCs.toString().trim() : "";
        if (titleBig.length() > title.length()) title = titleBig;

        String shortText = textCs != null ? textCs.toString().trim() : "";
        String bigText = bigCs != null ? bigCs.toString().trim() : "";
        String text = bigText.length() > shortText.length() ? bigText : shortText;

        if (linesCs != null && linesCs.length > 0) {
            StringBuilder sb = new StringBuilder();
            for (CharSequence ln : linesCs) {
                if (ln != null) {
                    String s = ln.toString().trim();
                    if (!s.isEmpty()) {
                        if (sb.length() > 0) sb.append(" | ");
                        sb.append(s);
                    }
                }
            }
            if (sb.length() > text.length()) {
                text = sb.toString();
            }
        }

        if (text.isEmpty() && subCs != null) {
            text = subCs.toString().trim();
        }

        String combined = (title + " " + text).trim();
        if (combined.isEmpty()) return false;

        // Skip empty/generic group summaries that hold no digits
        if ((n.flags & Notification.FLAG_GROUP_SUMMARY) != 0 && !HAS_DIGIT_RE.matcher(combined).find()) {
            return false;
        }

        // Local security filter: drop OTP/PIN/CVV/password immediately (never stored!)
        if (OTP_RE.matcher(combined).find()) {
            synchronized (STORE_LOCK) {
                int blocked = prefs.getInt(KEY_BLOCKED_COUNT, 0) + 1;
                prefs.edit().putInt(KEY_BLOCKED_COUNT, blocked).commit();
            }
            recordDiagnostic(prefs, appName, "Diblokir lokal (OTP/PIN/keamanan)", true, false);
            return false;
        }

        // Require at least one digit (skip pure text promos/greetings)
        if (!HAS_DIGIT_RE.matcher(combined).find()) {
            recordDiagnostic(prefs, appName, "Diabaikan (tanpa angka/nominal)", true, false);
            return false;
        }

        // Deduplicate identical notifications within 10 minutes
        long nowMs = System.currentTimeMillis();
        long postTime = sbn.getPostTime() > 0 ? sbn.getPostTime() : nowMs;
        String sig = String.valueOf((pkg + "|" + postTime + "|" + title + "|" + text).hashCode());
        JSONObject queuedItem = null;
        synchronized (STORE_LOCK) {
            try {
                JSONObject hashes = new JSONObject(prefs.getString(KEY_RECENT_HASHES, "{}"));
                JSONObject cleanedHashes = new JSONObject();
                Iterator<String> keys = hashes.keys();
                while (keys.hasNext()) {
                    String k = keys.next();
                    long ts = hashes.optLong(k, 0L);
                    if (nowMs - ts < 600000L) {
                        cleanedHashes.put(k, ts);
                    }
                }
                if (cleanedHashes.has(sig)) return false;
                cleanedHashes.put(sig, nowMs);

                String maskedTitle = MASK_ACCOUNT_RE.matcher(title).replaceAll("****$1");
                String maskedText = MASK_ACCOUNT_RE.matcher(text).replaceAll("****$1");

                SimpleDateFormat isoFmt = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US);
                isoFmt.setTimeZone(TimeZone.getTimeZone("UTC"));

                JSONObject item = new JSONObject();
                item.put("id", "ntf_" + UUID.randomUUID().toString().substring(0, 8));
                item.put("packageName", pkg);
                item.put("appName", appName);
                item.put("walletId", walletId);
                item.put("walletName", walletName);
                item.put("title", maskedTitle.length() > 200 ? maskedTitle.substring(0, 200) : maskedTitle);
                item.put("text", maskedText.length() > 600 ? maskedText.substring(0, 600) : maskedText);
                item.put("postedAt", isoFmt.format(new Date(postTime)));

                JSONArray arr = new JSONArray(prefs.getString(KEY_PENDING_NOTIFS, "[]"));
                JSONArray nextArr = new JSONArray();
                int start = Math.max(0, arr.length() - 99);
                for (int i = start; i < arr.length(); i++) {
                    nextArr.put(arr.get(i));
                }
                nextArr.put(item);

                prefs.edit()
                    .putString(KEY_PENDING_NOTIFS, nextArr.toString())
                    .putString(KEY_RECENT_HASHES, cleanedHashes.toString())
                    .commit();
                queuedItem = item;
            } catch (Exception ignored) {
                return false;
            }
        }

        recordDiagnostic(
            prefs,
            appName,
            fromActiveScan ? "Terbaca dari status bar → memproses AI" : "Notifikasi baru → memproses AI",
            true,
            true
        );
        if (queuedItem != null) {
            processItemWithAiInBackground(getApplicationContext(), queuedItem);
        }
        return true;
    }
}
\`;
fs.writeFileSync(notifListenerPath, notifListenerJava, 'utf8');

const notifBootReceiverPath = path.join(mainJavaDir, 'FinansialQuuNotifBootReceiver.java');
const notifBootReceiverJava = \`package com.zulhanpedia.finansialquu;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class FinansialQuuNotifBootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;
        String action = intent.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(action)
                || Intent.ACTION_LOCKED_BOOT_COMPLETED.equals(action)
                || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            FinansialQuuNotificationListener.requestRebindIfAllowed(context, true);
        }
    }
}
\`;
fs.writeFileSync(notifBootReceiverPath, notifBootReceiverJava, 'utf8');

const notifPluginPath = path.join(mainJavaDir, 'FinansialQuuNotificationPlugin.java');
const notifPluginJava = \`package com.zulhanpedia.finansialquu;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.os.Build;
import android.provider.Settings;
import android.service.notification.NotificationListenerService;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(name = "FinansialQuuNotification")
public class FinansialQuuNotificationPlugin extends Plugin {
    private boolean hasNotificationAccess(Context ctx) {
        return FinansialQuuNotificationListener.hasNotificationAccess(ctx);
    }

    private void ensureRebind(Context ctx) {
        FinansialQuuNotificationListener.requestRebindIfAllowed(ctx, false);
    }

    @PluginMethod
    public void isEnabled(PluginCall call) {
        Context ctx = getContext();
        boolean allowed = hasNotificationAccess(ctx);
        if (allowed) {
            ensureRebind(ctx);
        }
        JSObject res = new JSObject();
        res.put("enabled", allowed);
        res.put("serviceConnected", FinansialQuuNotificationListener.isConnected());
        call.resolve(res);
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        try {
            Intent intent = new Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS");
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception ex) {
            call.reject("Tidak dapat membuka pengaturan akses notifikasi.");
        }
    }

    @PluginMethod
    public void getInstalledApps(PluginCall call) {
        try {
            Context ctx = getContext();
            PackageManager pm = ctx.getPackageManager();
            String selfPkg = ctx.getPackageName();
            Intent mainIntent = new Intent(Intent.ACTION_MAIN, null);
            mainIntent.addCategory(Intent.CATEGORY_LAUNCHER);
            List<ResolveInfo> list = pm.queryIntentActivities(mainIntent, 0);

            JSONArray arr = new JSONArray();
            JSONObject seen = new JSONObject();
            if (list != null) {
                for (ResolveInfo ri : list) {
                    if (ri.activityInfo == null || ri.activityInfo.packageName == null) continue;
                    String pkg = ri.activityInfo.packageName;
                    if (pkg.equals(selfPkg) || seen.has(pkg)) continue;
                    CharSequence labelCs = ri.loadLabel(pm);
                    String label = labelCs != null ? labelCs.toString().trim() : pkg;
                    if (label.isEmpty()) label = pkg;
                    seen.put(pkg, true);

                    JSONObject obj = new JSONObject();
                    obj.put("packageName", pkg);
                    obj.put("appName", label);
                    arr.put(obj);
                }
            }
            JSObject res = new JSObject();
            res.put("appsJson", arr.toString());
            call.resolve(res);
        } catch (Exception ex) {
            JSObject res = new JSObject();
            res.put("appsJson", "[]");
            call.resolve(res);
        }
    }

    @PluginMethod
    public void saveConfig(PluginCall call) {
        Context ctx = getContext();
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        String allowedAppsJson = call.getString("allowedAppsJson", "{}");
        SharedPreferences prefs = ctx.getSharedPreferences(
            FinansialQuuNotificationListener.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        synchronized (FinansialQuuNotificationListener.getStoreLock()) {
            SharedPreferences.Editor ed = prefs.edit()
                .putBoolean(FinansialQuuNotificationListener.KEY_ENABLED, enabled)
                .putString(FinansialQuuNotificationListener.KEY_ALLOWED_APPS, allowedAppsJson != null ? allowedAppsJson : "{}");
            if (call.hasOption("webAppUrl")) {
                String url = call.getString("webAppUrl", "");
                ed.putString(FinansialQuuNotificationListener.KEY_WEB_APP_URL, url != null ? url : "");
            }
            if (call.hasOption("secretPin")) {
                String pin = call.getString("secretPin", "");
                ed.putString(FinansialQuuNotificationListener.KEY_SECRET_PIN, pin != null ? pin : "");
            }
            if (call.hasOption("categoriesJson")) {
                String cats = call.getString("categoriesJson", "[]");
                ed.putString(FinansialQuuNotificationListener.KEY_CATEGORIES_JSON, cats != null ? cats : "[]");
            }
            if (call.hasOption("autoMergeTransfers")) {
                ed.putBoolean(FinansialQuuNotificationListener.KEY_AUTO_MERGE, Boolean.TRUE.equals(call.getBoolean("autoMergeTransfers", true)));
            }
            ed.commit();
        }

        ensureRebind(ctx);
        FinansialQuuNotificationListener inst = FinansialQuuNotificationListener.getActiveInstance();
        if (enabled && inst != null) {
            inst.scanAllActive();
        }

        JSObject res = new JSObject();
        res.put("ok", true);
        res.put("serviceConnected", FinansialQuuNotificationListener.isConnected());
        call.resolve(res);
    }

    @PluginMethod
    public void scanActiveNotifications(PluginCall call) {
        Context ctx = getContext();
        ensureRebind(ctx);
        FinansialQuuNotificationListener inst = FinansialQuuNotificationListener.getActiveInstance();
        int scanned = 0;
        int queued = 0;
        boolean connected = inst != null;
        if (inst != null) {
            int[] counts = inst.scanAllActive();
            scanned = counts[0];
            queued = counts[1];
        }
        JSObject res = new JSObject();
        res.put("ok", true);
        res.put("hasAccess", hasNotificationAccess(ctx));
        res.put("serviceConnected", connected);
        res.put("scannedCount", scanned);
        res.put("queuedCount", queued);
        call.resolve(res);
    }

    @PluginMethod
    public void reconnectListener(PluginCall call) {
        final Context ctx = getContext().getApplicationContext();
        final boolean allowed = hasNotificationAccess(ctx);
        if (!allowed) {
            JSObject res = new JSObject();
            res.put("ok", false);
            res.put("hasAccess", false);
            res.put("serviceConnected", false);
            call.resolve(res);
            return;
        }
        FinansialQuuNotificationListener.requestRebindIfAllowed(ctx, true);
        new Thread(() -> {
            try {
                for (int i = 0; i < 6; i++) {
                    if (FinansialQuuNotificationListener.isConnected()) break;
                    Thread.sleep(250L);
                }
            } catch (Exception ignored) {}
            boolean connected = FinansialQuuNotificationListener.isConnected();
            JSObject res = new JSObject();
            res.put("ok", connected);
            res.put("hasAccess", hasNotificationAccess(ctx));
            res.put("serviceConnected", connected);
            call.resolve(res);
        }).start();
    }

    @PluginMethod
    public void consumePendingNotifications(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(
            FinansialQuuNotificationListener.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        String json;
        String autoJson;
        String logsJson;
        int blockedCount;
        synchronized (FinansialQuuNotificationListener.getStoreLock()) {
            String rawPending = prefs.getString(FinansialQuuNotificationListener.KEY_PENDING_NOTIFS, "[]");
            JSONArray readyPending = new JSONArray();
            JSONArray keptInFlight = new JSONArray();
            try {
                JSONArray allPending = new JSONArray(rawPending != null ? rawPending : "[]");
                for (int i = 0; i < allPending.length(); i++) {
                    JSONObject obj = allPending.optJSONObject(i);
                    if (obj == null) continue;
                    String id = obj.optString("id", "");
                    if (FinansialQuuNotificationListener.isInFlight(id)) {
                        keptInFlight.put(obj);
                    } else {
                        readyPending.put(obj);
                    }
                }
            } catch (Exception ignored) {}
            json = readyPending.toString();
            autoJson = prefs.getString(FinansialQuuNotificationListener.KEY_AUTO_RECORDED, "[]");
            logsJson = prefs.getString(FinansialQuuNotificationListener.KEY_BG_LOGS, "[]");
            blockedCount = prefs.getInt(FinansialQuuNotificationListener.KEY_BLOCKED_COUNT, 0);
            prefs.edit()
                .putString(FinansialQuuNotificationListener.KEY_PENDING_NOTIFS, keptInFlight.toString())
                .putString(FinansialQuuNotificationListener.KEY_AUTO_RECORDED, "[]")
                .putString(FinansialQuuNotificationListener.KEY_BG_LOGS, "[]")
                .putInt(FinansialQuuNotificationListener.KEY_BLOCKED_COUNT, 0)
                .commit();
        }

        JSObject res = new JSObject();
        res.put("notificationsJson", json != null ? json : "[]");
        res.put("autoRecordedJson", autoJson != null ? autoJson : "[]");
        res.put("bgLogsJson", logsJson != null ? logsJson : "[]");
        res.put("blockedCount", blockedCount);
        call.resolve(res);
    }

    @PluginMethod
    public void getStats(PluginCall call) {
        Context ctx = getContext();
        ensureRebind(ctx);
        SharedPreferences prefs = ctx.getSharedPreferences(
            FinansialQuuNotificationListener.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        int queueCount = 0;
        try {
            JSONArray arr = new JSONArray(prefs.getString(FinansialQuuNotificationListener.KEY_PENDING_NOTIFS, "[]"));
            queueCount = arr.length();
        } catch (Exception ignored) {}
        JSObject res = new JSObject();
        res.put("queueCount", queueCount);
        res.put("blockedCount", prefs.getInt(FinansialQuuNotificationListener.KEY_BLOCKED_COUNT, 0));
        res.put("serviceConnected", FinansialQuuNotificationListener.isConnected());
        res.put("totalSeen", prefs.getInt(FinansialQuuNotificationListener.KEY_TOTAL_SEEN, 0));
        res.put("totalQueued", prefs.getInt(FinansialQuuNotificationListener.KEY_TOTAL_QUEUED, 0));
        res.put("lastSeenAt", prefs.getString(FinansialQuuNotificationListener.KEY_LAST_SEEN_AT, ""));
        res.put("lastSeenApp", prefs.getString(FinansialQuuNotificationListener.KEY_LAST_SEEN_APP, ""));
        res.put("lastSeenStatus", prefs.getString(FinansialQuuNotificationListener.KEY_LAST_SEEN_STATUS, ""));
        call.resolve(res);
    }
}
\`;
fs.writeFileSync(notifPluginPath, notifPluginJava, 'utf8');

// 3b. Write FinansialQuuBiometricPlugin.java (BIOMETRIC_STRONG + DEVICE_CREDENTIAL, NO weak face unlock)
const biometricPluginJava = \`package com.zulhanpedia.finansialquu;

import android.app.KeyguardManager;
import android.content.Context;
import android.os.Build;
import androidx.annotation.NonNull;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.FragmentActivity;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.concurrent.Executor;

@CapacitorPlugin(name = "FinansialQuuBiometric")
public class FinansialQuuBiometricPlugin extends Plugin {

    @PluginMethod
    public void isAvailable(PluginCall call) {
        Context ctx = getContext();
        BiometricManager bm = BiometricManager.from(ctx);

        int strongAuth = bm.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG);
        boolean hasStrongBiometric = (strongAuth == BiometricManager.BIOMETRIC_SUCCESS);

        boolean hasDeviceCredential = false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            int credAuth = bm.canAuthenticate(BiometricManager.Authenticators.DEVICE_CREDENTIAL);
            hasDeviceCredential = (credAuth == BiometricManager.BIOMETRIC_SUCCESS);
        } else {
            KeyguardManager km = (KeyguardManager) ctx.getSystemService(Context.KEYGUARD_SERVICE);
            hasDeviceCredential = (km != null && km.isDeviceSecure());
        }

        boolean available = hasStrongBiometric || hasDeviceCredential;
        String statusText;
        if (hasStrongBiometric && hasDeviceCredential) {
            statusText = "Sidik jari dan pola/PIN layar HP siap digunakan.";
        } else if (hasStrongBiometric) {
            statusText = "Sidik jari siap digunakan.";
        } else if (hasDeviceCredential) {
            statusText = "Pola/PIN/sandi layar HP siap digunakan.";
        } else {
            statusText = "Aktifkan sidik jari atau kunci layar HP di Pengaturan Android terlebih dahulu.";
        }

        JSObject res = new JSObject();
        res.put("available", available);
        res.put("hasStrongBiometric", hasStrongBiometric);
        res.put("hasDeviceCredential", hasDeviceCredential);
        res.put("statusText", statusText);
        call.resolve(res);
    }

    @PluginMethod
    public void authenticate(PluginCall call) {
        FragmentActivity activity = getActivity();
        if (activity == null || activity.isFinishing()) {
            JSObject res = new JSObject();
            res.put("ok", false);
            res.put("cancelled", false);
            res.put("error", "Layar aplikasi belum siap.");
            call.resolve(res);
            return;
        }

        String title = call.getString("title", "Buka FinansialQuu");
        String subtitle = call.getString("subtitle", "Gunakan sidik jari atau pola/PIN layar HP Anda");

        final boolean[] resolved = new boolean[]{false};

        activity.runOnUiThread(() -> {
            try {
                Executor executor = ContextCompat.getMainExecutor(activity);
                BiometricPrompt prompt = new BiometricPrompt(
                    activity,
                    executor,
                    new BiometricPrompt.AuthenticationCallback() {
                        @Override
                        public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
                            super.onAuthenticationSucceeded(result);
                            if (resolved[0]) return;
                            resolved[0] = true;
                            JSObject res = new JSObject();
                            res.put("ok", true);
                            res.put("cancelled", false);
                            res.put("error", "");
                            call.resolve(res);
                        }

                        @Override
                        public void onAuthenticationError(int errorCode, @NonNull CharSequence errString) {
                            super.onAuthenticationError(errorCode, errString);
                            if (resolved[0]) return;
                            resolved[0] = true;
                            boolean isCancel =
                                errorCode == BiometricPrompt.ERROR_USER_CANCELED
                                || errorCode == BiometricPrompt.ERROR_NEGATIVE_BUTTON
                                || errorCode == BiometricPrompt.ERROR_CANCELED;
                            JSObject res = new JSObject();
                            res.put("ok", false);
                            res.put("cancelled", isCancel);
                            res.put("error", errString.toString());
                            call.resolve(res);
                        }

                        @Override
                        public void onAuthenticationFailed() {
                            super.onAuthenticationFailed();
                        }
                    }
                );

                BiometricPrompt.PromptInfo.Builder builder = new BiometricPrompt.PromptInfo.Builder()
                    .setTitle(title != null && !title.trim().isEmpty() ? title : "Buka FinansialQuu")
                    .setSubtitle(subtitle != null ? subtitle : "Gunakan sidik jari atau pola/PIN layar HP Anda");

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    builder.setAllowedAuthenticators(
                        BiometricManager.Authenticators.BIOMETRIC_STRONG
                            | BiometricManager.Authenticators.DEVICE_CREDENTIAL
                    );
                } else {
                    builder.setDeviceCredentialAllowed(true);
                }

                prompt.authenticate(builder.build());
            } catch (Exception ex) {
                if (resolved[0]) return;
                resolved[0] = true;
                JSObject res = new JSObject();
                res.put("ok", false);
                res.put("cancelled", false);
                res.put("error", ex.getMessage() != null ? ex.getMessage() : "Verifikasi perangkat gagal.");
                call.resolve(res);
            }
        });
    }
}
\`;
fs.writeFileSync(biometricPluginPath, biometricPluginJava, 'utf8');

// 4. Register ApkInstallerPlugin, ReceiptCameraPlugin, FinansialQuuWidgetPlugin, FinansialQuuNotificationPlugin, FinansialQuuBiometricPlugin & Android back-gesture history handling in MainActivity.java
const mainActivityJava = \`package com.zulhanpedia.finansialquu;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ApkInstallerPlugin.class);
        registerPlugin(ReceiptCameraPlugin.class);
        registerPlugin(FinansialQuuWidgetPlugin.class);
        registerPlugin(FinansialQuuNotificationPlugin.class);
        registerPlugin(FinansialQuuBiometricPlugin.class);
        storeWidgetMenuIntent(getIntent());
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

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        storeWidgetMenuIntent(intent);
    }

    @Override
    public void onResume() {
        super.onResume();
        FinansialQuuNotificationListener.requestRebindIfAllowed(this, false);
    }

    private void storeWidgetMenuIntent(Intent intent) {
        if (intent == null) return;
        String menu = intent.getStringExtra(FinansialQuuWidgetProvider.EXTRA_OPEN_MENU);
        if (menu != null && !menu.trim().isEmpty()) {
            SharedPreferences prefs = getSharedPreferences(FinansialQuuWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
            prefs.edit().putString(FinansialQuuWidgetProvider.KEY_PENDING_MENU, menu.trim()).apply();
            intent.removeExtra(FinansialQuuWidgetProvider.EXTRA_OPEN_MENU);
        }
    }
}
\`;
fs.mkdirSync(mainJavaDir, { recursive: true });
fs.writeFileSync(mainActivityPath, mainActivityJava, 'utf8');

// 5. Enforce Android 10+ (minSdkVersion 29), targetSdk 35, versionCode/versionName, and release signing
if (fs.existsSync(variablesGradlePath)) {
  let vars = fs.readFileSync(variablesGradlePath, 'utf8');
  vars = vars.replace(/minSdkVersion\\s*=\\s*\\d+/, 'minSdkVersion = 29');
  vars = vars.replace(/compileSdkVersion\\s*=\\s*\\d+/, 'compileSdkVersion = 35');
  vars = vars.replace(/targetSdkVersion\\s*=\\s*\\d+/, 'targetSdkVersion = 35');
  fs.writeFileSync(variablesGradlePath, vars, 'utf8');
}

const vCode = process.env.APP_VERSION_CODE;
const vName = process.env.APP_VERSION_NAME;
if (fs.existsSync(appGradlePath)) {
  let gradle = fs.readFileSync(appGradlePath, 'utf8');
  if (vCode) {
    gradle = gradle.replace(/versionCode\\s+\\d+/, \`versionCode \${vCode}\`);
  }
  if (vName) {
    gradle = gradle.replace(/versionName\\s+"[^"]+"/, \`versionName "\${vName}"\`);
  }
  gradle = gradle.replace(/minSdkVersion\\s+(?:rootProject\\.ext\\.minSdkVersion|\\d+)/, 'minSdkVersion 29');
  gradle = gradle.replace(/targetSdkVersion\\s+(?:rootProject\\.ext\\.targetSdkVersion|\\d+)/, 'targetSdkVersion 35');

  if (!gradle.includes('key.properties')) {
    const signingBlock = \`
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
\`;
    gradle = gradle.replace('android {', signingBlock);
    gradle = gradle.replace(
      /buildTypes\\s*\\{\\s*release\\s*\\{/,
      \`buildTypes {
        release {
            if (keystorePropertiesFile.exists()) {
                signingConfig signingConfigs.release
            }\`
    );
  }
  if (!gradle.includes('androidx.biometric:biometric')) {
    gradle = gradle.replace(
      /dependencies\\s*\\{/,
      \`dependencies {
    implementation 'androidx.biometric:biometric:1.1.0'\`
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
  ].join('\\n') + '\\n',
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
  ].join('\\n') + '\\n';
fs.writeFileSync(path.join(anyDpiDir, 'ic_launcher.xml'), adaptiveXml, 'utf8');
fs.writeFileSync(path.join(anyDpiDir, 'ic_launcher_round.xml'), adaptiveXml, 'utf8');

// 6b. Generate adaptive Light/Dark Android Home Screen Widget XML resources (follows system theme)
const valuesNightDir = path.join(resDir, 'values-night');
const drawableDir = path.join(resDir, 'drawable');
const layoutDir = path.join(resDir, 'layout');
const xmlDir = path.join(resDir, 'xml');
fs.mkdirSync(valuesNightDir, { recursive: true });
fs.mkdirSync(drawableDir, { recursive: true });
fs.mkdirSync(layoutDir, { recursive: true });
fs.mkdirSync(xmlDir, { recursive: true });

fs.writeFileSync(
  path.join(valuesDir, 'fq_widget_colors.xml'),
  [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<resources>',
    '    <color name="fq_widget_bg">#FFFFFF</color>',
    '    <color name="fq_widget_border">#E4E4E7</color>',
    '    <color name="fq_widget_input_bg">#F4F4F5</color>',
    '    <color name="fq_widget_input_border">#D4D4D8</color>',
    '    <color name="fq_widget_divider">#F4F4F5</color>',
    '    <color name="fq_widget_text_primary">#18181B</color>',
    '    <color name="fq_widget_text_secondary">#71717A</color>',
    '    <color name="fq_widget_accent">#2563EB</color>',
    '    <color name="fq_widget_accent_soft">#EFF6FF</color>',
    '    <color name="fq_widget_income">#16A34A</color>',
    '    <color name="fq_widget_amber">#D97706</color>',
    '    <color name="fq_widget_amber_soft">#FEF3C7</color>',
    '</resources>',
  ].join('\\n') + '\\n',
  'utf8'
);

fs.writeFileSync(
  path.join(valuesNightDir, 'fq_widget_colors.xml'),
  [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<resources>',
    '    <color name="fq_widget_bg">#18181B</color>',
    '    <color name="fq_widget_border">#27272A</color>',
    '    <color name="fq_widget_input_bg">#27272A</color>',
    '    <color name="fq_widget_input_border">#3F3F46</color>',
    '    <color name="fq_widget_divider">#27272A</color>',
    '    <color name="fq_widget_text_primary">#F4F4F5</color>',
    '    <color name="fq_widget_text_secondary">#A1A1AA</color>',
    '    <color name="fq_widget_accent">#3B82F6</color>',
    '    <color name="fq_widget_accent_soft">#172554</color>',
    '    <color name="fq_widget_income">#4ADE80</color>',
    '    <color name="fq_widget_amber">#FBBF24</color>',
    '    <color name="fq_widget_amber_soft">#451A03</color>',
    '</resources>',
  ].join('\\n') + '\\n',
  'utf8'
);

fs.writeFileSync(
  path.join(valuesDir, 'fq_widget_styles.xml'),
  [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<resources>',
    '    <style name="Theme.FqQuickOverlay" parent="android:Theme.Material.Light.NoActionBar">',
    '        <item name="android:windowIsTranslucent">true</item>',
    '        <item name="android:windowBackground">@android:color/transparent</item>',
    '        <item name="android:colorBackgroundCacheHint">@null</item>',
    '        <item name="android:backgroundDimEnabled">true</item>',
    '        <item name="android:backgroundDimAmount">0.45</item>',
    '        <item name="android:windowNoTitle">true</item>',
    '        <item name="android:windowAnimationStyle">@null</item>',
    '    </style>',
    '</resources>',
  ].join('\\n') + '\\n',
  'utf8'
);

fs.writeFileSync(
  path.join(valuesNightDir, 'fq_widget_styles.xml'),
  [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<resources>',
    '    <style name="Theme.FqQuickOverlay" parent="android:Theme.Material.NoActionBar">',
    '        <item name="android:windowIsTranslucent">true</item>',
    '        <item name="android:windowBackground">@android:color/transparent</item>',
    '        <item name="android:colorBackgroundCacheHint">@null</item>',
    '        <item name="android:backgroundDimEnabled">true</item>',
    '        <item name="android:backgroundDimAmount">0.55</item>',
    '        <item name="android:windowNoTitle">true</item>',
    '        <item name="android:windowAnimationStyle">@null</item>',
    '    </style>',
    '</resources>',
  ].join('\\n') + '\\n',
  'utf8'
);

fs.writeFileSync(
  path.join(drawableDir, 'fq_widget_bg.xml'),
  [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">',
    '    <solid android:color="@color/fq_widget_bg" />',
    '    <stroke android:width="1dp" android:color="@color/fq_widget_border" />',
    '    <corners android:radius="20dp" />',
    '</shape>',
  ].join('\\n') + '\\n',
  'utf8'
);

fs.writeFileSync(
  path.join(drawableDir, 'fq_widget_input_bg.xml'),
  [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">',
    '    <solid android:color="@color/fq_widget_input_bg" />',
    '    <stroke android:width="1dp" android:color="@color/fq_widget_input_border" />',
    '    <corners android:radius="14dp" />',
    '</shape>',
  ].join('\\n') + '\\n',
  'utf8'
);

fs.writeFileSync(
  path.join(drawableDir, 'fq_widget_icon_circle.xml'),
  [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="oval">',
    '    <solid android:color="@color/fq_widget_accent" />',
    '</shape>',
  ].join('\\n') + '\\n',
  'utf8'
);

fs.writeFileSync(
  path.join(drawableDir, 'fq_widget_badge_bg.xml'),
  [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">',
    '    <solid android:color="@color/fq_widget_amber_soft" />',
    '    <corners android:radius="8dp" />',
    '</shape>',
  ].join('\\n') + '\\n',
  'utf8'
);

fs.writeFileSync(
  path.join(drawableDir, 'fq_widget_save_btn.xml'),
  [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">',
    '    <solid android:color="@color/fq_widget_accent" />',
    '    <corners android:radius="12dp" />',
    '</shape>',
  ].join('\\n') + '\\n',
  'utf8'
);

fs.writeFileSync(
  path.join(drawableDir, 'fq_widget_chip_active.xml'),
  [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">',
    '    <solid android:color="@color/fq_widget_accent" />',
    '    <corners android:radius="10dp" />',
    '</shape>',
  ].join('\\n') + '\\n',
  'utf8'
);

fs.writeFileSync(
  path.join(drawableDir, 'fq_widget_ic_bolt.xml'),
  [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<vector xmlns:android="http://schemas.android.com/apk/res/android"',
    '    android:width="18dp" android:height="18dp"',
    '    android:viewportWidth="24" android:viewportHeight="24">',
    '    <path android:fillColor="#FFFFFF" android:pathData="M13,2L4,14h7l-1,8 9,-12h-7z"/>',
    '</vector>',
  ].join('\\n') + '\\n',
  'utf8'
);

fs.writeFileSync(
  path.join(drawableDir, 'fq_widget_ic_close.xml'),
  [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<vector xmlns:android="http://schemas.android.com/apk/res/android"',
    '    android:width="20dp" android:height="20dp"',
    '    android:viewportWidth="24" android:viewportHeight="24">',
    '    <path android:fillColor="@color/fq_widget_text_secondary" android:pathData="M18.3,5.71a1,1 0,0 0,-1.41 0L12,10.59 7.11,5.7A1,1 0,0 0,5.7 7.11L10.59,12 5.7,16.89a1,1 0,1 0,1.41 1.41L12,13.41l4.89,4.89a1,1 0,0 0,1.41 -1.41L13.41,12l4.89,-4.89a1,1 0,0 0,0 -1.4z"/>',
    '</vector>',
  ].join('\\n') + '\\n',
  'utf8'
);

fs.writeFileSync(
  path.join(layoutDir, 'fq_widget_layout.xml'),
  [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"',
    '    android:layout_width="match_parent"',
    '    android:layout_height="match_parent"',
    '    android:orientation="vertical"',
    '    android:padding="14dp"',
    '    android:background="@drawable/fq_widget_bg">',
    '',
    '    <LinearLayout',
    '        android:id="@+id/fq_widget_header"',
    '        android:layout_width="match_parent"',
    '        android:layout_height="wrap_content"',
    '        android:orientation="vertical">',
    '        <LinearLayout',
    '            android:layout_width="match_parent"',
    '            android:layout_height="wrap_content"',
    '            android:gravity="center_vertical"',
    '            android:orientation="horizontal">',
    '            <TextView',
    '                android:layout_width="0dp"',
    '                android:layout_height="wrap_content"',
    '                android:layout_weight="1"',
    '                android:text="FinansialQuu · Saldo Siap Pakai"',
    '                android:textSize="11sp"',
    '                android:textStyle="bold"',
    '                android:textColor="@color/fq_widget_text_secondary"',
    '                android:singleLine="true"',
    '                android:ellipsize="end" />',
    '            <TextView',
    '                android:id="@+id/fq_widget_pending_badge"',
    '                android:layout_width="wrap_content"',
    '                android:layout_height="wrap_content"',
    '                android:paddingLeft="7dp"',
    '                android:paddingRight="7dp"',
    '                android:paddingTop="2dp"',
    '                android:paddingBottom="2dp"',
    '                android:text="1 antrean"',
    '                android:textSize="10sp"',
    '                android:textStyle="bold"',
    '                android:textColor="@color/fq_widget_amber"',
    '                android:background="@drawable/fq_widget_badge_bg"',
    '                android:visibility="gone" />',
    '        </LinearLayout>',
    '        <TextView',
    '            android:id="@+id/fq_widget_balance"',
    '            android:layout_width="match_parent"',
    '            android:layout_height="wrap_content"',
    '            android:layout_marginTop="2dp"',
    '            android:text="Rp 0"',
    '            android:textSize="22sp"',
    '            android:textStyle="bold"',
    '            android:textColor="@color/fq_widget_text_primary"',
    '            android:singleLine="true"',
    '            android:ellipsize="end" />',
    '    </LinearLayout>',
    '',
    '    <LinearLayout',
    '        android:id="@+id/fq_widget_quick_bar"',
    '        android:layout_width="match_parent"',
    '        android:layout_height="40dp"',
    '        android:layout_marginTop="10dp"',
    '        android:paddingLeft="8dp"',
    '        android:paddingRight="12dp"',
    '        android:gravity="center_vertical"',
    '        android:orientation="horizontal"',
    '        android:background="@drawable/fq_widget_input_bg">',
    '        <ImageView',
    '            android:layout_width="26dp"',
    '            android:layout_height="26dp"',
    '            android:padding="5dp"',
    '            android:src="@drawable/fq_widget_ic_bolt"',
    '            android:background="@drawable/fq_widget_icon_circle"',
    '            android:contentDescription="Catat Cepat" />',
    '        <TextView',
    '            android:layout_width="0dp"',
    '            android:layout_height="wrap_content"',
    '            android:layout_weight="1"',
    '            android:layout_marginStart="9dp"',
    '            android:text="Catat: kopi 5rb / hutang 10k / nabung 50k"',
    '            android:textSize="12sp"',
    '            android:textColor="@color/fq_widget_text_secondary"',
    '            android:singleLine="true"',
    '            android:ellipsize="end" />',
    '    </LinearLayout>',
    '',
    '    <LinearLayout',
    '        android:id="@+id/fq_widget_history_box"',
    '        android:layout_width="match_parent"',
    '        android:layout_height="wrap_content"',
    '        android:layout_marginTop="10dp"',
    '        android:orientation="vertical">',
    '        <TextView',
    '            android:id="@+id/fq_widget_empty"',
    '            android:layout_width="match_parent"',
    '            android:layout_height="wrap_content"',
    '            android:paddingTop="6dp"',
    '            android:text="Belum ada riwayat transaksi terbaru."',
    '            android:textSize="11sp"',
    '            android:textColor="@color/fq_widget_text_secondary"',
    '            android:gravity="center" />',
    '',
    '        <LinearLayout android:id="@+id/fq_widget_row_1" android:layout_width="match_parent" android:layout_height="wrap_content" android:orientation="horizontal" android:gravity="center_vertical" android:paddingTop="4dp" android:paddingBottom="4dp" android:visibility="gone">',
    '            <LinearLayout android:layout_width="0dp" android:layout_height="wrap_content" android:layout_weight="1" android:orientation="vertical">',
    '                <TextView android:id="@+id/fq_widget_row_1_title" android:layout_width="match_parent" android:layout_height="wrap_content" android:textSize="12sp" android:textStyle="bold" android:textColor="@color/fq_widget_text_primary" android:singleLine="true" android:ellipsize="end" />',
    '                <TextView android:id="@+id/fq_widget_row_1_sub" android:layout_width="match_parent" android:layout_height="wrap_content" android:textSize="10sp" android:textColor="@color/fq_widget_text_secondary" android:singleLine="true" android:ellipsize="end" />',
    '            </LinearLayout>',
    '            <TextView android:id="@+id/fq_widget_row_1_amt" android:layout_width="wrap_content" android:layout_height="wrap_content" android:layout_marginStart="8dp" android:textSize="12sp" android:textStyle="bold" android:textColor="@color/fq_widget_text_primary" android:singleLine="true" />',
    '        </LinearLayout>',
    '',
    '        <LinearLayout android:id="@+id/fq_widget_row_2" android:layout_width="match_parent" android:layout_height="wrap_content" android:orientation="horizontal" android:gravity="center_vertical" android:paddingTop="4dp" android:paddingBottom="4dp" android:visibility="gone">',
    '            <LinearLayout android:layout_width="0dp" android:layout_height="wrap_content" android:layout_weight="1" android:orientation="vertical">',
    '                <TextView android:id="@+id/fq_widget_row_2_title" android:layout_width="match_parent" android:layout_height="wrap_content" android:textSize="12sp" android:textStyle="bold" android:textColor="@color/fq_widget_text_primary" android:singleLine="true" android:ellipsize="end" />',
    '                <TextView android:id="@+id/fq_widget_row_2_sub" android:layout_width="match_parent" android:layout_height="wrap_content" android:textSize="10sp" android:textColor="@color/fq_widget_text_secondary" android:singleLine="true" android:ellipsize="end" />',
    '            </LinearLayout>',
    '            <TextView android:id="@+id/fq_widget_row_2_amt" android:layout_width="wrap_content" android:layout_height="wrap_content" android:layout_marginStart="8dp" android:textSize="12sp" android:textStyle="bold" android:textColor="@color/fq_widget_text_primary" android:singleLine="true" />',
    '        </LinearLayout>',
    '',
    '        <LinearLayout android:id="@+id/fq_widget_row_3" android:layout_width="match_parent" android:layout_height="wrap_content" android:orientation="horizontal" android:gravity="center_vertical" android:paddingTop="4dp" android:paddingBottom="2dp" android:visibility="gone">',
    '            <LinearLayout android:layout_width="0dp" android:layout_height="wrap_content" android:layout_weight="1" android:orientation="vertical">',
    '                <TextView android:id="@+id/fq_widget_row_3_title" android:layout_width="match_parent" android:layout_height="wrap_content" android:textSize="12sp" android:textStyle="bold" android:textColor="@color/fq_widget_text_primary" android:singleLine="true" android:ellipsize="end" />',
    '                <TextView android:id="@+id/fq_widget_row_3_sub" android:layout_width="match_parent" android:layout_height="wrap_content" android:textSize="10sp" android:textColor="@color/fq_widget_text_secondary" android:singleLine="true" android:ellipsize="end" />',
    '            </LinearLayout>',
    '            <TextView android:id="@+id/fq_widget_row_3_amt" android:layout_width="wrap_content" android:layout_height="wrap_content" android:layout_marginStart="8dp" android:textSize="12sp" android:textStyle="bold" android:textColor="@color/fq_widget_text_primary" android:singleLine="true" />',
    '        </LinearLayout>',
    '    </LinearLayout>',
    '</LinearLayout>',
  ].join('\\n') + '\\n',
  'utf8'
);

fs.writeFileSync(
  path.join(layoutDir, 'fq_quick_overlay.xml'),
  [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android"',
    '    android:id="@+id/fq_overlay_backdrop"',
    '    android:layout_width="match_parent"',
    '    android:layout_height="match_parent"',
    '    android:padding="16dp">',
    '    <LinearLayout',
    '        android:id="@+id/fq_overlay_card"',
    '        android:layout_width="match_parent"',
    '        android:layout_height="wrap_content"',
    '        android:layout_gravity="bottom"',
    '        android:layout_marginBottom="12dp"',
    '        android:orientation="vertical"',
    '        android:padding="14dp"',
    '        android:elevation="12dp"',
    '        android:background="@drawable/fq_widget_bg">',
    '        <LinearLayout',
    '            android:layout_width="match_parent"',
    '            android:layout_height="wrap_content"',
    '            android:gravity="center_vertical"',
    '            android:orientation="horizontal">',
    '            <ImageView',
    '                android:layout_width="24dp"',
    '                android:layout_height="24dp"',
    '                android:padding="4dp"',
    '                android:src="@drawable/fq_widget_ic_bolt"',
    '                android:background="@drawable/fq_widget_icon_circle"',
    '                android:contentDescription="Catat Cepat" />',
    '            <TextView',
    '                android:layout_width="0dp"',
    '                android:layout_height="wrap_content"',
    '                android:layout_weight="1"',
    '                android:layout_marginStart="8dp"',
    '                android:text="Catat Cepat FinansialQuu"',
    '                android:textSize="14sp"',
    '                android:textStyle="bold"',
    '                android:textColor="@color/fq_widget_text_primary" />',
    '            <ImageButton',
    '                android:id="@+id/fq_overlay_close"',
    '                android:layout_width="32dp"',
    '                android:layout_height="32dp"',
    '                android:background="@android:color/transparent"',
    '                android:src="@drawable/fq_widget_ic_close"',
    '                android:contentDescription="Tutup" />',
    '        </LinearLayout>',
        '        <TextView',
        '            android:layout_width="match_parent"',
        '            android:layout_height="wrap_content"',
        '            android:layout_marginTop="4dp"',
        '            android:text="Pintas: hutang 50k ke udin (catat saja) / hutang saldo 40k seabank ke udin"',
        '            android:textSize="11sp"',
        '            android:textColor="@color/fq_widget_text_secondary" />',
        '        <LinearLayout',
        '            android:layout_width="match_parent"',
        '            android:layout_height="wrap_content"',
        '            android:layout_marginTop="10dp"',
        '            android:gravity="center_vertical"',
        '            android:orientation="horizontal">',
        '            <EditText',
        '                android:id="@+id/fq_overlay_input"',
        '                android:layout_width="0dp"',
        '                android:layout_height="44dp"',
        '                android:layout_weight="1"',
        '                android:paddingLeft="12dp"',
        '                android:paddingRight="12dp"',
        '                android:hint="kopi 5rb / hutang 50k ke udin / nabung 50k laptop"',
        '                android:textColor="@color/fq_widget_text_primary"',
        '                android:textColorHint="@color/fq_widget_text_secondary"',
        '                android:textSize="13sp"',
        '                android:singleLine="true"',
        '                android:imeOptions="actionDone"',
        '                android:inputType="textCapSentences"',
        '                android:background="@drawable/fq_widget_input_bg" />',
        '            <Button',
        '                android:id="@+id/fq_overlay_save"',
        '                android:layout_width="wrap_content"',
        '                android:layout_height="44dp"',
        '                android:layout_marginStart="8dp"',
        '                android:paddingLeft="16dp"',
        '                android:paddingRight="16dp"',
        '                android:text="Simpan"',
        '                android:textAllCaps="false"',
        '                android:textSize="13sp"',
        '                android:textStyle="bold"',
        '                android:textColor="#FFFFFF"',
        '                android:background="@drawable/fq_widget_save_btn" />',
        '        </LinearLayout>',
        '        <LinearLayout',
        '            android:id="@+id/fq_overlay_smart_panel"',
        '            android:layout_width="match_parent"',
        '            android:layout_height="wrap_content"',
        '            android:layout_marginTop="10dp"',
        '            android:orientation="vertical"',
        '            android:padding="10dp"',
        '            android:background="@drawable/fq_widget_input_bg"',
        '            android:visibility="gone">',
        '            <LinearLayout',
        '                android:id="@+id/fq_overlay_debt_types"',
        '                android:layout_width="match_parent"',
        '                android:layout_height="wrap_content"',
        '                android:orientation="horizontal">',
        '                <Button android:id="@+id/fq_btn_debt" android:layout_width="0dp" android:layout_height="32dp" android:layout_weight="1" android:text="Utang" android:textAllCaps="false" android:textSize="11sp" android:textStyle="bold" android:padding="0dp" />',
        '                <Button android:id="@+id/fq_btn_receivable" android:layout_width="0dp" android:layout_height="32dp" android:layout_weight="1" android:layout_marginStart="5dp" android:text="Piutang" android:textAllCaps="false" android:textSize="11sp" android:textStyle="bold" android:padding="0dp" />',
        '                <Button android:id="@+id/fq_btn_pay_debt" android:layout_width="0dp" android:layout_height="32dp" android:layout_weight="1" android:layout_marginStart="5dp" android:text="Bayar" android:textAllCaps="false" android:textSize="11sp" android:textStyle="bold" android:padding="0dp" />',
        '                <Button android:id="@+id/fq_btn_receive_debt" android:layout_width="0dp" android:layout_height="32dp" android:layout_weight="1" android:layout_marginStart="5dp" android:text="Terima" android:textAllCaps="false" android:textSize="11sp" android:textStyle="bold" android:padding="0dp" />',
        '            </LinearLayout>',
        '            <LinearLayout',
        '                android:id="@+id/fq_overlay_savings_types"',
        '                android:layout_width="match_parent"',
        '                android:layout_height="wrap_content"',
        '                android:orientation="horizontal"',
        '                android:visibility="gone">',
        '                <Button android:id="@+id/fq_btn_save_deposit" android:layout_width="0dp" android:layout_height="32dp" android:layout_weight="1" android:text="Setor Tabungan" android:textAllCaps="false" android:textSize="11sp" android:textStyle="bold" android:padding="0dp" />',
        '                <Button android:id="@+id/fq_btn_save_withdraw" android:layout_width="0dp" android:layout_height="32dp" android:layout_weight="1" android:layout_marginStart="6dp" android:text="Tarik Tabungan" android:textAllCaps="false" android:textSize="11sp" android:textStyle="bold" android:padding="0dp" />',
        '            </LinearLayout>',
        '            <LinearLayout',
        '                android:layout_width="match_parent"',
        '                android:layout_height="wrap_content"',
        '                android:layout_marginTop="8dp"',
        '                android:gravity="center_vertical"',
        '                android:orientation="horizontal">',
        '                <TextView',
        '                    android:id="@+id/fq_overlay_name_label"',
        '                    android:layout_width="wrap_content"',
        '                    android:layout_height="wrap_content"',
        '                    android:text="Nama:"',
        '                    android:textSize="11sp"',
        '                    android:textStyle="bold"',
        '                    android:textColor="@color/fq_widget_text_secondary" />',
        '                <EditText',
        '                    android:id="@+id/fq_overlay_name_input"',
        '                    android:layout_width="0dp"',
        '                    android:layout_height="34dp"',
        '                    android:layout_weight="1"',
        '                    android:layout_marginStart="6dp"',
        '                    android:paddingLeft="8dp"',
        '                    android:paddingRight="8dp"',
        '                    android:hint="Misal: Udin"',
        '                    android:singleLine="true"',
        '                    android:textSize="12sp"',
        '                    android:textColor="@color/fq_widget_text_primary"',
        '                    android:textColorHint="@color/fq_widget_text_secondary"',
        '                    android:background="@drawable/fq_widget_bg" />',
        '                <Spinner',
        '                    android:id="@+id/fq_overlay_wallet_spinner"',
        '                    android:layout_width="116dp"',
        '                    android:layout_height="34dp"',
        '                    android:layout_marginStart="6dp"',
        '                    android:background="@drawable/fq_widget_bg" />',
        '            </LinearLayout>',
        '            <LinearLayout',
        '                android:layout_width="match_parent"',
        '                android:layout_height="wrap_content"',
        '                android:layout_marginTop="8dp"',
        '                android:gravity="center_vertical"',
        '                android:orientation="horizontal">',
        '                <CheckBox',
        '                    android:id="@+id/fq_overlay_update_wallet"',
        '                    android:layout_width="0dp"',
        '                    android:layout_height="wrap_content"',
        '                    android:layout_weight="1"',
        '                    android:checked="false"',
        '                    android:text="Ubah saldo dompet"',
        '                    android:textSize="11sp"',
        '                    android:textColor="@color/fq_widget_text_primary" />',
        '                <Button',
        '                    android:id="@+id/fq_overlay_date_btn"',
        '                    android:layout_width="wrap_content"',
        '                    android:layout_height="32dp"',
        '                    android:paddingLeft="10dp"',
        '                    android:paddingRight="10dp"',
        '                    android:text="Tgl: Hari ini"',
        '                    android:textAllCaps="false"',
        '                    android:textSize="11sp"',
        '                    android:textColor="@color/fq_widget_text_primary"',
        '                    android:background="@drawable/fq_widget_bg" />',
        '            </LinearLayout>',
        '        </LinearLayout>',
        '    </LinearLayout>',
        '</FrameLayout>',
      ].join('\\n') + '\\n',
      'utf8'
    );

fs.writeFileSync(
  path.join(xmlDir, 'fq_widget_info.xml'),
  [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"',
    '    android:minWidth="250dp"',
    '    android:minHeight="145dp"',
    '    android:minResizeWidth="220dp"',
    '    android:minResizeHeight="120dp"',
    '    android:targetCellWidth="4"',
    '    android:targetCellHeight="2"',
    '    android:updatePeriodMillis="1800000"',
    '    android:initialLayout="@layout/fq_widget_layout"',
    '    android:previewLayout="@layout/fq_widget_layout"',
    '    android:previewImage="@mipmap/ic_launcher"',
    '    android:resizeMode="horizontal|vertical"',
    '    android:widgetCategory="home_screen" />',
  ].join('\\n') + '\\n',
  'utf8'
);

// 7. Mitigate Maven Central HTTP 429 rate-limits by prepending Google's Maven Central mirror & limiting worker concurrency
const rootBuildGradlePath = path.join(androidRoot, 'build.gradle');
if (fs.existsSync(rootBuildGradlePath)) {
  let rootGradle = fs.readFileSync(rootBuildGradlePath, 'utf8');
  if (!rootGradle.includes('maven-central.storage-download.googleapis.com')) {
    rootGradle = rootGradle
      .split('mavenCentral()')
      .join('maven { url "https://maven-central.storage-download.googleapis.com/maven2" }\\n        mavenCentral()');
    fs.writeFileSync(rootBuildGradlePath, rootGradle, 'utf8');
  }
}

const gradlePropsPath = path.join(androidRoot, 'gradle.properties');
if (fs.existsSync(gradlePropsPath)) {
  let props = fs.readFileSync(gradlePropsPath, 'utf8');
  if (!props.includes('org.gradle.workers.max')) {
    props += '\\norg.gradle.workers.max=2\\nsystemProp.org.gradle.internal.http.connectionTimeout=60000\\nsystemProp.org.gradle.internal.http.socketTimeout=60000\\n';
    fs.writeFileSync(gradlePropsPath, props, 'utf8');
  }
}

console.log('Android 10+ (minSdk 29) APK installer, adaptive widget & icon setup complete for com.zulhanpedia.finansialquu');
`;

export const GITHUB_WORKFLOW_APK = `name: Build FinansialQuu APK & Sequential Release

on:
  push:
    branches:
      - main
    tags:
      - 'v*'
  workflow_dispatch:

permissions:
  contents: write

jobs:
  build-android-apk:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout source (full history for logs)
        uses: actions/checkout@v4
        with:
          fetch-depth: 0

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'

      - name: Setup Java 21
        uses: actions/setup-java@v4
        with:
          distribution: 'temurin'
          java-version: '21'

      - name: Setup Gradle Cache
        uses: gradle/actions/setup-gradle@v4

      - name: Hitung Nomor Rilis Berurutan & Siapkan Log Perubahan
        id: meta
        env:
          GH_TOKEN: \${{ github.token }}
        run: |
          curl -sS -o /tmp/fq_releases.json -H "Authorization: Bearer \${GH_TOKEN}" -H "Accept: application/vnd.github+json" "https://api.github.com/repos/\${{ github.repository }}/releases?per_page=100" || echo "[]" > /tmp/fq_releases.json
          SEQ_NUM=\$(node -e '
            const fs = require("fs");
            const raw = fs.existsSync("/tmp/fq_releases.json") ? fs.readFileSync("/tmp/fq_releases.json", "utf8") : "[]";
            let list = [];
            try { list = JSON.parse(raw); } catch {}
            if (!Array.isArray(list)) list = [];
            let maxSeq = 0;
            for (const r of list) {
              const m = String(r.name || "").match(/#(\\d+)/);
              if (m) maxSeq = Math.max(maxSeq, Number(m[1]));
            }
            const nextSeq = Math.max(maxSeq + 1, list.length + 1);
            console.log(nextSeq);
          ')
          rm -f /tmp/fq_releases.json

          if [[ "\$GITHUB_REF" == refs/tags/v* ]]; then
            TAG="\${GITHUB_REF_NAME}"
            VERSION="\${TAG#v}"
          else
            VERSION="1.0.\${SEQ_NUM}"
            TAG="v\${VERSION}"
          fi

          # Sinkronkan versi di package.json & src/data/defaultData.ts agar aplikasi tahu versi terbarunya
          node -e '
            const fs = require("fs");
            const v = process.argv[1];
            const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
            pkg.version = v;
            fs.writeFileSync("package.json", JSON.stringify(pkg, null, 2) + "\\n");
            const defPath = "src/data/defaultData.ts";
            if (fs.existsSync(defPath)) {
              let content = fs.readFileSync(defPath, "utf8");
              content = content.replace(/export const APP_VERSION = [^;]+;/, "export const APP_VERSION = " + JSON.stringify(v) + ";");
              fs.writeFileSync(defPath, content);
            }
          ' "\$VERSION"

          PREV_TAG=\$(git describe --tags --abbrev=0 2>/dev/null || echo "")
          if [ -n "\$PREV_TAG" ]; then
            COMMIT_LOGS=\$(git log "\${PREV_TAG}..HEAD" --pretty=format:"%s" -n 20)
          else
            COMMIT_LOGS=\$(git log --pretty=format:"%s" -n 15)
          fi

          APK_NAME="FinansialQuu-#\${SEQ_NUM}-v\${VERSION}.apk"
          RELEASE_NAME="FinansialQuu #\${SEQ_NUM} — v\${VERSION}"

          RELEASE_NAME="\$RELEASE_NAME" VERSION="\$VERSION" COMMIT_LOGS="\$COMMIT_LOGS" node -e '
            const fs = require("fs");
            const rawLines = (process.env.COMMIT_LOGS || "").split(/\\r?\\n/);
            const blocked = /package\\s*id|com\\.zulhanpedia|keystore|secret|token|workflow|capacitor|gradle|minsdk|\\.ya?ml|\\.jks|termux/i;
            const cleanLines = rawLines
              .map((l) => l.trim().replace(/\\s*\\([0-9a-f]{6,12}\\)\\s*\$/i, ""))
              .filter((l) => l && !blocked.test(l))
              .map((l) => "• " + l);
            const items = cleanLines.length > 0
              ? cleanLines.join("\\n")
              : "• Peningkatan stabilitas, performa, dan tampilan aplikasi.";
            const body = [
              "Pembaruan FinansialQuu v" + process.env.VERSION,
              "",
              items
            ].join("\\n") + "\\n";
            fs.writeFileSync("RELEASE_BODY.md", body);
          '

          echo "seq=\${SEQ_NUM}" >> \$GITHUB_OUTPUT
          echo "version=\${VERSION}" >> \$GITHUB_OUTPUT
          echo "tag=\${TAG}" >> \$GITHUB_OUTPUT
          echo "apk_name=\${APK_NAME}" >> \$GITHUB_OUTPUT
          echo "release_name=\${RELEASE_NAME}" >> \$GITHUB_OUTPUT

      - name: Install dependencies & build web
        env:
          VITE_BUILD_TARGET: apk
        run: |
          npm install
          npm run build

      - name: Setup Capacitor Android 10+ (minSdk 29) & Native APK Installer
        env:
          APP_VERSION_CODE: \${{ steps.meta.outputs.seq }}
          APP_VERSION_NAME: \${{ steps.meta.outputs.version }}
        run: |
          rm -f capacitor.config.ts
          npm install @capacitor/core@^7.0.0 @capacitor/cli@^7.0.0 @capacitor/android@^7.0.0
          if [ ! -d "android" ]; then
            npx cap add android
          fi
          node scripts/setup-android-apk.mjs
          npx cap sync android

      - name: Konfigurasi Release Keystore Permanen (Agar Update Tanpa Hapus Data)
        id: keystore
        env:
          KEYSTORE_BASE64: \${{ secrets.KEYSTORE_BASE64 }}
          KEYSTORE_PASSWORD: \${{ secrets.KEYSTORE_PASSWORD }}
          KEY_ALIAS: \${{ secrets.KEY_ALIAS }}
          KEY_PASSWORD: \${{ secrets.KEY_PASSWORD }}
        run: |
          if [ -n "\$KEYSTORE_BASE64" ]; then
            echo "\$KEYSTORE_BASE64" | base64 --decode > android/app/release-keystore.jks
            cat <<EOF > android/key.properties
          storePassword=\${KEYSTORE_PASSWORD}
          keyPassword=\${KEY_PASSWORD}
          keyAlias=\${KEY_ALIAS}
          storeFile=release-keystore.jks
          EOF
            echo "has_keystore=true" >> \$GITHUB_OUTPUT
            echo "Release keystore permanen aktif. APK dapat menimpa versi lama tanpa hapus data."
          else
            echo "has_keystore=false" >> \$GITHUB_OUTPUT
            echo "::warning::Secret KEYSTORE_BASE64 belum disetel! Build memakai debug keystore sementara."
          fi

      - name: Configure Google Maven Central Mirror (Anti-429)
        run: |
          mkdir -p ~/.gradle/init.d
          cat <<'EOF' > ~/.gradle/init.d/maven-mirror.gradle
          def rewriteMavenCentral = { repos ->
              repos.configureEach { repo ->
                  if (repo instanceof MavenArtifactRepository) {
                      def u = repo.url.toString()
                      if (u.contains('repo.maven.apache.org/maven2') || u.contains('repo1.maven.org/maven2')) {
                          repo.url = java.net.URI.create('https://maven-central.storage-download.googleapis.com/maven2/')
                      }
                  }
              }
          }
          gradle.settingsEvaluated { settings ->
              rewriteMavenCentral(settings.pluginManagement.repositories)
              rewriteMavenCentral(settings.dependencyResolutionManagement.repositories)
          }
          allprojects {
              buildscript {
                  rewriteMavenCentral(repositories)
              }
              rewriteMavenCentral(repositories)
          }
          EOF

      - name: Build APK (Android 10+)
        working-directory: android
        run: |
          chmod +x gradlew || true
          if [ "\${{ steps.keystore.outputs.has_keystore }}" = "true" ]; then
            ./gradlew assembleRelease --no-daemon --max-workers=2 || ./gradlew assembleRelease --no-daemon --max-workers=1
          else
            ./gradlew assembleDebug --no-daemon --max-workers=2 || ./gradlew assembleDebug --no-daemon --max-workers=1
          fi

      - name: Salin APK Hasil Build
        run: |
          mkdir -p release_output
          if [ -f "android/app/build/outputs/apk/release/app-release.apk" ]; then
            cp android/app/build/outputs/apk/release/app-release.apk "release_output/\${{ steps.meta.outputs.apk_name }}"
          else
            cp android/app/build/outputs/apk/debug/app-debug.apk "release_output/\${{ steps.meta.outputs.apk_name }}"
          fi

      - name: Terbitkan ke GitHub Releases (Nama Berurutan + Log)
        uses: softprops/action-gh-release@v2
        with:
          tag_name: \${{ steps.meta.outputs.tag }}
          name: \${{ steps.meta.outputs.release_name }}
          body_path: RELEASE_BODY.md
          make_latest: 'true'
          files: release_output/\${{ steps.meta.outputs.apk_name }}
`;

export const TERMUX_GUIDE = `# Panduan Build APK FinansialQuu (Android 10+ / minSdk 29)

- **Package ID**: \`com.zulhanpedia.finansialquu\`
- **Target Repositori**: \`https://github.com/ZulhanPedia/FinansialQuu\`
- **Minimum Android**: Android 10 (API 29) ke atas

## 1. Persiapan Keystore Permanen (PENTING agar Update Tidak Hapus Data!)
Agar setiap rilis APK baru bisa langsung menimpa aplikasi lama di HP **tanpa uninstall** dan **tanpa menghapus catatan keuangan**:

\`\`\`bash
keytool -genkey -v -keystore release-keystore.jks -keyalg RSA -keysize 2048 -validity 10000 -alias finansialquu
base64 -w 0 release-keystore.jks > keystore_base64.txt
\`\`\`

Lalu buka **GitHub Repo → Settings → Secrets and variables → Actions** pada \`ZulhanPedia/FinansialQuu\` dan tambahkan 4 secret berikut:
1. \`KEYSTORE_BASE64\` (isi dari \`keystore_base64.txt\`)
2. \`KEYSTORE_PASSWORD\`
3. \`KEY_ALIAS\` (\`finansialquu\`)
4. \`KEY_PASSWORD\`

## 2. Ekstrak ZIP & Push ke GitHub (Pertama Kali)
\`\`\`bash
mkdir -p ~/finansialquu && cd ~/finansialquu
unzip -o ~/storage/downloads/FinansialQuu-Termux-GitHub-APK.zip
git init
git add -A
git commit -m "Rilis FinansialQuu Android 10+"
git branch -M main
git remote add origin https://github.com/ZulhanPedia/FinansialQuu.git
git push -u origin main
\`\`\`

## 3. Update Berikutnya dari Termux (Setelah Download ZIP Baru)
\`\`\`bash
cd ~/finansialquu && \\
git fetch origin --tags && \\
git pull --rebase -X theirs origin main && \\
ZIP=$(ls -t ~/storage/downloads/FinansialQuu-Termux-GitHub-APK*.zip ~/downloads/FinansialQuu-Termux-GitHub-APK*.zip 2>/dev/null | head -n 1) && \\
[ -n "$ZIP" ] && unzip -o "$ZIP" -d . && \\
git add -A && \\
(git diff --cached --quiet || git commit -m "Update FinansialQuu") && \\
git push -u origin main
\`\`\`

## 4. Auto-Update di Dalam Aplikasi + Log Pembaruan
Setiap kali \`git push\` ke \`main\`:
- GitHub Actions otomatis menaikkan \`versionCode\`, menamai rilis berurutan (**\`FinansialQuu #1 — v1.0.1\`**, **\`#2 — v1.0.2\`**, dst.), menulis log perubahan, dan melampirkan file \`.apk\` (Android 10+).
- Saat aplikasi dibuka, popup pembaruan otomatis muncul jika ada versi baru di \`ZulhanPedia/FinansialQuu\`, dapat diunduh & dipasang langsung di dalam aplikasi, serta menampilkan popup log pembaruan setelah berhasil update.
`;

export async function downloadTermuxGitHubBundle(): Promise<void> {
  // Prefer full runnable project ZIP generated by Express /api/project-zip
  try {
    const res = await fetch('/api/project-zip', { cache: 'no-store' });
    if (res.ok) {
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('zip') || contentType.includes('octet-stream')) {
        const buf = await res.arrayBuffer();
        const bytes = new Uint8Array(buf);
        const hasZipHeader =
          bytes.length > 1024 &&
          bytes[0] === 0x50 &&
          bytes[1] === 0x4b &&
          bytes[2] === 0x03 &&
          bytes[3] === 0x04;
        let hasEocd = false;
        const scanStart = Math.max(0, bytes.length - 65557);
        for (let i = bytes.length - 4; i >= scanStart; i--) {
          if (
            bytes[i] === 0x50 &&
            bytes[i + 1] === 0x4b &&
            bytes[i + 2] === 0x05 &&
            bytes[i + 3] === 0x06
          ) {
            hasEocd = true;
            break;
          }
        }
        if (hasZipHeader && hasEocd) {
          const blob = new Blob([bytes], { type: 'application/zip' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = 'FinansialQuu-Termux-GitHub-APK.zip';
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 60000);
          return;
        }
        throw new Error('File ZIP yang diterima belum lengkap/rusak. Silakan coba unduh ulang.');
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('belum lengkap')) {
      throw err;
    }
    // Fall back to offline client-side kit zip if running outside server (e.g., native APK)
  }

  const zip = new JSZip();
  zip.file('Code.gs', FINANSIALKU_APPS_SCRIPT);
  zip.file('capacitor.config.json', CAPACITOR_CONFIG);
  zip.file('scripts/setup-android-apk.mjs', SETUP_ANDROID_APK_SCRIPT);
  zip.file('.github/workflows/build-apk.yml', GITHUB_WORKFLOW_APK);
  zip.file('TERMUX_GITHUB_GUIDE.md', TERMUX_GUIDE);

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'FinansialQuu-APK-Kit.zip';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 15000);
}
