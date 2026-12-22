// Router modul Persediaan & Data Master.
// Dipasang di app.js sebagai /api dengan URL resource-first (AGENTS.md 4.2):
// /api/stocks, /api/items, /api/locations, /api/damaged-items.

const router = require("express").Router();
const c = require("./controller");
const { requireRole } = require("../../middleware/auth");

// Data stok dan data master hanya untuk admin dan kepala gudang.
// Pembatasan di server, bukan hanya menyembunyikan menu di UI.
router.use(requireRole("admin", "kepala_gudang"));

// Stok per toko (halaman 11)
router.get("/stocks", c.listStok);
router.post("/stocks/pindah", c.pindahStok);

// Data master alat (halaman 15)
router.get("/items", c.listItems);
router.post("/items", c.createItem);
router.patch("/items/:id", c.updateItem);
router.delete("/items/:id", c.deleteItem);

// Data master toko
router.get("/locations", c.listLokasi);
router.post("/locations", c.createLokasi);
router.patch("/locations/:id", c.updateLokasi);
router.delete("/locations/:id", c.deleteLokasi);

// Barang rusak (halaman 16)
router.get("/damaged-items", c.listRusak);
router.post("/damaged-items", c.createRusak);
router.patch("/damaged-items/:id", c.tanganiRusak);

module.exports = router;
