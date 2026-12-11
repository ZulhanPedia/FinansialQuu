# Panduan Build APK FinansialQuu (Android 10+ / minSdk 29)

- **Package ID**: `com.zulhanpedia.finansialquu`
- **Target Repositori**: `https://github.com/ZulhanPedia/FinansialQuu`
- **Minimum Android**: Android 10 (API 29) ke atas

## 1. Persiapan Keystore Permanen (PENTING agar Update Tidak Hapus Data!)
Agar setiap rilis APK baru bisa langsung menimpa aplikasi lama di HP **tanpa uninstall** dan **tanpa menghapus catatan keuangan**:

```bash
keytool -genkey -v -keystore release-keystore.jks -keyalg RSA -keysize 2048 -validity 10000 -alias finansialquu
base64 -w 0 release-keystore.jks > keystore_base64.txt
```

Lalu buka **GitHub Repo → Settings → Secrets and variables → Actions** pada `ZulhanPedia/FinansialQuu` dan tambahkan 4 secret berikut:
1. `KEYSTORE_BASE64` (isi dari `keystore_base64.txt`)
2. `KEYSTORE_PASSWORD`
3. `KEY_ALIAS` (`finansialquu`)
4. `KEY_PASSWORD`

## 2. Ekstrak ZIP & Push ke GitHub (Pertama Kali)
```bash
mkdir -p ~/finansialquu && cd ~/finansialquu
unzip -o ~/storage/downloads/FinansialQuu-Termux-GitHub-APK.zip
git init
git add -A
git commit -m "Rilis FinansialQuu Android 10+"
git branch -M main
git remote add origin https://github.com/ZulhanPedia/FinansialQuu.git
git push -u origin main
```

## 3. Update Berikutnya dari Termux (Setelah Download ZIP Baru)
```bash
cd ~/finansialquu && \
git fetch origin --tags && \
git pull --rebase -X theirs origin main && \
ZIP=$(ls -t ~/storage/downloads/FinansialQuu-Termux-GitHub-APK*.zip ~/downloads/FinansialQuu-Termux-GitHub-APK*.zip 2>/dev/null | head -n 1) && \
[ -n "$ZIP" ] && unzip -o "$ZIP" -d . && \
git add -A && \
(git diff --cached --quiet || git commit -m "Update FinansialQuu") && \
git push -u origin main
```

## 4. Auto-Update di Dalam Aplikasi + Log Pembaruan
Setiap kali `git push` ke `main`:
- GitHub Actions otomatis menaikkan `versionCode`, menamai rilis berurutan (**`FinansialQuu #1 — v1.0.1`**, **`#2 — v1.0.2`**, dst.), menulis log perubahan, dan melampirkan file `.apk` (Android 10+).
- Saat aplikasi dibuka, popup pembaruan otomatis muncul jika ada versi baru di `ZulhanPedia/FinansialQuu`, dapat diunduh & dipasang langsung di dalam aplikasi, serta menampilkan popup log pembaruan setelah berhasil update.
