// Router resource /api/users. Hanya admin yang boleh mengelola akun staf.

const router = require("express").Router();
const c = require("./users.controller");
const { requireRole } = require("../../middleware/auth");

router.get("/", requireRole("admin"), c.daftar);
router.post("/", requireRole("admin"), c.buat);
router.patch("/:id", requireRole("admin"), c.ubah);

module.exports = router;
