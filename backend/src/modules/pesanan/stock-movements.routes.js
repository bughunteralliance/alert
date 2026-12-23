// Router /api/stock-movements milik modul pesanan (Daniel).
// URL memakai nama resource, bukan nama modul (AGENTS.md 4.2).
// Semua endpoint butuh sesi staf.

const router = require("express").Router();
const c = require("./stock-movements.controller");
const { requireAuth } = require("../../middleware/auth");

router.use(requireAuth);

// /summary sebelum /:id supaya tidak tertangkap sebagai id.
router.get("/summary", c.getMovementSummary);

// Halaman 09 dan 10: aksi gabungan movement + pembayaran dalam satu transaksi.
router.post("/serah-terima", c.recordHandover);
router.post("/pengembalian", c.recordReturn);

router.get("/", c.listMovements);
router.post("/", c.createMovement);
router.get("/:id", c.getMovement);

module.exports = router;
