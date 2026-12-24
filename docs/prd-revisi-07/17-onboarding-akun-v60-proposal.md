# Usulan V60 • Provisioning akun baru melalui mandat

**Status: metode identitas disetujui untuk rancangan; implementasi autentikasi produksi masih menunggu konfigurasi resmi.** V59 membatasi mandat kepada akun aktif yang ada. Karena identitas login baru belum dapat diverifikasi, `saveUser` menolak pembuatan akun baru dan form mandat menerima akun aktif saja.

## Alur yang disepakati untuk rancangan

1. Superadmin membuat identitas menunggu mandat dari nama, username, dan kontak resmi. Sistem menyimpan akun nonaktif tanpa hak pengurus; akun belum dapat login.
2. Superadmin mengajukan mandat dan melampirkan bukti keputusan privat DPP. Identitas nonaktif hanya boleh menjadi penerima melalui proses provisioning ini.
3. Ketua atau Sekretaris DPP yang independen mengesahkan atau menolak usulan. Persetujuan mencatat mandat, tetapi akun tetap tidak dapat login sampai pemilik membuktikan identitas Google-nya. Penolakan membiarkan identitas nonaktif.
4. Pemilik masuk dengan Google Sign-In. Backend memverifikasi ID token lalu mencocokkan email terverifikasi dengan alamat yang dicatat Superadmin. Setelah penautan, identitas provider disimpan menggunakan `sub` Google, bukan email sebagai ID permanen.
5. Akun aktif hanya bila mandat aktif dan seluruh syarat identitas terpenuhi. Akun kata sandi SIAP dapat disiapkan setelah penautan melalui proses pemulihan yang diverifikasi. Cabut sesi saat mandat atau tautan identitas berubah.
6. Usulan ditolak atau dibatalkan tidak dapat mengaktifkan akun. Identitas yang punya jejak diarsipkan, tidak dihapus; retensi serta penggunaan ulang username perlu ditetapkan.

## Syarat pengamanan

- Tandai provisioning dan penautan provider dengan rekaman status eksplisit; jangan menyimpulkannya dari `is_active` atau role dasar saja.
- Verifikasi token pada backend: tanda tangan, penerbit, audience/client ID, waktu kedaluwarsa, CSRF dan `email_verified`. Jangan percaya email atau klaim yang hanya dikirim browser.
- Cocokkan email untuk bootstrap satu kali. Setelah tertaut, gunakan `sub` yang stabil untuk identitas Google. Minta pengesahan eksplisit sebelum mengganti atau menautkan ulang provider.
- API menolak login, aktivasi manual, serta perubahan role/wilayah/divisi sebelum mandat dan identitas disahkan. Penerima, pengaju, dan pengesah tetap tiga pihak berbeda.
- Ulangi pemeriksaan bukti, tenant aktif, status identitas, versi keputusan, masa mandat dan provider pada setiap transisi. Buat pemulihan idempoten untuk penulisan parsial.
- Jangan menyimpan token ID, token akses, sandi, atau rahasia provider di workbook, audit, ekspor maupun log.
- Uji duplikasi, usulan bersamaan, token salah audience/issuer/tanda tangan, email belum terverifikasi/tidak cocok, akun tertaut ganda, persetujuan ulang, bukti berubah, wilayah nonaktif, mandat kedaluwarsa, penolakan, kegagalan parsial, pencabutan, pemulihan dan pergantian provider.

## Batas implementasi

- **Development lokal:** akun demo tetap berlaku dan provisioning nyata tidak diaktifkan. Uji lifecycle memakai fixture sintetis, bukan identitas atau kontak nyata.
- **Produksi:** belum boleh mengaktifkan alur ini sampai Google OAuth Client ID, origin/redirect resmi, pemverifikasi token backend dan pemulihan akun dikonfigurasi serta diuji. Implementasi validasi token server-side membutuhkan adapter tepercaya di backend yang dipilih.
- Google mensyaratkan verifikasi ID token pada server; dokumentasinya menyebut `sub` sebagai pengenal unik dan mengembalikan klaim `email_verified`. Lihat [panduan verifikasi Google ID token](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token) dan [referensi klaim GIS](https://developers.google.com/identity/gsi/web/reference/js-reference).

## Batas V59 saat ini

Operator hanya dapat mengusulkan mandat untuk akun aktif yang sudah tercatat. Akun baru dan pergantian identitas belum tersedia. Pembatasan ini sengaja gagal tertutup; jangan membuka kembali pembuatan akun langsung melalui `saveUser`.

## Bukti lifecycle sintetis

`npm run test:v60:onboarding` menjalankan state model sintetis untuk provisioning akun nonaktif, pengesahan mandat independen, penolakan issuer/audience/expiry/email-verification/tanda tangan fixture yang salah, pencocokan email, keunikan `sub`, penautan berulang idempoten, aktivasi setelah mandat dan identitas sama-sama sah, serta pencabutan sesi. Hasilnya tersimpan di `outputs/v60-synthetic-onboarding.json`.

Ini hanya memverifikasi aturan alur pada fixture, bukan implementasi produk atau kriptografi Google. Status V60 tetap tertahan sampai Client ID/origin/redirect, backend tepercaya, verifier ID token sungguhan, pemulihan akun, dan skenario browser/perangkat terisolasi tersedia.
