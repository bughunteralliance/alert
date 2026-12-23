// modules/katalog/stocks.reader.js
// PEMILIK SEMENTARA: Alung (modul Katalog), karena dibutuhkan halaman 03
// PEMILIK SEBENARNYA: Vico (modul Persediaan & Data Master)
//
// ---------------------------------------------------------------------------
// TODO: PINDAHKAN KE modules/persediaan/stocks.service.js
// ---------------------------------------------------------------------------
// Tabel `stocks` milik modul Persediaan. Menurut AGENTS.md bagian 6.3, modul
// lain DILARANG query tabel itu langsung; harus lewat service pemiliknya.
//
// Masalahnya, `modules/persediaan/` baru punya items.service.js. Belum ada
// stocks.service.js, dan halaman 03 butuh angka ready untuk memvalidasi
// "jumlah tidak melebihi ready" (wireframe 03, catatan validasi wajib).
//
// AGENTS.md 6.1 langkah 2 mengatur keadaan ini: "Tulis pemanggilan ke fungsi
// yang SEHARUSNYA ada, beri komentar TODO, lalu laporkan." Itulah yang
// dilakukan di sini. Berkas ini adalah satu-satunya tempat di modul katalog
// yang menyentuh tabel stocks, supaya penggantiannya nanti hanya menyentuh
// satu titik.
//
// Saat Vico membuat stocks.service.js:
//   1. pindahkan query di bawah ke sana
//   2. ganti require di bookings.service.js menjadi
//      require("../persediaan/stocks.service")
//   3. hapus berkas ini
// Jangan menyalin isinya ke dua tempat.

const pool = require("../../db/pool");

// ---------------------------------------------------------------------------
// BENTUK TABEL SAAT INI
// ---------------------------------------------------------------------------
// stocks: stock_id, item_id, location_id, status, qty
// Satu baris per (item, lokasi, status). Enam status mengikuti DESIGN.md
// bagian 4: ready, cuci, packing, tersewa, dialokasikan, rusak.
//
// PERHATIAN: ERD meminta bentuk lain - satu baris per (item, lokasi) dengan
// enam kolom qty_ready, qty_washing, dan seterusnya. Tabel yang ada sekarang
// versi modul Persediaan, bukan versi ERD. Selisih ini tercatat sebagai utang
// di ALERT - Utang Teknis.md dan akan diselesaikan Vico.
//
// Konsekuensi untuk berkas ini: kalau Vico menyelaraskan stocks ke ERD, query
// di bawah HARUS ikut berubah (dari WHERE status='ready' menjadi kolom
// qty_ready). Karena itu semuanya dikumpulkan di satu fungsi.

// Total unit ready untuk satu alat di satu toko.
//
// Mengembalikan 0 kalau tidak ada baris ready, bukan null. Alasan: pemanggil
// membandingkan angka ini dengan jumlah yang dipesan, dan null akan membuat
// perbandingan diam-diam menjadi false tanpa pesan yang jelas. Nol berarti
// "tidak ada yang siap diserahkan", dan itu memang jawaban yang benar.
exports.qtyReady = async (itemId, locationId) => {
  const [rows] = await pool.query(
    `SELECT COALESCE(SUM(qty), 0) AS ready
     FROM stocks
     WHERE item_id = ? AND location_id = ? AND status = 'ready'`,
    [itemId, locationId]
  );

  return Number(rows[0].ready);
};

// Ready untuk banyak alat sekaligus di satu toko.
//
// Dipakai saat validasi seluruh isi pesanan. Satu query, bukan N query di
// dalam loop: pesanan bisa berisi belasan alat, dan pola N+1 akan membuat
// endpoint publik ini mudah dibebani.
//
// Mengembalikan Map<itemId, qty>. Alat yang tidak punya baris ready tidak
// muncul di Map; pemanggil memakai `map.get(id) || 0`.
exports.qtyReadyBanyak = async (itemIds, locationId) => {
  if (!Array.isArray(itemIds) || itemIds.length === 0) {
    return new Map();
  }

  // IN (?) dengan array didukung mysql2: setiap elemen di-escape sebagai
  // parameter terpisah, jadi tidak ada risiko injeksi di sini.
  const [rows] = await pool.query(
    `SELECT item_id, COALESCE(SUM(qty), 0) AS ready
     FROM stocks
     WHERE item_id IN (?) AND location_id = ? AND status = 'ready'
     GROUP BY item_id`,
    [itemIds, locationId]
  );

  return new Map(rows.map((r) => [r.item_id, Number(r.ready)]));
};

// Total ready semua alat di semua toko aktif, untuk badge stok di kartu
// katalog (halaman 01).
//
// Digabung satu query untuk seluruh daftar supaya katalog tidak memanggil
// stokPerLokasi per kartu (13 alat = 13 query tiap kali daftar dibuka).
// Toko tutup tidak dihitung, sama seperti stokPerLokasi: badge di kartu harus
// menjawab angka yang sama dengan yang dilihat orang di halaman detail.
//
// Mengembalikan Map<itemId, qty>. Alat tanpa baris ready tidak ada di Map.
exports.totalReadyBanyak = async (itemIds) => {
  if (!Array.isArray(itemIds) || itemIds.length === 0) {
    return new Map();
  }

  const [rows] = await pool.query(
    `SELECT s.item_id, COALESCE(SUM(s.qty), 0) AS ready
     FROM stocks s
     JOIN locations l ON l.location_id = s.location_id AND l.is_active = 1
     WHERE s.item_id IN (?) AND s.status = 'ready'
     GROUP BY s.item_id`,
    [itemIds]
  );

  return new Map(rows.map((r) => [r.item_id, Number(r.ready)]));
};

// Stok satu alat di SEMUA toko: ready + cuci + packing per toko.
//
// Tidak dipanggil endpoint publik lagi. Halaman detail publik sengaja hanya
// menampilkan total ready semua toko; rincian per toko milik staf, dan fungsi
// ini disiapkan untuk halaman staf yang memakainya nanti.
//
// Query dimulai dari `locations`, bukan dari `stocks`, dan memakai LEFT JOIN.
// Alasannya: toko yang stoknya kosong HARUS tetap muncul sebagai baris bernilai
// 0. Kalau query dimulai dari stocks, toko tanpa baris hilang dari tabel, dan
// pembaca menyimpulkan tokonya tidak ada — padahal artinya "habis di toko itu".
// Wireframe 02 meminta keadaan "habis di kedua toko" ditampilkan, jadi baris
// nol itu bagian dari jawaban, bukan sampah.
//
// Tiga status diambil sekaligus, bukan hanya ready: wireframe 02 sengaja
// menampilkan cuci dan packing supaya customer tahu kenapa angka ready kecil
// (kepastian ready baru muncul sekitar dua hari setelah barang kembali).
// Satu query dengan SUM(CASE ...) lebih murah daripada tiga query terpisah
// untuk setiap toko.
//
// Hanya toko aktif yang dihitung: toko yang sudah ditutup tidak boleh muncul
// sebagai pilihan pengambilan.
exports.stokPerLokasi = async (itemId) => {
  const [rows] = await pool.query(
    `SELECT l.location_id, l.location_name,
            COALESCE(SUM(CASE WHEN s.status = 'ready'   THEN s.qty ELSE 0 END), 0) AS ready,
            COALESCE(SUM(CASE WHEN s.status = 'cuci'    THEN s.qty ELSE 0 END), 0) AS cuci,
            COALESCE(SUM(CASE WHEN s.status = 'packing' THEN s.qty ELSE 0 END), 0) AS packing
     FROM locations l
     LEFT JOIN stocks s
            ON s.location_id = l.location_id AND s.item_id = ?
     WHERE l.is_active = 1
     GROUP BY l.location_id, l.location_name
     ORDER BY l.location_name`,
    [itemId]
  );

  return rows.map((row) => ({
    locationId: row.location_id,
    locationName: row.location_name,
    qtyReady: Number(row.ready),
    qtyCuci: Number(row.cuci),
    qtyPacking: Number(row.packing),
  }));
};