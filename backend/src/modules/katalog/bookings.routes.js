// Router publik untuk pesanan. Dipasang di app.js sebagai /api/bookings.
//
// Dipakai dua halaman publik:
//   03 Form pesanan   -> POST /       (membuat pesanan)
//   05 Cek status     -> GET  /:kode  (melihat status pesanan)
//
// Tidak pakai middleware auth: pelanggan tidak punya akun. Lihat catatan
// keamanan di bookings.controller.js bagian GET /:kode.
//
// Halaman 04 (pesanan terkirim) tidak butuh endpoint sendiri: kode pesanan
// sudah diterima sebagai balasan POST, dan halaman itu hanya menampilkannya
// sekali.

const router = require("express").Router();
const c = require("./bookings.controller");

router.post("/", c.create);
router.get("/:kode", c.show);

module.exports = router;