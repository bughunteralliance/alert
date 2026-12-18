// modules/pesanan/routes.js
const router = require("express").Router();
const c = require("./controller");

// Root modul: supaya /api/pesanan tidak berakhir di 404 bawaan Express.
router.get("/", (_req, res) => {
  res.json({
    data: {
      module: "Administrasi Pesanan & Pembayaran",
      inbox: "/api/pesanan/inbox",
    },
  });
});

// Halaman 07: Inbox pesanan
router.get("/inbox", c.listInbox);
router.get("/inbox/:bookingId", c.getInboxDetail);

// Query/pembayaran. /summary harus sebelum /:id.
router.get("/payments", c.listPayments);
router.get("/payments/summary", c.getPaymentSummary);
router.get("/payments/:id", c.getPayment);
router.post("/payments", c.createPayment);
router.patch("/payments/:id", c.updatePayment);

// Riwayat pergerakan unit
router.get("/movements", c.listMovements);
router.get("/movements/summary", c.getMovementSummary);
router.get("/movements/:id", c.getMovement);
router.post("/movements", c.createMovement);

// Alur kerja per halaman
router.post("/dp", c.recordDp);            // 08: DP masuk
router.post("/serah-terima", c.recordHandover); // 09: serah terima + pelunasan
router.post("/pengembalian", c.recordReturn);   // 10: pengembalian + denda

module.exports = router;
