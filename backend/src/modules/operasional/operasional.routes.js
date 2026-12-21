// Router operasional. Dipasang di app.js sebagai /api/operasional.
// Semua endpoint wajib login dan dibatasi per peran (DESIGN.md 5.3).

const router = require("express").Router();
const c = require("./operasional.controller");
const { requireRole } = require("../../middleware/auth");

router.get("/cuci", requireRole("tim_cuci", "admin"), c.antreanCuci);
router.get("/packing", requireRole("tim_packing", "admin"), c.antreanPacking);
router.get("/laporan", requireRole("pemilik", "admin"), c.laporan);

module.exports = router;
