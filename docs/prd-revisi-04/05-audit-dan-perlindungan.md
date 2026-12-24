# Audit dan perlindungan

## Audit integrasi dan batas bukti

**Sumber** • Riwayat revisi lokal, catatan kontrol publik, simulasi terdahulu dan pemeriksaan sumber pada proyek. Daftar ini tidak menyatakan kondisi server produksi. Hasil lama tidak mengisi kolom kelulusan Revisi 04.

### Perubahan lokal yang wajib diuji ulang

| Jalur | Perbaikan yang dicatat | Bukti yang harus dikumpulkan |
|---|---|---|
| Agenda → presensi | Daftar peserta dibatasi peran dan wilayah. | Petugas yang sah melihat judul dan kontak yang benar. Publik tidak menerima daftar. |
| KTA → antrean | Status diperiksa sebelum menerima berkas. | Saat ditutup, tidak ada berkas yatim atau pengajuan baru. |
| Donasi dan transparansi | Sakelar dipisahkan dengan dukungan konfigurasi lama. | Uji empat kombinasi dan satu konfigurasi lama pada halaman serta API. |
| Warta dan agenda | Jalur agenda dan konfigurasi tetap tersedia saat Warta mati. | Nonaktifkan satu kanal lalu buka ulang alamat langsung kedua kanal. |
| Batas formulir | Batas bersama per jenis formulir melengkapi pembatasan kiriman. | Kiriman berlebih tertahan tanpa menutup seluruh layanan lain. |

**Riwayat uji sebelumnya** • Catatan proyek memuat 23/23 pemeriksaan Superadmin, 24/24 integrasi dan 31 langkah bukti peramban. Pemeriksaan modul terdahulu mencakup 17/17 modul. Angka itu berasal dari lingkup lama. Versi, tanggal, lingkungan dan bukti perlu dicatat ulang pada kandidat yang akan ditinjau.

> **Keputusan** • Empat temuan pada halaman berikut masih terbuka. Tahap 00 mengulang simulasi dengan data buatan sebelum serta sesudah perbaikan. Temuan yang tidak dapat diulang perlu penjelasan dan bukti independen.

## Empat anomali yang harus ditutup

| ID • dampak | Pemicu dan hasil terdahulu | Syarat untuk menutup |
| --- | --- | --- |
| AUD-01 • Tinggi | Konfirmasi donasi dikirim ulang setelah koneksi terputus. Dua baris menunggu verifikasi. Ini belum membuktikan saldo bertambah dua kali. | Satu referensi menghasilkan satu baris dan satu hasil. Hanya satu kredit setelah verifikasi. |
| AUD-02 • Tinggi | Program dinonaktifkan setelah halaman donasi dibuka. ID program dikosongkan dan konfirmasi menjadi donasi umum tanpa keputusan donatur. | Tolak tanpa membuat baris. Tunjukkan perubahan dan minta pilihan ulang, termasuk bila versi rekening berubah. |
| AUD-03 • Tinggi | Urutan 1 dan 1001 berada pada seri dan periode yang sama. Pemotongan tiga digit menghasilkan akhiran 001 yang sama. Risiko nomor dokumen bertabrakan. | Nomor 1, 999, 1000 dan 1001 unik dalam satu seri. Nomor lama utuh. Dua petugas serentak mendapat nomor berbeda. |
| AUD-04 • Sedang | Agenda diterbitkan setelah 101 berita dalam satu wilayah. Hanya 100 rekaman campuran dibaca sebelum kategori disaring. Agenda bisa hilang atau memicu pengambilan data pusat. | Agenda ditemukan lewat daftar, halaman lanjutan dan URL. Mode Mandiri tidak menampilkan pengganti dari DPP. |

### Lokasi pemeriksaan pada sumber lokal

- **AUD-01** • Keuangan.gs 271–329.
- **AUD-02** • Keuangan.gs 304–315.
- **AUD-03** • Keuangan.gs 126, 380, 514 • Surat.gs 175 • Setup.gs 2294, 2333.
- **AUD-04** • Setup.gs 836–845, 877–894.

Nomor baris merujuk ke folder apps-script pada saat pemeriksaan. Periksa pula batas penomoran empat digit, proses impor, cetak, ekspor dan pencarian. Cakupan tambahan ini merupakan pemeriksaan pencegahan.

**Penanggung jawab** • Tim teknis memperbaiki penyebab. Bendahara menilai AUD-01 dan AUD-02. Sekretaris bersama Bendahara memeriksa seri AUD-03. Humas memeriksa AUD-04. Penguji terpisah mencatat hasil dan bukti.

## Standar keamanan dan perlindungan data

### Aturan minimum untuk rancangan

- Tolak akses yang tidak diizinkan secara eksplisit. Periksa tindakan, mandat, masa berlaku, pemilik objek dan wilayah pada setiap permintaan, termasuk unduhan serta ekspor.
- Wajibkan autentikasi multifaktor untuk akun istimewa pada kedua cara masuk dan verifikasi ulang untuk penggantian rekening serta pemulihan akses. Cabut sesi saat hak atau tautan identitas berubah. Gunakan koneksi terenkripsi, penyimpanan rahasia di server dan pemisahan lingkungan.
- Batasi asal permintaan. Lindungi tindakan berbasis cookie dari pemalsuan permintaan. Validasi masukan, bersihkan konten editor, amankan keluaran HTML dan cegah masukan terbaca sebagai formula saat ekspor.
- Periksa format, ukuran dan isi lampiran di server. Tahan berkas meragukan. Tautan privat harus berumur pendek dan dapat dicabut. Catat akses dan larang penyimpanan bersama untuk respons pribadi.

| Kelas | Akses minimum | Akhir masa simpan yang diusulkan |
| --- | --- | --- |
| Publik | Versi disetujui | Tarik salinan ketika izin berakhir. Arsipkan sumber sesuai mandat. |
| Internal | Tim penugasan | Tinjau saat serah terima. Hapus salinan kerja yang tidak dibutuhkan. |
| Identitas dan KTA | Verifikator | Batasi dokumen mentah sampai verifikasi dan masa keberatan selesai. |
| Kas dan rekening | Petugas keuangan | Pertahankan bukti sesuai jadwal arsip keuangan yang ditetapkan. |
| Kasus sensitif | Petugas kasus | Pisahkan identitas dari isi. Tinjau setelah penutupan kasus. |
| Audit dan cadangan | Pengawas berizin | Batasi perubahan. Rotasi terjadwal setelah masa pemeriksaan. |

Acuan pemeriksaan mencakup [otorisasi transaksi OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Transaction_Authorization_Cheat_Sheet.html) dan [pemisahan wilayah](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html). Sebelum mengolah data nyata, tetapkan tujuan, dasar pemrosesan, jadwal retensi, penanggung jawab, kanal koreksi serta penghapusan, termasuk salinan cadangan. Tangguhkan pemusnahan bila bukti masih diperlukan.

## Pemantauan, insiden dan pemulihan

**Usulan untuk divalidasi** • RPO menyatakan batas kehilangan perubahan berdasarkan waktu. RTO menyatakan batas waktu memulihkan layanan sejak gangguan. Sasaran ini perlu dibuktikan melalui latihan.

| Data | RPO | RTO | Bukti |
|---|---|---|---|
| Jurnal dan transaksi | 15 menit | 2 jam | Jurnal, bukti transfer, saldo dan antrean cocok kembali sebelum dibuka. |
| Keputusan dan audit | Mendekati nol | 2 jam | Tidak ada persetujuan efektif tanpa jejak. Tahan keputusan bila pencatatan gagal. |
| Konten dan data operasional lain | 24 jam | 4 jam | Versi, media, izin dan pemilik sesuai titik pemulihan yang disepakati. |

### Tanggung jawab saat terjadi gangguan

1. **Deteksi.** Pantau galat, waktu respons, kuota, umur antrean, status cadangan, publikasi tertunda, kegagalan login dan selisih per wilayah. Tampilkan pengukuran terakhir. Data tidak tersedia tidak boleh terbaca sehat atau nol.
2. **Batasi.** Admin mengisolasi operasi terdampak, menghentikan penulisan dan mencabut akses berisiko. Lindungi bukti dan laporkan kepada penanggung jawab DPP serta DPW terdampak. Tentukan kebutuhan pemberitahuan sesuai prosedur yang ditetapkan.
3. **Pulihkan.** Gunakan salinan terpisah yang terlindungi. Cocokkan perubahan setelah cadangan, tinjau akses dan uji satu wilayah tanpa mengubah wilayah lain. Bendahara menandatangani hasil kas dan pengawas meninjau jejak keputusan.
4. **Buka bertahap.** Catat waktu pemulihan aktual, selisih, persetujuan membuka layanan, akar penyebab dan jadwal tindak lanjut. Bila target gagal, tahan rilis terkait dan tinjau pilihan penyimpanan.

> **Hentikan rilis** bila kontrol wajib bab 08 belum lulus atau ada akses tanpa izin, hilangnya rekaman, salah tujuan dana, selisih kas, persetujuan tanpa jejak atau masalah kritis dan tinggi yang belum selesai.
