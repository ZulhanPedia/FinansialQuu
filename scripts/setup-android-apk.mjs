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

const receiptPluginPath = path.join(mainJavaDir, 'ReceiptCameraPlugin.java');

// 1. Add REQUEST_INSTALL_PACKAGES, CAMERA & media permissions in AndroidManifest.xml
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');
  if (!manifest.includes('REQUEST_INSTALL_PACKAGES')) {
    manifest = manifest.replace(
      '<uses-permission android:name="android.permission.INTERNET" />',
      '<uses-permission android:name="android.permission.INTERNET" />\n    <uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />'
    );
  }
  if (!manifest.includes('android.permission.CAMERA')) {
    manifest = manifest.replace(
      '<uses-permission android:name="android.permission.INTERNET" />',
      '<uses-permission android:name="android.permission.INTERNET" />\n    <uses-permission android:name="android.permission.CAMERA" />'
    );
  }
  if (!manifest.includes('android.permission.READ_MEDIA_IMAGES')) {
    manifest = manifest.replace(
      '<uses-permission android:name="android.permission.INTERNET" />',
      '<uses-permission android:name="android.permission.INTERNET" />\n    <uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />\n    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />'
    );
  }
  fs.writeFileSync(manifestPath, manifest, 'utf8');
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
`;
fs.writeFileSync(pluginPath, pluginJava, 'utf8');

// 3b. Inject native ReceiptCameraPlugin supporting BOTH real Android Camera and Gallery photo picker
const receiptCameraJava = `package com.zulhanpedia.finansialquu;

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
`;
fs.writeFileSync(receiptPluginPath, receiptCameraJava, 'utf8');

// 4. Register ApkInstallerPlugin, ReceiptCameraPlugin & Android back-gesture history handling in MainActivity.java
const mainActivityJava = `package com.zulhanpedia.finansialquu;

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

// 7. Mitigate Maven Central HTTP 429 rate-limits by prepending Google's Maven Central mirror & limiting worker concurrency
const rootBuildGradlePath = path.join(androidRoot, 'build.gradle');
if (fs.existsSync(rootBuildGradlePath)) {
  let rootGradle = fs.readFileSync(rootBuildGradlePath, 'utf8');
  if (!rootGradle.includes('maven-central.storage-download.googleapis.com')) {
    rootGradle = rootGradle
      .split('mavenCentral()')
      .join('maven { url "https://maven-central.storage-download.googleapis.com/maven2" }\n        mavenCentral()');
    fs.writeFileSync(rootBuildGradlePath, rootGradle, 'utf8');
  }
}

const gradlePropsPath = path.join(androidRoot, 'gradle.properties');
if (fs.existsSync(gradlePropsPath)) {
  let props = fs.readFileSync(gradlePropsPath, 'utf8');
  if (!props.includes('org.gradle.workers.max')) {
    props += '\norg.gradle.workers.max=2\nsystemProp.org.gradle.internal.http.connectionTimeout=60000\nsystemProp.org.gradle.internal.http.socketTimeout=60000\n';
    fs.writeFileSync(gradlePropsPath, props, 'utf8');
  }
}

console.log('Android 10+ (minSdk 29) APK installer & icon setup complete for com.zulhanpedia.finansialquu');
