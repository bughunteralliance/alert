// Router autentikasi staf. Dipasang di app.js sebagai /api/auth.
// Login dan logout terbuka; /me wajib punya sesi.

const router = require("express").Router();
const c = require("./autentikasi.controller");
const { requireAuth } = require("../../middleware/auth");

router.post("/login", c.login);
router.post("/logout", c.logout);
router.get("/me", requireAuth, c.me);

module.exports = router;
