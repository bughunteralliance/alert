// modules/katalog/gallery.reader.js
// PEMILIK SEMENTARA: Alung (modul Katalog), karena halaman 02 butuh galeri.
// PEMILIK SEBENARNYA: Vico (modul Persediaan & Data Master)
//
// ---------------------------------------------------------------------------
// TODO: PINDAHKAN KE modules/persediaan/items.service.js (atau service Vico
//       yang memegang item_images) saat sudah ada, lalu hapus berkas ini.
// ---------------------------------------------------------------------------
// Tabel `item_images` milik modul Persediaan. Modul lain tidak query tabel itu
// langsung (AGENTS.md 6.3), jadi query-nya dikumpulkan di satu berkas ini —
// pola yang sama dengan stocks.reader.js — supaya penggantiannya nanti hanya
// menyentuh satu titik.

const pool = require("../../db/pool");

// Gambar tambahan (galeri) satu alat, urut sesuai sort_order yang diatur staf
// di DataMaster. Gambar utama tetap di items.image_url dan tidak diambil dari
// sini; tabel ini hanya untuk foto ke-2 dan seterusnya.
//
// Mengembalikan array string URL/path. Alat tanpa gambar tambahan menghasilkan
// array kosong, bukan null: "tidak ada foto tambahan" adalah jawaban yang sah.
exports.gambarTambahan = async (itemId) => {
  const [rows] = await pool.query(
    `SELECT image_url
     FROM item_images
     WHERE item_id = ?
     ORDER BY sort_order`,
    [itemId]
  );

  return rows.map((row) => row.image_url);
};
