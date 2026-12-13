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

// 4. Register ApkInstallerPlugin, ReceiptCameraPlugin & Android back-gesture history handling in MainActivity.java
const mainActivityJava = \`package com.zulhanpedia.finansialquu;

import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ApkInstallerPlugin.class);
        registerPlugin(ReceiptCameraPlugin.class);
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

console.log('Android 10+ (minSdk 29) APK installer & icon setup complete for com.zulhanpedia.finansialquu');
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
          RELEASE_JSON=\$(curl -s -H "Authorization: Bearer \${GH_TOKEN}" -H "Accept: application/vnd.github+json" "https://api.github.com/repos/\${{ github.repository }}/releases?per_page=100" || echo "[]")
          SEQ_NUM=\$(node -e '
            const raw = process.argv[1] || "[]";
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
          ' "\$RELEASE_JSON")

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

function resolvePosixJoin(fromFile: string, spec: string): string {
  const parts = fromFile.split('/').slice(0, -1);
  for (const seg of spec.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') parts.pop();
    else parts.push(seg);
  }
  return parts.join('/');
}

async function fetchRawProjectFile(relPath: string): Promise<string | null> {
  try {
    const res = await fetch(`/${relPath}?raw`);
    if (!res.ok) return null;
    const rawModule = await res.text();
    if (/^\s*export\s+default\s+/.test(rawModule)) {
      const jsonPart = rawModule.replace(/^\s*export\s+default\s+/, '').replace(/;?\s*$/, '');
      const parsed = JSON.parse(jsonPart);
      return typeof parsed === 'string' ? parsed : null;
    }
    return null;
  } catch {
    return null;
  }
}

async function ensureMissingRelativeImportsInZip(zip: JSZip): Promise<boolean> {
  const exts = ['', '.tsx', '.ts', '.jsx', '.js', '.css', '.json'];
  const importRe = /(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"](\.[^'"]+)['"]|import\(['"](\.[^'"]+)['"]\)/g;
  const scanned = new Set<string>();
  let patched = false;

  let passAgain = true;
  while (passAgain) {
    passAgain = false;
    const currentFiles = Object.keys(zip.files);
    for (const filePath of currentFiles) {
      if (scanned.has(filePath) || !/\.(tsx?|jsx?)$/.test(filePath)) continue;
      scanned.add(filePath);
      const entry = zip.file(filePath);
      if (!entry) continue;
      const content = await entry.async('string');
      let match: RegExpExecArray | null;
      importRe.lastIndex = 0;
      while ((match = importRe.exec(content)) !== null) {
        const spec = match[1] || match[2];
        if (!spec) continue;
        const basePath = resolvePosixJoin(filePath, spec);
        const alreadyPresent = exts.some((ext) => Boolean(zip.file(`${basePath}${ext}`)));
        if (alreadyPresent) continue;

        const hasExplicitExt = /\.[a-z0-9]+$/i.test(basePath);
        const candidateExts = hasExplicitExt ? [''] : ['.tsx', '.ts', '.jsx', '.js', '.css', '.json'];

        for (const ext of candidateExts) {
          const candidate = `${basePath}${ext}`;
          const fetched = await fetchRawProjectFile(candidate);
          if (fetched !== null) {
            zip.file(candidate, fetched);
            patched = true;
            passAgain = true;
            break;
          }
        }
      }
    }
  }

  return patched;
}

export async function downloadTermuxGitHubBundle(): Promise<void> {
  // Prefer full runnable project ZIP generated by Express /api/project-zip
  try {
    const res = await fetch('/api/project-zip');
    if (res.ok) {
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('zip') || contentType.includes('octet-stream')) {
        const rawBuf = await res.arrayBuffer();
        if (rawBuf.byteLength > 1024) {
          let finalBlob: Blob;
          try {
            const zip = await JSZip.loadAsync(rawBuf);
            const wasPatched = await ensureMissingRelativeImportsInZip(zip);
            finalBlob = wasPatched
              ? await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })
              : new Blob([rawBuf], { type: 'application/zip' });
          } catch {
            finalBlob = new Blob([rawBuf], { type: 'application/zip' });
          }

          const url = URL.createObjectURL(finalBlob);
          const a = document.createElement('a');
          a.href = url;
          a.download = 'FinansialQuu-Termux-GitHub-APK.zip';
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 15000);
          return;
        }
      }
    }
  } catch {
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
