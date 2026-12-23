// modules/persediaan/items.service.js
// PEMILIK: Vico (modul Persediaan & Data Master)
//
// Pintu resmi untuk membaca data alat dari tabel `items`.
// Modul lain WAJIB lewat sini, tidak boleh query `items` sendiri.
//
// Status: versi sementara. Tabel `stocks` dan `locations` belum ada,
// jadi `qty` dan `location` masih null. Ketika kedua tabel itu dibuat,
// isi fungsi ini yang diganti — BENTUK RETURN TIDAK BOLEH BERUBAH
// supaya modul pemakai (Katalog) tidak ikut diubah.

const pool = require("../../db/pool");

// Bentuk return yang disepakati. Ditulis sekali di sini supaya kalau
// ada kolom baru, cukup diubah di satu tempat.
//
// qty dan location sengaja tetap dikirim bernilai null, bukan dihilangkan,
// agar bentuknya sudah final sejak sekarang.
const BENTUK = (row) => ({
  id: row.item_id,
  name: row.item_name,
  slug: row.slug,
  category: row.category,
  spec: row.description,
  unit: row.unit,
  price: Number(row.rental_price),
  imageUrl: row.image_url,
  isConsumable: Boolean(row.is_consumable),
  isPackage: Boolean(row.is_package),
  qty: null, // menunggu tabel stocks
  location: null, // menunggu tabel locations
});

// Alat yang bisa tampil di katalog pengunjung.
// Sementara: hanya menyaring is_active. Penyaringan berdasarkan stok
// menyusul setelah tabel stocks ada.
exports.findAvailable = async ({ category } = {}) => {
  const where = ["is_active = 1"];
  const params = [];

  if (category) {
    where.push("category = ?");
    params.push(category);
  }

  const [rows] = await pool.query(
    `SELECT item_id, item_name, slug, category, description, unit,
            rental_price, image_url, is_consumable, is_package
     FROM items
     WHERE ${where.join(" AND ")}
     ORDER BY category, item_name`,
    params
  );

  return rows.map(BENTUK);
};

// Satu alat berdasarkan slug, dipakai halaman 02 Detail Alat.
// Mengembalikan null kalau tidak ada atau sedang nonaktif.
exports.findBySlug = async (slug) => {
  const [rows] = await pool.query(
    `SELECT item_id, item_name, slug, category, description, unit,
            rental_price, image_url, is_consumable, is_package
     FROM items
     WHERE slug = ? AND is_active = 1
     LIMIT 1`,
    [slug]
  );

  return rows.length ? BENTUK(rows[0]) : null;
};

// Daftar kategori yang benar-benar dipakai, untuk chip filter katalog.
// Diambil dari data supaya chip tidak pernah menampilkan kategori kosong.
exports.listCategories = async () => {
  const [rows] = await pool.query(
    `SELECT category, COUNT(*) AS jumlah
     FROM items
     WHERE is_active = 1
     GROUP BY category
     ORDER BY category`
  );

  return rows.map((row) => ({ name: row.category, count: Number(row.jumlah) }));
};