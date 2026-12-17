// Router publik halaman pengunjung. Dipasang di app.js sebagai /api/catalog.
// Tidak pakai middleware auth: halaman 01 dan 02 terbuka tanpa login.

const router = require("express").Router();
const c = require("./catalog.controller");

router.get("/items", c.listItems);
router.get("/items/:slug", c.getItem);

// Daftar kategori untuk chip filter, diambil dari data yang benar-benar ada
// supaya chip tidak pernah menampilkan kategori kosong.
router.get("/categories", c.listCategories);

module.exports = router;