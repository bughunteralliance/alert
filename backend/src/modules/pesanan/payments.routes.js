// Router /api/payments milik modul pesanan (Daniel).
// URL memakai nama resource, bukan nama modul (AGENTS.md 4.2).
// Semua endpoint butuh sesi staf.

const router = require("express").Router();
const c = require("./payments.controller");
const { requireAuth } = require("../../middleware/auth");

router.use(requireAuth);

// Halaman 07: inbox pesanan. /inbox dan /summary didaftarkan sebelum /:id
// supaya tidak tertangkap sebagai id.
router.get("/inbox", c.listInbox);
router.get("/inbox/:bookingId", c.getInboxDetail);
router.get("/summary", c.getPaymentSummary);

// Halaman 08: DP masuk.
router.post("/dp", c.recordDp);

router.get("/", c.listPayments);
router.post("/", c.createPayment);
router.get("/:id", c.getPayment);
router.patch("/:id", c.updatePayment);

module.exports = router;
