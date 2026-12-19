// Router pelanggan. Dipasang di app.js sebagai /api/customers.
//
// Tidak memakai middleware auth: halaman 03 Form Pesanan terbuka untuk
// pengunjung tanpa login, sama seperti halaman 01 dan 02. Satu-satunya
// titik masuk data pelanggan adalah form ini (wireframe 03 catatan 1).
//
// URL datar tanpa nama modul, sesuai AGENTS.md bagian 4.2.

const router = require("express").Router();
const c = require("./customers.controller");

// Cek nomor sebelum membuat baris baru. Dipisah dari POST supaya form bisa
// menanyakan "nomor ini sudah pernah memesan?" tanpa mencoba menulis apa pun.
router.get("/lookup", c.lookup);

router.post("/", c.create);

module.exports = router;