# Kontrol Fitur Publik APII

Petakan fitur website publik yang dapat dikendalikan dari Portal Pengurus dan jelaskan dampaknya kepada pengunjung. Pisahkan sakelar yang sudah tersedia dari kontrol tambahan yang masih dapat dipertimbangkan.

## In scope

- Inventaris sakelar global yang sudah tersedia di Pengaturan Sistem Portal Pengurus.
- Catat kontrol terkait yang mengatur status pendaftaran atau teks, tetapi bukan sakelar tampil/sembunyi.
- Usulkan kontrol tambahan yang berguna dan jelaskan batas perilakunya.
- Daftar dibagi antara kontrol yang sudah tersedia dan usulan kontrol tambahan; setiap butir tetap diberi deskripsi.
- Implementasi kontrol tambahan diterapkan di Portal Pengurus dan konfigurasi website publik.

## Temuan

Kontrol website publik dikelola dari kartu **Kontrol Tampilan & Fitur Website Publik**. Penyimpanan kontrol global memerlukan peran Superadmin dan berlaku untuk konfigurasi DPP Pusat.

## Kondisi awal sebelum revisi

1. **Profil Ringkas Yayasan** — menyembunyikan bagian profil dan tautan navigasi Tentang APII; rute langsung bagian profil juga ditolak.
2. **Peta Dakwah & Sebaran DPW** — menampilkan atau menyembunyikan bagian peta dan sebaran wilayah di beranda.
3. **Warta & Maklumat** — mengatur tampilan warta dan akses artikel. Warta dan agenda berbagi wadah bagian halaman; wadah tetap ada selama salah satunya aktif.
4. **Agenda & RSVP** — mengatur agenda publik dan alur RSVP. Akses rute agenda mengikuti sakelar ini.
5. **Infaq, Wakaf & Transparansi Kas** — mengatur bagian penggalangan dana, QRIS, ringkasan kas, dan transparansi. Semuanya masih berada di bawah satu sakelar.
6. **Konsultasi Akidah & Syariah** — menampilkan atau menyembunyikan konsultasi dan menolak rute atau pengiriman konsultasi saat nonaktif.
7. **Layanan Advokasi LBH** — menampilkan atau menyembunyikan layanan advokasi dan menolak rute advokasi saat nonaktif.
8. **Cek Surat & KTA (Verifikasi)** — mengatur layanan pemeriksaan dokumen dan KTA. Sakelar ini nonaktif secara bawaan; pendaftaran KTA memiliki kontrol status tersendiri.
9. **Kontak & Kebijakan Privasi** — label kontrol menyebut keduanya, tetapi sakelar `show_kontak` hanya menyembunyikan kontak resmi. Kebijakan privasi tetap tampil dan rutenya tetap tersedia.

### Kontrol terkait yang bukan sakelar tampil/sembunyi

- **Status pendaftaran KTA:** Buka, Pending, atau Tutup. Pending dan Tutup mengganti formulir dengan pemberitahuan; keduanya tidak menghilangkan seluruh bagian pendaftaran.
- **Teks halaman:** pengurus dapat mengubah judul hero, subjudul, judul bagian, dan teks ticker melalui kolom salinan. Fungsi publik masih mencari elemen `national-ticker-track`, tetapi elemen tersebut tidak ada di markup `public/index.html`; kolom ticker tampaknya tidak berdampak pada tampilan saat ini.
- **Status konten per item:** status publikasi warta atau agenda mengatur item masing-masing, bukan sakelar global fitur website.

## Usulan yang disetujui

- **Tampilkan/menyembunyikan bagian Daftar KTA:** sakelar tersendiri untuk menghilangkan bagian dan ajakan pendaftaran, terpisah dari status Buka/Pending/Tutup.
- **Pisahkan Donasi Program dari Transparansi Kas:** kontrol tersendiri untuk program penggalangan dana, sementara ringkasan dan bukti kas dapat tetap tampil.
- **Rapikan kontrol Kontak dan Privasi:** ubah label sakelar menjadi Kontak Resmi karena kebijakan privasi saat ini tetap tersedia saat kontak disembunyikan. Rekomendasi awal: kebijakan privasi tetap dapat dibuka publik.

## Implementasi

Sakelar berada di **Portal Pengurus → Sistem → Pengaturan & Fitur Publik → Kontrol Tampilan & Fitur Website Publik**, pada bagian **Bagian Halaman Publik yang Ditampilkan**. Kontrol disimpan secara global untuk DPP Pusat dan tombol simpan tetap hanya tersedia bagi Superadmin.

- **Bagian Pendaftaran KTA** menyembunyikan formulir dan menolak pengajuan di server saat mati. Status Buka/Pending/Tutup berlaku saat sakelar aktif.
- **Donasi Program, Infaq & Wakaf:** mengatur program donasi, pilihan nominal, rekening/QRIS, dan alur konfirmasi donasi.
- **Transparansi Kas & Kwitansi:** mengatur ringkasan saldo, keterangan saldo, dan daftar kwitansi.
- **Kontak Resmi:** label sakelar diperjelas. Kebijakan privasi tetap dapat dibuka publik.

Pengaturan lama `PUBLIC_SHOW_INFAQ` tetap dibaca sebagai nilai bawaan untuk dua sakelar baru agar konfigurasi lama tetap kompatibel. Perubahan kode Apps Script sudah disiapkan, tetapi belum dipublikasikan ke deployment Apps Script.

## Hasil revisi integrasi

Donasi dan Transparansi Kas dapat diatur sendiri-sendiri di server. Jika keduanya mati, menu bersama ikut hilang. Warta yang dimatikan menghasilkan daftar kosong dan pengaturan publik tetap tersedia. Agenda menggunakan jalur terpisah. Daftar peserta RSVP hanya tersedia di Portal Pengurus sesuai peran dan wilayah.
