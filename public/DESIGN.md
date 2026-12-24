# Sistem Desain Website Publik APII

Website publik berbicara atas nama Yayasan Apologet Islam Indonesia. Sistem ini memberi kesan amanah, jelas, dan dekat melalui informasi organisasi, program nyata, serta layanan yang mudah ditemukan.

## Arah visual

Gunakan gaya editorial kelembagaan yang teduh dan membumi. Identitas warna mengikuti logo APII, dengan hijau sebagai warna utama, emas sebagai aksen, gading untuk bidang baca, dan teks gelap untuk kontras. Gunakan foto kegiatan APII yang nyata saat sumbernya tersedia. Motif geometri Islam dipakai tipis sebagai detail pendukung.

Utamakan ruang kosong, garis pemisah sederhana, dan informasi yang mudah dipindai. Kaligrafi hanya menjadi detail identitas yang ringan.

## Palet

| Peran | Warna |
|---|---|
| Hijau utama | `#17633F` |
| Hijau gelap | `#153B2C` |
| Hijau lembut | `#EAF1E9` |
| Emas logo | `#E6D395` |
| Latar halaman | `#F3F5F0` |
| Bidang baca | `#FBFBF7` dan putih |
| Teks utama | `#1C2922` |
| Teks pendukung | `#536259` |
| Garis | `#DFE6DF` |

Tombol utama memakai hijau dengan teks putih. Emas menjadi aksen pada penanda ringan dengan teks gelap. Pertahankan kontras teks minimal WCAG AA.

## Tipografi dan bentuk

- Gunakan Source Serif 4 untuk judul besar dan Jost untuk navigasi, tombol, serta isi antarmuka.
- Pakai ukuran isi dasar 16px dan tinggi baris yang nyaman untuk paragraf.
- Kartu memakai sudut lembut 12–18px, garis tipis, dan bayangan halus. Batasi jumlah kartu per bagian dan hindari hiasan tanpa fungsi.
- Animasi hanya untuk respons singkat. Hormati `prefers-reduced-motion`.

## Hierarki beranda

1. Hero memperkenalkan nama dan misi APII dengan aksi menuju profil dan kabar. Slot dokumentasi kegiatan berasio 3:2 berada di kolom kanan dan menunggu foto asli dari APII. Ringkasan wilayah tetap tampak sebagai informasi pendukung.
2. Profil APII menampilkan empat bidang setara: Kristologi Ilmiah, Advokasi LBH, Pembinaan Muallaf, serta Maktabah dan Riset. Keempat kartu duduk dalam bidang hijau gelap dengan aksen emas tipis, mengambil ritme section layanan dari referensi tanpa mengubah isi atau bobot program.
3. Kabar dan agenda menunjukkan kegiatan serta informasi terbaru.
4. Transparansi, pendaftaran anggota, konsultasi, advokasi, verifikasi, dan kontak tetap tersedia.

Header publik menampilkan logo di sisi kiri, nama yayasan di tengah, dan navigasi desktop yang terpusat. Ticker pengumuman, label wilayah, dan label status di header dihapus. Lencana kategori pada section publik juga dihapus; judul section dan isi layanan tetap dipertahankan. Pendaftaran anggota tetap tersedia lewat menu ponsel, formulir halaman utama, dan footer.

## Responsif dan interaksi

- Mulai dari lebar ponsel 360px, lalu sesuaikan untuk tablet dan desktop.
- Jangan menyembunyikan informasi penting atau fitur publik pada layar sempit.
- Jaga target sentuh minimal 44px, label kontrol, fokus keyboard yang tampak, dan scroll section di bawah header sticky.
- Pertahankan rute hash, elemen `data-route`, ID yang digunakan JavaScript, dan `data-feature` agar alur publik tetap berfungsi.

## Aset gambar

Gunakan foto yang disediakan APII dan jangan mengganti dengan foto stok. Slot foto hero memakai rasio 3:2 dan `object-fit: cover`; cukup ganti placeholder di `#public-hero-photo-slot` dengan elemen `<img>` saat aset tersedia. Foto kegiatan belum tersedia di repositori dan lokasinya akan diberikan kemudian.
