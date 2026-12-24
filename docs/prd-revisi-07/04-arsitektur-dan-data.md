# Arsitektur dan data

## Kondisi yang menjadi dasar rancangan

Temuan Revisi 04 memakai kode kerja lokal saat audit. Daftar berikut tidak menyatakan versi mana yang sedang berjalan pada server produksi. Penunjuk menggunakan nama fungsi dan berkas agar mudah ditemukan kembali.

| Bukti pada proyek | Kondisi yang dibaca | Perubahan sasaran |
|---|---|---|
| apps-script/Database.gs dan Setup.gs • handleRegisterNewWilayah_ | Sheet_Wilayah memakai satu is_active. Registrasi menyimpan TRUE. Kode pilot DPW_JABO. | Pertahankan ID, pisahkan status organisasi, situs dan portal. |
| portal/workspaces/sistem.js • toggleWilayahActive | Superadmin mengubah status wilayah dari Sistem. | Pindahkan kontrol ke Jaringan Wilayah dan simpan riwayat keputusan. |
| apps-script/Auth.gs • pemeriksaan hak baca dan tulis | Pemeriksaan wilayah mengenali beberapa jabatan nasional. | Periksa tindakan dan mandat lintas wilayah secara terpisah. |
| apps-script/Setup.gs • getPublicPortalConfig_ | Pembaca publik tidak menerima wilayah. Kunci fitur publik dicatat sebagai pengaturan global. | Gabungkan kebijakan DPP dengan pilihan lokal secara eksplisit. |
| public/app.js • detectCurrentTenant dan Setup.gs • resolvePublicWilayahId_ | Parameter wilayah didahulukan. Wilayah tidak dikenal dapat kembali ke pusat. | Gunakan daftar alamat resmi di sisi server dan tolak wilayah tidak dikenal. |
| Sheet_EditorialHistory dan isPublicPublishedRow_ | Kolom ringkasan dan audiens belum terpisah. Status kosong dapat dianggap terbit. | Karantina entri ambigu, wajibkan status dan audiens eksplisit. |
| public/app.js • parseAgendaServerItem dan vercel.json | Detail agenda dibaca dari teks. Tautan Warta memakai fragmen dan situs dilayani secara statis. | Tanggal terstruktur dan halaman detail dengan metadata pada respons pertama. |

> **Dampak** • Perubahan frontend saja tidak cukup. Aplikasi publik, API Apps Script, portal, data lama, mode demo dan aturan hosting perlu mengikuti keputusan wilayah yang sama.

## Alamat resmi dan jalur permintaan

| Alamat sasaran | Perilaku |
|---|---|
| apologetislamindonesia.org | Situs DPP. www menuju alamat utama. |
| jabodetabek.apologetislamindonesia.org | Situs DPW_JABO. Nama tampilan dan ID lama tetap. |
| Jalur /berita/kajian-akbar dan /agenda/seminar-kristologi | Contoh alamat konten di subdomain Jabodetabek. Pola serupa untuk /galeri, /program dan /halaman. |
| portal.apologetislamindonesia.org | Jalur /dpp atau /jabodetabek hanya pintasan. Server memeriksa sesi dan mandat sebelum membuka ruang kerja. |
| /donasi, /qris dan /rekening | Daftar dan detail per ID. Validasi tujuan dan versi. |
| /mualaf dan /jabo-mualaf | Kode pendek pada domain utama. Setelah rute resmi, cari satu kode aktif. Gunakan 302 dan no-store. |
| Subdomain DPW diikuti /portal | Arahkan ke portal pusat dengan petunjuk wilayah tanpa meneruskan token. |
| Subdomain yang tidak terdaftar | Tampilkan 404. Jangan menampilkan profil, formulir atau rekening pusat. |

### Rancangan layanan web

1. DNS dan sertifikat wildcard mengantar subdomain ke layanan web bersama. Domain utama dan portal dikonfigurasi tersendiri. Cadangkan www, portal, admin, api, media, cdn, mail, staging, verifikasi, siap dan public. Gunakan label huruf kecil, angka dan tanda hubung di bagian dalam.
2. Layanan web mencocokkan alamat persis dengan daftar domain aktif. Parameter lama pada domain utama dapat diarahkan ke alamat resmi setelah pemeriksaan. Parameter tidak dapat mengganti wilayah pada subdomain. Simulasi wilayah hanya pada lingkungan uji.
3. Lapisan server di hosting merender halaman detail dan meneruskan konteks situs yang terverifikasi ke Apps Script. Apps Script tetap memvalidasi kepemilikan data dan status layanan. Jalur langsung lama tidak boleh melewati aturan yang sama.
4. URL konten unik per wilayah dan jenis. Pertahankan #/warta dan #/verifikasi. Jika URL konten berubah, alihkan alamat lama secara permanen tanpa rantai. Kode pendek tetap mengacu ke ID objek dan membuka URL terkini. Kode tidak dikenal menghasilkan 404.

**Pilihan hosting** • Uji Cloudflare Workers dengan Static Assets, lalu bandingkan dengan Vercel. Netlify dan cPanel yang tersedia dapat menjadi pembanding tambahan. Bab 07 memuat batas biaya, skenario uji, dan syarat pemilihan. Hosting produksi masih terbuka.

## Pemisahan akses dan sakelar fitur

Setiap permintaan memeriksa sesi, identitas orang, mandat jabatan aktif, wilayah, operasi dan pemilik rekaman. Server menolak gabungan hak, persetujuan sendiri dan konteks yang kedaluwarsa. Pemilih wilayah tidak menambah hak. Pilihan semua wilayah hanya untuk laporan yang diizinkan.

Untuk [Google Sign-In](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token), gunakan pustaka tepercaya di server. Verifikasi asal permintaan, cegah CSRF dan periksa tanda tangan, penerbit, penerima serta kedaluwarsa token. Tautkan identitas Google melalui penerbit dan atribut **sub** yang unik. Untuk [kata sandi](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html), gunakan penyimpanan hash adaptif dengan salt melalui layanan tepercaya. Terbitkan sesi SIAP hanya setelah seluruh pemeriksaan berhasil.

### Urutan keputusan untuk layanan publik

| Kondisi | Hasil yang berlaku |
|---|---|
| Organisasi dibekukan atau alamat tidak dikenal | Tidak ada pembacaan layanan lokal atau pengiriman data baru. |
| Situs mati atau sedang dirawat | Hanya pemberitahuan yang sesuai. Draf membutuhkan pratinjau privat. |
| DPP melarang fitur | Pilihan lokal tidak dapat mengaktifkannya. Portal menampilkan alasan. |
| DPP mengizinkan dan DPW memilih nonaktif | Menu, tautan langsung dan pengiriman API layanan itu ditutup. |
| DPW memilih Ikuti DPP | Gunakan nilai nasional yang terverifikasi. Saat konfigurasi gagal dibaca, hentikan layanan terkait. |
| Fitur aktif dan syarat operasional terpenuhi | Periksa status objek, jadwal, audiens, izin dan kapasitas saat transaksi. |

**Tampilan dan layanan berbeda.** Menyembunyikan sorotan agenda di beranda masih mengizinkan tautan langsung jika kanal agenda aktif. Mematikan kanal agenda menutup detail dan RSVP. Untuk konten gabungan, periksa juga izin situs penyelenggara saat mendaftar.

### Kendali yang harus dipertahankan

Profil, peta, Warta, Agenda, KTA, donasi, transparansi, konsultasi, advokasi, verifikasi dan kontak tetap terpisah. Menu Infaq tampil jika salah satu dari donasi atau transparansi aktif. Verifikasi tetap mati secara bawaan. KTA menerima berkas hanya bila sakelar aktif dan status BUKA. PENDING dan TUTUP menampilkan pesan tanpa menerima unggahan.

**Lokasi usulan** • DPP menetapkan izin kanal di Jaringan Wilayah → Hak Akses & Modul. DPW memilih fitur di Website Publik → Pengaturan Modul. Penutupan kanal donasi publik tidak menghentikan pembukuan lokal.

## Model data dan kepemilikan

Nama berikut adalah kelompok data logis yang diusulkan. Pemetaan sementara ke Sheets menunggu inventaris. Tabel lama dipertahankan bila sudah memenuhi kebutuhan.

| Kelompok | Isi minimal dan hubungan |
|---|---|
| Wilayah, Domain, Cakupan | ID tetap, jenis, induk opsional, kode, zona waktu, status organisasi, portal, situs, alamat unik, kode administratif dan rentang berlaku. Satu wilayah dapat memiliki beberapa cakupan. |
| Pengajuan, Persetujuan, Mandat | Satu ID orang dengan beberapa mandat. Tiap mandat mengikat jabatan, wilayah, masa tugas, status dan versi keputusan. Simpan bukti, pengaju, pengesah serta pelaksana. |
| Kebijakan, PilihanFitur, Tema | Wilayah, kunci, nilai nasional, izin, pilihan lokal dan versi aktif. Tema merujuk aset logo, palet, font, pratinjau dan persetujuan awal. |
| Halaman, TataLetak, Modul | Pemilik, halaman, urutan, jenis, sumber, konfigurasi dan versi. Referensi ke objek bisnis hanya memakai ID. |
| Konten, Revisi, Acara | ID stabil, pemilik, jenis, alamat, audiens, versi terbit, jadwal dan penulis. Acara menambah penyelenggara, waktu, tempat, kuota dan batas masuk. |
| Media, Pemakaian, AlihAlamat | Pemilik, izin, lokasi berkas, deskripsi, varian, daftar pemakai dan jalur lama ke objek permanen. |
| SumberDana, Rekening, Program | Sumber dan rekening terikat ID wilayah. Program lokal hanya boleh memilih rekening atau QRIS aktif milik wilayahnya. Jurnal menyimpan sumber, rekening, versi tujuan dan kantong. |
| Distribusi, Audit, Operasi | Penerbit, konten asal, wilayah tujuan, waktu, status proses, ID permintaan, pelaksana dan perubahan tersamarkan. |

### Aturan integritas

Cakupan aktif yang berbenturan harus diselesaikan DPP sebelum aktivasi. Simpan perubahan batas wilayah dengan tanggal berlaku. Jangan pindahkan anggota, dokumen atau saldo lama secara otomatis. Jenis induk dan anak memberi ruang bagi DPD/DPC di masa depan.

Pertahankan format NIA nasional serta urutan surat per wilayah dan jenis sesuai ketentuan penomoran nasional yang berlaku. Gunakan penguncian saat alokasi nomor dan cek ulang sebelum menyimpan. Mengganti nama atau subdomain tidak menomori ulang arsip.

## Integrasi dan konsistensi transaksi

Nama operasi lama di bawah menjadi titik integrasi. Operasi baru bersifat usulan. Seluruh perubahan menyertakan identitas permintaan, wilayah terverifikasi dan versi yang diharapkan bila mengubah rekaman.

| Alur | Kontrak yang diperlukan |
|---|---|
| Daftar dan aktivasi wilayah | registerNewWilayah membuat draf. Usulan ajukan, putuskan, aktifkan, bekukan dan pulihkan mengikat versi keputusan. Perubahan substansial membatalkan persetujuan lama. |
| Baca situs | getPublicContent, getPublicAgenda dan getPublicCauses mengembalikan data publik sesuai situs, penerbit dan asal. Detail dapat diminta langsung dengan alamat meskipun tidak ada di daftar terbaru. |
| Simpan dan terbitkan | savePublicContent menyimpan revisi. Perintah terbit memeriksa peran, versi, jadwal, audiens dan persetujuan. Konflik penyuntingan meminta pengguna membandingkan perubahan. |
| RSVP | recordPublicAgendaRsvp memeriksa acara, status, kapasitas dan tenggat di bawah penguncian. Pengulangan permintaan yang sama mengembalikan referensi awal. getPublicAgendaRsvps hanya untuk petugas berwenang. |
| Donasi lokal | Buat tautan berdasarkan ID tujuan yang disahkan. Periksa wilayah, program dan versi tujuan saat dibuka dan dikonfirmasi. Hentikan bila berubah atau nonaktif. Tanpa pengganti otomatis. |
| Kas dan KTA | Persetujuan kas lokal tetap di DPW. KTA mengikuti penetapan wilayah dan alur penerbitan nasional. |
| Distribusi nasional | Hubungkan konten asal ke wilayah tujuan. Catat berhasil atau gagal per wilayah. Pengulangan hanya memproses yang gagal tanpa duplikasi. Penarikan asal berlaku di semua situs. |

### Jika proses terputus

Simpan status menunggu, diproses, selesai atau gagal untuk operasi bertahap. Gunakan kunci permintaan unik, pemeriksaan ulang dan pemulihan langkah terakhir. Jangan menganggap penulisan beberapa lembar selesai bersamaan. Jika catatan persetujuan atau audit wajib gagal, tahan aktivasi sampai rekonsiliasi selesai.

> **Waktu** • Simpan waktu absolut dengan zona asal. Tampilkan label WIB, WITA atau WIT sesuai acara. Petugas dapat melihat antrean terbit yang terlambat dan mengulangnya tanpa menimpa penarikan.

## Privasi, kinerja dan pemulihan

### Publikasi yang dapat ditarik kembali

Hanya versi berstatus PUBLISHED, berlabel PUBLIC, dalam rentang waktu berlaku dan diizinkan situs yang boleh muncul di daftar, halaman detail, pencarian, peta situs dan gambar berbagi. Tautan pratinjau memerlukan sesi, tidak disimpan di cache publik dan tidak diindeks. Akses berkas privat diperiksa ulang saat dibuka.

Respons awal menyediakan judul, ringkasan, URL utama, gambar absolut, metadata Open Graph serta data terstruktur Article atau Event yang sesuai. Daftar tersimpan dibedakan menurut alamat, wilayah, jenis, versi dan kebijakan. Perubahan tema, penarikan, pembekuan dan koreksi harus membersihkan salinan di hosting serta aplikasi. Pratinjau yang sudah disalin pihak luar dapat tertinggal.

### Ketahanan layanan

- Pisahkan media publik dari dokumen internal. Periksa isi, ukuran, tipe, izin dan tujuan berkas. Jangan menerima skrip atau gaya bebas di editor. Gunakan autentikasi tambahan untuk akun berwenang tinggi.
- Batasi kiriman per layanan dan wilayah, disertai batas bersama. Pantau antrean, waktu respons, kegagalan publikasi dan pemakaian kuota. Jangan mencatat isi kasus, sandi, token atau nomor identitas dalam log.
- Ukur kapasitas awal. Bila beban percontohan berulang kali melampaui sasaran setelah optimasi, evaluasi pemindahan penyimpanan melalui antarmuka data yang sama. Lakukan pembandingan hasil baca sebelum keputusan migrasi.
- Cadangkan data serta referensi media per wilayah. Uji pemulihan terisolasi. Sasaran khusus jurnal, audit dan konten terdapat di bab 05. Uji kemampuan pemulihan sebelum memilih penyimpanan.

### Rujukan teknis

Validasi wilayah mengikuti [panduan OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html). Perencanaan kapasitas mengacu pada [kuota Apps Script](https://developers.google.com/apps-script/guides/services/quotas). Untuk opsi Vercel, periksa [persyaratan sertifikat wildcard](https://vercel.com/docs/domains/working-with-domains/add-a-domain). Pemeriksaan palet memakai [kontras minimum W3C](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html). Acuan pratinjau adalah [Open Graph](https://ogp.me/).

## Satu antrean dari pekerjaan yang sudah ada

Portal memiliki Kotak Masuk Tindakan di portal/workspaces/dashboard.js. Beberapa kartu sudah membuka rekaman terkait. Untuk anggota divisi, ringkasan program belum menunjukkan tugas pribadi. Rancangan **Tugas Saya** memakai data pekerjaan yang ada agar pengurus tidak perlu mengisi daftar tugas kedua.

### Apa yang dilakukan sistem

| Saat terjadi perubahan | Perilaku yang diharapkan |
|---|---|
| Penugasan baru | Tampilkan satu tugas per pekerjaan, tahapan, wilayah dan penerima yang sah. Tautan membuka objek yang tepat setelah pemeriksaan akses. |
| Berpindah tangan | Selesainya satu langkah memindahkan tanggung jawab ke petugas berikutnya. Pemilik lama melihat status Menunggu tanpa tombol keputusan yang usang. |
| Hasil perlu diperbaiki | Kembalikan ke pelaksana dengan catatan spesifik, isian terdahulu dan tenggat. Riwayat keputusan tetap terbaca. |
| Sinyal putus | Bedakan isian belum terkirim dari kiriman yang masih diperiksa. Pertahankan isian selama sesi aman. Periksa status kiriman sebelum mencoba lagi agar tidak ganda. Jangan menyimpan dokumen pribadi di perangkat bersama. |
| Sudah ditangani orang lain | Periksa versi terbaru saat tindakan dikirim. Sebutkan bahwa tugas sudah diproses, perbarui tampilan dan jangan mengulang tindakan. |
| Pergantian pejabat | Alihkan tugas menurut mandat. Untuk kas DPW, pengganti harus memiliki kewenangan lokal yang sah. Admin membantu akses tanpa mengambil keputusan keuangan. |

### Sedikit gangguan, informasi tetap cukup

- Tampilkan **Perlu saya kerjakan**, **Menunggu** dan **Selesai** dengan kata dan jumlah. Bila gagal memuat data, tawarkan “Coba lagi”. Tampilkan “Tidak ada tugas” hanya setelah data berhasil dimuat.
- Gabungkan pengingat biasa dalam satu ringkasan di portal. Prioritaskan perubahan mendesak dan hentikan pengingat setelah tugas selesai. Sembunyikan rincian kasus serta identitas pribadi dalam pratinjau notifikasi.
- Pakai istilah sehari-hari, teks isi minimal 16 piksel dan area sentuh minimal 44 × 44 piksel. Sediakan bantuan singkat dekat isian. Keputusan berisiko menampilkan objek, dampak, serta pilihan batal sebelum dikonfirmasi.

## Menjaga satu hasil untuk satu permintaan

### Sebelum menyimpan

Validasi bentuk dan panjang data, nilai pilihan, tanggal, nominal rupiah bulat positif dan relasi antarobjek di server. Cari pemilik sebenarnya. Periksa status akun, situs, objek dan versi di dalam bagian proses yang dikunci. Tolak perubahan basi dengan penjelasan yang dapat ditindaklanjuti.

### Saat menyimpan

1. Hubungkan referensi unik dengan operasi, wilayah, pemohon atau sesi pengajuan dan ringkasan muatan. Referensi sama dengan isi berbeda harus ditolak. Referensi sama dan isi sama mengembalikan status lama.
2. Catat niat kerja secara tahan lama sebelum efek pertama. Simpan nomor urut lengkap dengan cakupan penerbit, seri dan periode. Kunci singkat melindungi pemeriksaan serta pencatatan. Jangan memegang kunci selama unggah atau menunggu jaringan.
3. Simpan ID operasi pada semua baris terkait. Catat langkah yang sudah selesai, hasil dan audit. Periksa jumlah, nilai dan pemilik sebelum memberi tanda berhasil. Kegagalan sebagian masuk antrean pemulihan.
4. Jika ada dua referensi berbeda tetapi bukti transfer tampak sama, tahan untuk pemeriksaan bendahara. Jangan menggabungkan dua donasi hanya karena nominalnya sama.

### Setelah terputus

Tampilkan status dengan pemeriksaan hak setara saat pengiriman. Ulangi hanya langkah yang belum terjadi. Batasi percobaan dan beri jeda. Jika meragukan, hentikan proses dan tampilkan tugas rekonsiliasi. Koreksi kas menggunakan jurnal pembalik yang disahkan dan ditautkan ke transaksi asal.

> **Batas teknologi** • Jangan bergantung pada cache atau kunci sementara untuk membuktikan transaksi selesai. Bila penyimpanan awal gagal memenuhi sasaran keselamatan, tunda operasi terkait sampai ada penyimpanan yang teruji.

## Integritas kode dan kesesuaian antarmuka

| Titik kendali | Bukti sebelum menerima perubahan |
|---|---|
| Kontrak layanan | Catat operasi, versi, peran, wilayah, masukan, keluaran minimum, kode kesalahan dan aturan pengulangan di docs/API_CONTRACT.md. Sediakan contoh sintetis berhasil dan gagal. |
| Aturan bersama | Satu sumber kebijakan di server. Uji perilaku identik untuk publik, portal, mode demo, simulasi Apps Script dan lingkungan uji terhubung. Bedakan respons kosong dari layanan gagal. |
| Perubahan data | Inventaris kolom dan versi skema. Hentikan bila kolom wajib hilang. Simulasikan migrasi dua kali dan bandingkan ID, jumlah, total, relasi dan izin. |
| Kualitas perubahan | Pisahkan perubahan kecil per kebutuhan. Kaitkan ID K, risiko S, kontrol UX dan SEC serta bukti uji. Peninjau kedua memeriksa otorisasi, efek samping, data pribadi dan prosedur pemulihan. |
| Hasil distribusi | Bangun ulang dari sumber, jangan sunting berkas gabungan secara manual. Cocokkan versi frontend, Apps Script, konfigurasi dan cache. Periksa dependensi, rahasia dan perubahan tidak terkait. |
| Penerimaan | Jalankan regresi lama serta skenario baru pada versi kandidat yang sama. Arsipkan bukti tersamarkan, peninjau, tanggal serta cara kembali ke versi stabil. |

### Perilaku saat gagal

Akses ditolak, data tidak ditemukan, konflik versi, formulir tidak valid, batas permintaan dan layanan tidak tersedia harus dapat dibedakan secara internal. Pesan publik tidak membocorkan keberadaan kasus privat. Sertakan rujukan bantuan yang aman. Jangan mengirim ulang transaksi otomatis tanpa pemeriksaan status.

## Backend modular dengan satu jalur akses

**K41** • Usulan awal memakai satu backend yang dapat dirilis sebagai satu kesatuan. Setiap modul memiliki aturan, data dan pengujian sendiri. Bagian publik dan portal memanggil API berversi melalui kontrak yang sama, dengan izin dan bentuk respons yang dibedakan. Hindari ketergantungan antarmuka pada tabel, SDK penyedia atau alamat penyimpanan privat.

| Modul | Batas tanggung jawab |
|---|---|
| Identitas dan organisasi | Login, sesi, orang, wilayah, jabatan, mandat aktif dan pemeriksaan kewenangan per tindakan. |
| Anggota dan sekretariat | NIA, KTA, persuratan, periode, mutasi, tugas, pengesahan dan pencabutan. |
| Publikasi dan layanan | CMS, tema, media, berita, agenda, pendaftaran, tautan, verifikasi dan tiket. |
| Keuangan wilayah | Tujuan dana, donasi, penjurnalan, rekonsiliasi, anggaran, aset dan tutup buku. |
| Operasi bersama | Kebijakan fitur, audit, antrean pengiriman, pemantauan, pelaporan, ekspor dan pemulihan. |

### Kontrak yang stabil

Setiap permintaan membawa versi kontrak, identitas permintaan dan konteks tindakan. Untuk perubahan, periksa sesi, mandat, versi objek, wilayah, status layanan, isian yang diizinkan dan kunci pengulangan. Penolakan memberi kode galat dan langkah aman berikutnya tanpa detail internal. Sediakan batas ukuran, paginasi, waktu tunggu dan pengulangan terbatas.

Pengiriman email, pembuatan dokumen dan pembaruan indeks mengikuti hasil transaksi melalui antrean persisten. Catat kejadian yang harus dikirim bersama perubahan utama. Pekerja mengirim sekali secara logis, mengenali pengulangan dan memisahkan kegagalan untuk diperiksa.

> Aplikasi lokal dan akun demo tetap dipakai. Adaptor menghubungkan kontrak dengan penyimpanan saat ini. Sebelum menggantinya, buktikan perilaku yang sama pada pengujian kontrak.

## Jalur menuju PostgreSQL

| Lapisan | Pengembangan gratis | Arah setelah evaluasi |
|---|---|---|
| Antarmuka | Pertahankan frontend, Tailwind dan alat Node lokal yang ada. | Aset statis, halaman berbagi dan API terpisah secara logis. |
| Proses | Apps Script dan simulasi lokal sesuai lingkungan saat ini. | Backend modular. GAS dapat membantu dokumen, surat elektronik dan otomasi terpilih. |
| Catatan resmi | Sheets pada modul lama atau data sintetis lokal. | PostgreSQL untuk modul yang lulus migrasi. Sheets menjadi keluaran laporan satu arah. |
| Berkas | Referensi media dan Drive yang sudah ada. | Penyimpanan objek berizin, Drive opsional untuk arsip. Metadata dan hak ada di sistem utama. |

### Batas data nasional dan wilayah

Gunakan satu basis data bersama sebagai usulan awal. Setiap entitas wilayah memiliki **wilayah_id** yang wajib. Pisahkan referensi nasional secara eksplisit. Gunakan relasi gabungan wilayah dan ID untuk mencegah pencampuran data. Kunci unik menjaga NIA, alamat situs, alias dan referensi transaksi sesuai cakupannya.

Pada target PostgreSQL, gunakan [kebijakan akses per baris](https://www.postgresql.org/docs/current/ddl-rowsecurity.html) dengan penolakan bawaan. Akun aplikasi tidak memiliki tabel atau hak BYPASSRLS. Pisahkan akun migrasi. Tetapkan konteks dari sesi tervalidasi untuk satu transaksi dan uji pergantian wilayah saat koneksi digunakan ulang. Akses laporan DPP memerlukan izin serta bentuk data tersendiri.

Jalankan perubahan saldo, validasi, jurnal dan jejak persetujuan dalam [transaksi](https://www.postgresql.org/docs/current/tutorial-transactions.html). Tolak perubahan bila periode ditutup atau audit gagal. Terapkan penguncian terarah dan batas unik di penyimpanan.

### Tugas kesehatan referensi publik (V37)

Pada tahap GAS, `Sheet_PublicHealthTasks` menyimpan satu temuan per tenant dengan `issue_key` deterministik, jenis, referensi target, judul, status `OPEN | IN_PROGRESS | RESOLVED`, pemilik, cap waktu pemeriksaan, catatan pemulihan, dan aktor perubahan. Tugas memakai penguncian skrip, pemilik wajib aktif di tenant yang sama, dan audit ulang menutup tugas hanya setelah temuan tidak lagi muncul. Saat dipindahkan ke PostgreSQL, gunakan unique partial index per `(wilayah_id, issue_key)` untuk tugas yang belum resolved dan audit perubahan dalam transaksi.

> Sesudah migrasi modul, uji layanan utama saat GAS tidak tersedia. Tunda keluaran tambahan dengan status jelas. Sebelum migrasi, tandai fungsi yang masih bergantung pada GAS.

## Portabilitas, migrasi dan pembatalan

**K40, K42 dan K56** • Tim data membuat inventaris tabel, kolom, pemilik, volume, sensitivitas, kunci, zona waktu, formula, tautan dan berkas. Tandai data yatim, ganda, ambigu atau tanpa wilayah. Karantina dengan daftar koreksi dan persetujuan pemilik proses.

### Isi paket keluar

- CSV UTF-8 dan JSON beserta kamus data, versi skema, ID stabil, daftar relasi, waktu ekspor serta batas perubahan terakhir. Perlakukan isi kiriman pengguna sebagai teks dalam lembar kerja.
- Daftar berkas dan salinan yang berizin, ukuran, nilai pemeriksa integritas, pemilik, referensi sumber dan tujuan. Sertakan riwayat versi, keputusan, izin dan status tautan.
- Simpan paket secara terlindungi, catat penerima dan masa akses. Pisahkan pemulihan identitas. Keluarkan sandi, kunci layanan, sesi dan token dari paket pertukaran.

### Pindahkan per modul

1. Uji skema dan konversi pada salinan sintetis. Jalankan dua kali dengan hasil identik. Mulai dari referensi dan konten, lanjutkan ke layanan, keanggotaan dan keuangan setelah prasyaratnya terbukti.
2. Bandingkan hasil baca pada sumber dan tujuan. Periksa jumlah, ID, izin lintas unit, relasi, tautan, berkas, jurnal dan saldo. Selisih yang belum dijelaskan menahan perpindahan.
3. Setelah izin tersendiri, hentikan penulisan sebentar. Salin perubahan terakhir, cocokkan hasil dan alihkan satu penulis resmi. Jadikan sumber lama hanya baca. Catat versi dan titik peralihan.
4. Bila gagal, tahan penulisan, amankan perubahan baru, terapkan kembali selisih sah di sumber pemulihan dan cocokkan ulang. Minta persetujuan pemilik sebelum membuka. Simpan bukti sebelum mengakhiri penyimpanan lama.

> Satu sumber resmi per modul sepanjang transisi. Larang penyuntingan paralel di laporan Sheets. Pemulihan lengkap wajib dibuktikan pada lingkungan terpisah sebelum data nyata dipindah.

## Urutan pencatatan dan pemulihan

**V05** • Pisahkan konfirmasi, persetujuan dan pembukuan. Satu operasi terdiri atas langkah bernomor. Simpan ID, jenis, wilayah, referensi sumber, ringkasan masukan, versi, pelaku, status setiap langkah, waktu dan hasil. Nomor pengulangan mengacu ke operasi yang sama.

| Keadaan | Tindakan setelah gangguan |
|---|---|
| Diterima | Validasi ulang pemilik, versi tujuan, masa berlaku dan permintaan sebelumnya. Cadangkan referensi unik sebelum membuat efek. |
| Diproses | Catat hasil setiap langkah. Periksa ID operasi dan dampak yang telah tersimpan sebelum mencoba ulang. Jangan menambah baris atas dugaan. |
| Menunggu rekonsiliasi | Bila bukti, jurnal atau jejak tidak lengkap, blokir status final. Kirim tugas ke Bendahara dan peninjau. Pertahankan rekaman yang sudah ada untuk dicocokkan. |
| Selesai | Status hanya efektif setelah jumlah, baris jurnal, bukti, izin dan audit cocok. Berikan kembali referensi awal untuk permintaan identik. |
| Ditolak atau dikoreksi | Simpan alasan tanpa efek baru. Bila sudah final gunakan pembalik tertaut dan keputusan koreksi. Jangan menimpa angka historis. |

### Dua jalur penyimpanan

Pada Sheets, gunakan satu penulis per alur, pembatasan perubahan manual dan catatan operasi tahan lama. [Pembaruan batch](https://developers.google.com/workspace/sheets/api/guides/batch) dapat menggabungkan subpermintaan dalam satu permintaan yang didukung. Perlakukan perubahan antarberkas, pengiriman pesan serta layanan lain sebagai langkah terpisah yang harus dipulihkan.

Pada target PostgreSQL, catat operasi, pengesahan, jurnal dan audit beserta antrean keluar dalam transaksi yang sama bila ada di satu basis data. Kirim pesan sesudah komit. Jika status pihak luar belum pasti, periksa dahulu sebelum mengirim ulang.

> Uji kegagalan di tiap batas langkah. Satu keberhasilan antarmuka harus dapat ditelusuri ke satu hasil bisnis yang sah. Tahan fungsi bila penyimpanan belum dapat menjaminnya.

## Kamus data dan aturan bersama

**V04** • Kamus berikut mendefinisikan model logis untuk data uji dan rancangan target. Tim data memetakan kolom lama, konversi serta pengecualian sebelum migrasi. Nama fisik mengikuti hasil inventaris. Kelompok dengan dua nama dipisahkan menjadi tabel induk dan riwayat atau rincian.

| Konvensi | Batas yang harus diuji |
|---|---|
| Kunci utama | Setiap entitas baru memiliki ID stabil bertipe UUID. Pertahankan nomor resmi lama sebagai teks dan tabel padanan unik sistem asal, tipe dan ID lama. |
| Rujukan | Nama entitas pada kolom merujuk FK bertipe ID. Unit berarti wilayah_id. Gunakan pasangan unit dan ID untuk relasi lokal. Rujukan lintas unit harus melalui hubungan yang disahkan. |
| Nilai dan waktu | Rupiah berupa bilangan bulat 64 bit tanpa pecahan. Kuota, urut dan versi bilangan bulat. Waktu bertipe timestamp dengan zona, simpan zona asal. Periode mencakup awal dan mengecualikan akhir. |
| Isian lain | Tanda ? berarti boleh kosong. Kode, nama dan nomor berupa teks terbatas. Status, jenis dan kelas memakai daftar nilai sesuai alur. Penanda tahan berupa boolean. Berkas memakai ID objek privat atau publik. |
| Riwayat | Catat pembuat, waktu pembuatan, pengubah, waktu perubahan dan versi. Periksa versi yang diharapkan sebelum menulis. Jangan menghapus berantai arsip resmi, bukti atau jurnal final. |
| Pemeriksaan | Tolak nilai negatif yang tidak sah, kolom asing, rujukan yatim, kepemilikan silang dan duplikasi. Karantina kegagalan impor dengan nomor baris dan alasan aman. |

> Periksa hak sebelum kueri, saat mutasi dan saat ekspor. Kelas akses dan aturan akhir masa simpan ada di bab 05. Pada Sheets, buktikan kontrol setara melalui simulasi dan rekonsiliasi. Pada PostgreSQL gunakan batas data serta kebijakan akses yang diuji.

## Kamus data • Identitas dan kewenangan

Identitas • K01, K05, K06, K18, K43–K45

| Kelompok | Kolom inti | Aturan penerimaan |
| --- | --- | --- |
| Orang | id, nia?, nama, status | NIA nasional unik saat terisi. Gabungkan lewat alias ID lama, simpan bukti. |
| Akun | orang, username, status | Orang unik, username kanonis unik. Satu akun per orang, cabut sesi saat status berubah. |
| Identitas masuk | akun, penerbit, subjek, disahkan_pada? | Pasangan penerbit dan subjek unik. Persetujuan eksplisit. Jangan pakai email sebagai kunci orang. |
| Sesi | akun, mandat?, batas, dicabut_pada? | Masa akses dibatasi mandat. Simpan rujukan aman, tanpa rahasia di ekspor. |
| Wilayah dan cakupan | induk?, kode, domain, area, awal, akhir? | Kode dan host unik. Pisahkan riwayat area. Tahan irisan aktif tanpa keputusan. |
| Keanggotaan | orang, unit, awal, akhir?, status | Tidak ada dua keanggotaan utama aktif. Riwayat tetap saat mutasi. |
| KTA | orang, unit, nomor, versi, akhir, status | Rujuk NIA nasional. Penerbitan ulang mencabut versi lama. |
| Periode dan mandat | unit, periode, orang, jabatan, awal, akhir | Periode organisasi dan periode buku terpisah. Mandat hanya dalam masa periode. |
| SK dan persetujuan | mandat, nomor_sk, versi, pengaju, pengesah, pelaksana | Nomor SK dapat mencakup beberapa mandat. Simpan baris pengesahan per versi dan orang. |

> Periksa tipe dan kunci umum pada awal kamus. Simpan riwayat akses, keputusan dan koreksi. Uji data contoh sah serta penolakan pada wilayah pembanding.

## Kamus data • Transaksi dan pembukuan

Keuangan • K14, K24–K26, K46–K49

| Kelompok | Kolom inti | Aturan penerimaan |
| --- | --- | --- |
| Tujuan dana | unit, penerima, tipe, versi, status | Versi mengikat penerima dan rekening atau QRIS. Perubahan memerlukan keputusan baru. |
| Program dan penempatan | program, tujuan, versi, batas?, kantong | Relasi banyak ke banyak dalam satu unit. Simpan masa berlaku dan sumber. |
| Konfirmasi | penempatan, versi, operasi, bruto, status | Unik per operasi. Tahan bila versi atau penerima berubah. Belum menambah saldo. |
| Mutasi | unit, rekening, ref_bank, bruto, biaya, bersih | Unik per rekening dan referensi. Dalam model biaya dipotong, bruto sama dengan bersih ditambah biaya. |
| Penerimaan | unit, penempatan?, konfirmasi?, bukti, nilai | Boleh tanpa formulir. Tahan sisa ambigu. |
| Alokasi | mutasi, penerimaan, nilai, status | Kaitkan kedua sisi lewat beberapa baris. Nilai positif dan total tidak melebihi sisa. |
| Periode buku | unit, awal, akhir, status, versi | Rentang aktif tak tumpang tindih. Saldo awal mengacu pada berita acara atau akhir sebelumnya. |
| Jurnal dan baris | operasi, periode, asal?, akun_buku, kantong, debit, kredit | Satu efek per operasi dan jenis. Minimal dua baris final, jumlah seimbang. Koreksi tertaut. |
| Transfer internal | unit_asal, unit_tujuan, nilai, status, ref | Referensi bersama unik. Dua jurnal wilayah. Eliminasi hanya setelah kedua pihak cocok. |
| Anggaran dan aset | unit, program?, versi, nilai, pemilik, bukti | Inventaris dengan ID terpisah. Simpan pinjaman, penerima, kondisi dan berita acara. |

> Periksa tipe dan kunci umum pada awal kamus. Simpan riwayat akses, keputusan dan koreksi. Uji data contoh sah serta penolakan pada wilayah pembanding.

## Kamus data • Publikasi dan operasi

Layanan • K08–K10, K16, K27, K28, K39–K41

| Kelompok | Kolom inti | Aturan penerimaan |
| --- | --- | --- |
| Modul dan tema | unit, jenis, versi, urut, sumber, status | Pisahkan versi draf, terbit dan kebijakan kunci. Periksa izin saat materialisasi. |
| Konten dan versi | unit, objek, versi, slug, pemilik, awal, akhir? | Unik unit, jenis dan slug. ID objek tetap. Penanggung jawab wajib saat terbit. |
| Media dan pemakaian | media, versi_konten, tujuan, kanal, izin | Izin per pemakaian. Cegah hapus saat dirujuk. Cabut penggunaan ketika izin berakhir. |
| Alias | kode, objek, unit, akhir?, status | Kode kanonis unik nasional, tidak dipakai kembali. Tujuan resmi berdasarkan ID. |
| Agenda dan RSVP | acara, peserta, kuota, urut, batas?, status | Satu pendaftaran aktif per peserta dan acara. Reservasi kursi menghitung tawaran aktif. |
| Tiket dan bukti | unit, petugas?, kelas, status, rujukan | Pisahkan isi dari identitas. Nomor tiket bukan kredensial. Berkas selalu privat. |
| Operasi dan langkah | unit, aksi, ref, ringkasan, urut, hasil | Unik pada lingkup aksi, unit, pemohon dan referensi. Nomor langkah unik per operasi. |
| Audit dan antrean | operasi, pelaku, mandat, objek, versi, waktu | Jejak perubahan terlindungi. Antrean terpisah, satu pengiriman logis per tujuan dan versi. |
| Retensi | kelas, tujuan, pemicu, batas, tahan, dasar | Batas simpan dan keputusan penahanan wajib diperiksa sebelum pemusnahan. |

> Periksa tipe dan kunci umum pada awal kamus. Simpan riwayat akses, keputusan dan koreksi. Uji data contoh sah serta penolakan pada wilayah pembanding.

## Spesifikasi fisik dan kompatibilitas

**F11–F15** • Kamus konseptual bab ini memberi nama dan aturan bisnis. Pada Tahap 02, inventarisasi tiap kolom dari salinan lokal yang diizinkan. Jangan menandai skema siap saat pemetaan masih berupa contoh.

| Artefak | Isi minimum sebelum modul terkait dibuat atau dipindahkan |
|---|---|
| Daftar kolom | Versi, unit, pemilik, tabel, kolom, tipe, batas, wajib atau kosong, bawaan, kunci, indeks, relasi, hak baca dan tulis, sensitivitas, retensi, sumber, transformasi dan pengujian. |
| Contoh target | Alokasi memiliki ID stabil, unit, mutasi, penerimaan dan nilai rupiah positif tanpa pecahan. Validasi kedua rujukan pada unit yang sama. Uji indeks per unit dan mutasi serta unit dan penerimaan. |
| Perubahan skema | Tambah struktur kompatibel, isi ulang secara aman, bandingkan hitungan dan saldo, pindahkan pembaca lalu penulis tunggal. Hentikan versi lama setelah bukti pemulihan dan tidak ada pemakai tersisa. |
| Kontrak API | Catat versi, operasi, pemilik, izin, konteks unit, bentuk permintaan dan hasil, batas, ID operasi serta ID permintaan. Respons aman membedakan berhasil, data salah, sesi berakhir, ditolak, konflik, kuota dan gangguan sementara. |
| Dua penulis | Periksa versi dan izin terkini saat simpan. Perubahan kedua yang usang menerima konflik beserta cara memuat ulang dan membandingkan draf yang masih berhak dilihat. |

**Siklus data** • Tarik publikasi, nonaktifkan akses, arsipkan bukti dan musnahkan menurut kewenangan masing-masing. Periksa rujukan, jadwal retensi dan penahanan hukum. Catat keputusan, versi, salinan dan hasil pemusnahan tanpa menyimpan kembali isi yang dihapus.

## Antrean, salinan sementara dan beban besar

**F16–F18** • Ukur dengan data sintetis dahulu. Sahkan nilai batas berdasarkan kebutuhan layanan dan hasil uji. Catat angka yang dipilih beserta alasannya sebelum menerima modul.

### Pekerjaan latar

Simpan ID operasi, jenis efek, unit, versi, pemilik, waktu mulai, tenggat pengambilan, jumlah usaha, waktu berikut dan hasil. Periksa hak serta status objek lagi saat dijalankan. Batasi percobaan dan naikkan jeda. Setelah batas, pindahkan ke antrean manual. Untuk hasil kirim yang tidak diketahui, periksa penyedia atau minta keputusan petugas sebelum mengirim kembali. Catat siapa memulihkan dan hubungkan ke operasi asli.

### Salinan publik

Kunci salinan mencakup host tervalidasi, unit, jalur, variasi publik dan versi. Tetapkan masa simpan per jenis. Batalkan salinan saat publikasi berubah, izin dicabut atau unit dibekukan. Periksa dari server asal, CDN, browser dan pratinjau. Materi privat, draf, sesi, unduhan dan instruksi dana yang harus selalu mutakhir dikecualikan dari cache bersama. Jika status tujuan tidak dapat diperiksa, tahan instruksi.

### Daftar dan ekspor

Saring unit dan hak sebelum menghitung, mengurutkan atau membagi halaman. Gunakan urutan stabil dengan ID pembeda. Uji perubahan data saat pemuatan dan gunakan titik potong konsisten untuk ekspor. Proses bertahap, periksa ulang hak saat unduh dan hapus berkas sementara saat kedaluwarsa.

> **Bukti** • Lampirkan data uji, ukuran indeks, rencana kueri, persentil waktu, penggunaan memori dan kuota, jumlah gagal, duplikat, kehilangan baris dan kecocokan saldo. Hentikan perluasan bila angka belum memenuhi batas yang disepakati.
