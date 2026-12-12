# DESIGN.md - SIAP APII Enterprise v3.5.0 (Sistem Desain Field Notes)

Dokumen ini adalah acuan visual dan interaksi resmi untuk **SIAP APII** (Sistem Informasi Administrasi Pengurus Apologet Islam Indonesia), mencakup **Layanan Publik** (`public/`) dan **Portal Pengurus** (`portal/`), menggunakan bahasa visual **Field Notes**: sampul Kraft, kertas krim bergaris dan dot-grid arsitek, tinta pekat, sudut kertas tegas `0px`, dan aksen oranye stempel.

---

## 1. Prinsip Desain & Dials

- **Karakter:** Administrasi kelembagaan Islam yang tenang, taktil, tegas, dan berintegritas seperti buku catatan lapangan resmi yayasan.
- **Dials:** `ENERGY 2 / RHYTHM 2 (publik) & 1 (portal) / MOTION 1`
  1. **Kertas, bukan kaca.** Permukaan utama memakai kertas krim `#FAF6EC` dan sampul Kraft `#C49A6C`, tanpa glassmorphism (`backdrop-filter`), tanpa gradien neon, dan tanpa bayangan blur lembut ala template SaaS.
  2. **Sudut tegas.** Kartu, tombol, tab, input, dan panel modal bersudut `0px`. Radius hanya dipakai pada lencana stempel (`3px`) dan pill indikator (`999px`), serta kartu cetak KTA CR80 (`3.18mm`).
  3. **Tinta di atas kertas.** Kontras tinggi adalah identitas utama: tinta `#1B1712` di atas kertas `#FAF6EC` (`16,52:1` AAA). Warna aksen oranye stempel `#9A3412` digunakan hemat untuk aksi utama, penanda aktif, dan ring fokus.
  4. **Ornamen punya fungsi.** Garis kiri `5px` pada kartu antrean, stempel miring `-2deg`, dan pita atas `4px` menandai status atau hierarki kerja nyata, bukan dekorasi acak.
  5. **Dua ruang kerja, satu keluarga.** Layanan Publik (`public/`, setara Mode Klien) memakai latar kertas bergaris buku tulis `28px`, sedangkan Portal Pengurus (`portal/`, setara Mode Pengembang `.dev-theme`) memakai dot-grid coklat arsitek `20px`.
  6. **Terang dan tenang.** Tema selalu terang (`color-scheme: light`), tanpa mode gelap paksa.

---

## 2. Token Warna (WCAG 2.1 AA/AAA Terverifikasi)

### 2.1 Merek & Permukaan

| Token | Nilai | Peran |
|---|---|---|
| `--kraft` | `#C49A6C` | Sampul Kraft: latar header dan footer publik serta topbar dan band kepala sidebar portal |
| `--kraft-deep` | `#A67C52` | Border ganda sampul (`3px double`), garis putus kartu catatan, border kode inline |
| `--paper` / `--bg` / `--card` / `--surface` | `#FAF6EC` | Kertas krim: latar halaman, kartu konten padat, formulir, dan panel modal |
| `--subtle` | `#F2ECDC` | Permukaan sekunder: input readonly, latar sidebar pengikat, kepala tabel |
| `--rule` / `--line` | `#DCD5C2` | Garis pemisah halus tabel dan daftar sub-item |
| `--rule-line` | `rgba(110, 151, 184, 0.36)` | Garis buku tulis biru transparan tiap `28px` (khusus latar `public/`) |
| `--dot-grid` | `rgba(166, 124, 82, 0.34)` | Titik grid arsitek coklat tiap `20px` (khusus latar `portal/`) |

### 2.2 Teks & Aksen

| Token | Nilai | Peran | Kontras di atas `--paper` |
|---|---|---|---|
| `--ink` / `--dark` | `#1B1712` | Tinta utama, border `1.5px`/`2px` kartu/tombol/modal, tombol gelap, tab aktif portal | `16,52:1` (AAA) |
| `--ink-soft` / `--muted` | `#4A4238` | Teks pendukung, label metadata, placeholder, teks bantu | `9,15:1` (AAA) |
| `--ink-kraft` | `#241A0E` | Teks utama di atas sampul Kraft `#C49A6C` | `6,66:1` (AA) |
| `--ink-kraft-soft` | `#3A2A18` | Teks pendukung di atas sampul Kraft `#C49A6C` | `5,37:1` (AA) |
| `--dark-hover` | `#312B23` | Hover tombol gelap tinta | `13,18:1` (AAA) |
| `--accent` / `--orange-text` / `--accent-ink` | `#9A3412` | Oranye stempel versi teks: CTA utama, tautan, aksen pita atas, ring fokus | `6,77:1` (AA / AAA besar) |
| `--accent-hover` | `#7C2D12` | Hover tombol utama | `8,95:1` (AAA) |
| `--accent-tint` | `#F8EAE2` | Latar tint aksen sangat lembut untuk penanda sorotan | Permukaan tint |
| `--orange` | `#E4572E` | Oranye stempel cerah: KHUSUS elemen non-teks (garis kiri toast `4px`, ornamen). Dilarang untuk teks kecil | Non-teks |
| `--sky` | `#6FA8C9` | Biru garis buku pekat: border info | Non-teks |
| `--sky-text` | `#1D5C85` | Teks biru aman kontras untuk status info | `6,79:1` (AA) |

### 2.3 Warna Status (Triplet Latar, Tinta, Border)

| Status | Latar | Tinta | Border |
|---|---|---|---|
| Sukses (`--ok-*`) | `#EAF3E0` | `#143D17` | `#1E6B2E` |
| Peringatan (`--warn-*`) | `#FCF1DF` | `#7A4B12` | `#A67C52` |
| Galat (`--err-*`) | `#FCEAEA` | `#9A2121` | `#B3261E` |
| Info (`--info-*`) | `#E7F2F5` | `#1D5C85` | `#6FA8C9` |

---

## 3. Tipografi

Dimuat dari Google Fonts dengan `display=swap`:

| Peran | Font | Bobot | Pemakaian |
|---|---|---|---|
| Display & antarmuka | **Jost** (`system-ui, sans-serif`) | 400, 500, 600, 700 | Judul, tombol, tab, label field, badge, kepala tabel, navigasi |
| Teks bacaan | **Source Serif 4** (`Georgia, serif`) | 400, 600 | Isi artikel warta, deskripsi panjang, ringkasan proker/maktabah |
| Mono & tabular | **IBM Plex Mono** (`ui-monospace, monospace`) | 400, 500, 600 | ID proyek, kode voucher BKM/BKK, NIA, angka tabular (`.tabular-nums`) |
| Catatan tangan | **Caveat** (`cursive`) | 500, 600 | Catatan pinggir / penanda kecil (`.hand`), hemat hanya sebagai aksen |
| Kaligrafi Arab (khusus APII) | **Amiri** (`serif`) | 400, 700 | Basmalah dan Piagam Syahadat |
| Surat dinas cetak A4 | **Times New Roman / Arial / Calibri** | 400, 700 | Khusus `#printable-a4-sheet` sesuai konfigurasi Master Settings |

Aturan pakai:
- Ukuran dasar `16px`, `line-height` bacaan `1.55`.
- Judul memakai `letter-spacing: 0.02em`. Label, badge, dan kepala tabel berkapital dengan tracking `0.04em` hingga `0.08em`.
- Teks tombol `13.5px` bobot 600; tab navigasi `13px` bobot 700; badge `11px` bobot 700 kapital.
- Input `16px` pada viewport ponsel (`< 768px`) untuk mencegah zoom otomatis iOS, dan `14px` mulai `768px`.

---

## 4. Bentuk, Border, Bayangan, dan Tata Letak

- **Radius:** `--radius-lg` / `--radius-md` = `0px` (kartu, tombol, tab, input, modal); `--radius-sm` = `3px` (lencana stempel `.fn-stamp-badge`); `--radius-pill` = `999px` (pill mode dan titik status).
- **Ketebalan border:** `1.5px solid var(--ink)` untuk kartu, tombol, input; `2px solid var(--ink)` untuk panel modal; `1.8px solid currentColor` untuk lencana stempel; `3px double var(--kraft-deep)` untuk tepi sampul Kraft; `1.5px dashed var(--kraft-deep)` untuk kotak catatan pinggir.
- **Bayangan offset keras (tanpa blur):**
  - Kartu datar: `none`.
  - Tombol aksi: `2px 2px 0 rgba(27, 23, 18, 0.14)`.
  - Modal dan toast melayang: `--shadow-float` = `4px 4px 0 rgba(27, 23, 18, 0.2)`.
- **Kurva transisi:** `cubic-bezier(0.22, 1, 0.36, 1)` berdurasi `150ms`. Semua animasi wajib mematuhi `@media (prefers-reduced-motion: reduce)`.
- **Breakpoint & Layout:** `360px`/`390px` (mobile), `640px`, `768px`, `960px`/`1024px`, `1280px`/`1440px`, `1919px+`. Sidebar desktop `260px` dapat diciutkan menjadi `76px` (`#btn-toggle-desktop-sidebar`). Tabel lebar dibungkus `.responsive-table-scroll` tanpa horizontal overflow halaman.

---

## 5. Pembedaan Dua Ruang Kerja & Isolasi Cetak

1. **Layanan Publik (`public/`):**
   - Header dan footer bersampul Kraft `#C49A6C` bertepi `3px double #A67C52` dengan teks tinta `#241A0E` / `#3A2A18`.
   - Latar kertas `#FAF6EC` bergaris buku tulis biru `28px` (`--rule-line`).
   - Kartu konten solid `#FAF6EC` dengan border `1.5px solid #1B1712` dan sudut `0px`.
2. **Portal Pengurus (`portal/`, kelas `.dev-theme`):**
   - Latar kertas `#FAF6EC` berpola dot-grid arsitek coklat `20px`.
   - Topbar bersampul Kraft `#C49A6C` dengan pita atas `4px solid #9A3412` dan border bawah `3px double #A67C52`.
   - Sidebar pengikat berlatar `#F2ECDC` dengan kepala/kaki `#C49A6C`; tombol workspace aktif memakai latar tinta `#1B1712` dan teks kertas `#FAF6EC`.
   - Lencana mode/otoritas memakai gaya stempel miring `-2deg`.
   - Kartu antrean tertunda di `#dashboard-action-inbox` memakai garis kiri `5px solid #9A3412` sebagai penanda tugas aktif.
3. **Isolasi Dokumen Cetak Resmi (`@media print` & pratinjau dokumen):**
   - `#printable-a4-sheet`, `#kta-print-surface`, `#kwitansi-print-surface`, `#syahadat-print-surface`, `#aset-qr-print-surface`, `.cr80-card`, dan `.stempel-badge` tetap terisolasi dengan latar putih `#FFFFFF` bersih, tanpa garis latar dan tanpa sampul Kraft saat dicetak.

---

## 6. Gerbang Aksesibilitas & Identitas Kelembagaan

1. **Tap Targets (R-03):** Setiap kontrol interaktif memenuhi `min-h-[44px]` (dan `min-w-[44px]` untuk tombol ikon).
2. **Keyboard & Fokus (R-32):** Ring fokus `:focus-visible` `3px solid #9A3412` (`outline-offset: 2px`) pada permukaan terang, dan `#FAF6EC` / `#FDE68A` di dalam wadah gelap `#1B1712` / `#9A3412`. Modal dan drawer ditutup dengan `Escape` (kecuali modal ganti sandi wajib).
3. **3-State UI (R-27):** Setiap workspace dan panel data menampilkan keadaan `loading`, `empty` (penyebab dan aksi lanjutan), dan `error` (tombol coba ulang).
4. **Higiene Salinan & Identitas (R-02, R-23, R-36):**
   - Nol karakter em-dash (`U+2014`), nol `alert()`/`prompt()`/`confirm()` browser, nol animasi berulang tanpa pemicu (`heartBeat` / `animate-ping`), nol gambar stok eksternal.
   - Cip merek `[SIAP] [APII]` dan `[Sistem Informasi Administrasi Pengurus] [Apologet Islam Indonesia]` tetap berbingkai tegas di header publik dan portal.
   - Kunci identitas DPP APII: Ketua Umum **Ustadz Dio Pratama**, alamat **Gedung Pusat Dakwah APII, Jl. Kramat Raya No. 45, Senen, Jakarta Pusat 10450**, email `sekretariat@apologetislamindonesia.org`.

## 7. Kit Taktil Meja Kerja Kantor (v3.5.1)
- **Kelas Utilitas Alat Tulis (`public/src.css` & `portal/src.css`):**
  - `.fn-pinned` / `.fn-pinned-brass` / `.fn-pinned-dual`: Paku meja kerja 3D (`border-radius: 999px`) dengan animasi jatuh sekali pakai (`fnPinDrop`) dan ayunan pivot halus saat hover.
  - `.fn-taped` / `.fn-taped-corners`: Strip lakban/masking tape semi-transparan berujung robek tangan (`clip-path`) dengan animasi tempel sekali pakai (`fnTapeStick`) dan angkat halus saat hover.
  - `.fn-stapled`: Sepasang kawat staples logam miring `-34deg` di pojok kiri atas dengan efek kipas tumpukan kertas saat hover.
  - `.fn-glued`: Efek kertas menempel dengan lipatan sudut kanan bawah (*dog-ear peel*) yang terbuka sedikit saat hover.
  - `.fn-paperclip`: Klip kawat baja ganda di tepi kanan atas yang bergeser ringan saat hover.
  - `.fn-clipboard`: Penjepit papan jalan kantor di tepi atas tengah (kartu login portal & formulir pendaftaran publik).
  - **Mikro-interaksi tombol & stempel:** `.fn-stamp-badge` dan `.dev-mode-pill` memakai animasi hentakan stempel sekali pakai (`fnStampThud`); `.shadow-btn` memberi rasa tekan mekanis (`translate(2px, 2px)` pada `:active`).
- **Kepatuhan R-19 & Isolasi Cetak:** Nol animasi berulang (`infinite`), `pointer-events: none` pada semua pseudo-elemen alat tulis, dan seluruh dekorasi disembunyikan total di `@media print`.
