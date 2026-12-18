const router = require("express").Router();
const c = require("./controller");

// Stok per toko
router.get("/stok", c.listStok);
router.post("/stok/pindah", c.pindahStok);

// Data master alat
router.get("/items", c.listItems);
router.post("/items", c.createItem);
router.patch("/items/:id", c.updateItem);

// Data master toko
router.get("/lokasi", c.listLokasi);
router.post("/lokasi", c.createLokasi);
router.patch("/lokasi/:id", c.updateLokasi);

// Barang rusak
router.get("/rusak", c.listRusak);
router.post("/rusak", c.createRusak);
router.patch("/rusak/:id", c.tanganiRusak);

module.exports = router;
