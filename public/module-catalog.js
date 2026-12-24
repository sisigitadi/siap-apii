/* Shared public homepage module catalog for Portal Pengurus and public site. */
(function (root) {
  'use strict';
  const definitions = [
    ['kepala_halaman', 'Kepala halaman', 'Identitas', 'kontak', '#/kontak'],
    ['navigasi', 'Navigasi utama', 'Identitas', 'kontak', ''],
    ['foto_utama', 'Foto utama kegiatan', 'Identitas', 'beranda', ''],
    ['sorotan_kegiatan', 'Sorotan kegiatan', 'Identitas', 'agenda', '#/agenda'],
    ['kaki_halaman', 'Kaki halaman', 'Identitas', 'kontak', ''],
    ['profil', 'Profil yayasan', 'Organisasi', 'profil', '#/tentang'],
    ['visi_misi', 'Visi dan misi', 'Organisasi', 'profil', '#/tentang'],
    ['empat_pilar', 'Empat pilar APII', 'Organisasi', 'profil', '#/tentang'],
    ['pengurus', 'Susunan pengurus', 'Organisasi', 'profil', '#/tentang'],
    ['sambutan_ketua', 'Sambutan ketua', 'Organisasi', 'profil', '#/tentang'],
    ['statistik', 'Statistik organisasi', 'Organisasi', 'peta', '#/tentang'],
    ['peta_wilayah', 'Peta wilayah', 'Organisasi', 'peta', '#/tentang'],
    ['mitra', 'Mitra organisasi', 'Jejaring', 'kontak', '#/kontak'],
    ['kontak', 'Kontak resmi', 'Jejaring', 'kontak', '#/kontak'],
    ['media_sosial', 'Media sosial', 'Jejaring', 'kontak', '#/kontak'],
    ['berita', 'Berita', 'Publikasi', 'warta', '#/warta'],
    ['maklumat', 'Maklumat', 'Publikasi', 'warta', '#/warta'],
    ['agenda', 'Agenda kegiatan', 'Publikasi', 'agenda', '#/agenda'],
    ['artikel_ilmiah', 'Artikel ilmiah', 'Publikasi', 'warta', '#/warta'],
    ['kajian', 'Kajian', 'Publikasi', 'agenda', '#/agenda'],
    ['galeri_foto', 'Galeri foto', 'Pustaka', 'beranda', ''],
    ['galeri_video', 'Galeri video', 'Pustaka', 'beranda', ''],
    ['program', 'Program wilayah', 'Pustaka', 'infaq', '#/infaq'],
    ['unduhan', 'Unduhan', 'Pustaka', 'kontak', ''],
    ['faq', 'Pertanyaan umum', 'Pustaka', 'kontak', ''],
    ['halaman_khusus', 'Halaman khusus', 'Pustaka', 'kontak', ''],
    ['kta', 'Pendaftaran KTA', 'Layanan', 'daftar', '#/daftar'],
    ['donasi', 'Donasi', 'Layanan', 'infaq', '#/infaq'],
    ['transparansi', 'Transparansi', 'Layanan', 'infaq', '#/infaq'],
    ['konsultasi', 'Konsultasi', 'Layanan', 'layanan', '#/konsultasi'],
    ['advokasi', 'Advokasi LBH', 'Layanan', 'layanan', '#/advokasi'],
    ['verifikasi', 'Verifikasi dokumen', 'Layanan', 'verifikasi', '#/verifikasi'],
    ['rsvp', 'Pendaftaran agenda', 'Layanan', 'agenda', '#/agenda'],
    ['privasi', 'Privasi', 'Layanan', 'kontak', '#/privasi']
  ];
  const ids = ['beranda', 'warta', 'infaq', 'daftar', 'layanan', 'verifikasi', 'kontak'];
  root.PublicModuleCatalog = Object.freeze(definitions.map((row, index) => Object.freeze({
    id: row[0],
    label: row[1],
    group: row[2],
    defaultAfter: row[3],
    route: row[4],
    index: index + 1,
    repeatable: ['sorotan_kegiatan', 'galeri_foto', 'galeri_video', 'program'].includes(row[0])
  })));
  root.PublicModuleLayoutDefaults = function () {
    return root.PublicModuleCatalog.map(item => ({
      id: item.id, visible: false, layout: 'standard', source: 'tenant', after: item.defaultAfter,
      title: '', body: '', image_url: '', image_alt: '', items: []
    }));
  };
  root.PublicModuleSections = Object.freeze(ids.slice());
})(window);
