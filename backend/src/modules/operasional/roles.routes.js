// Router resource /api/roles. Hanya admin yang boleh melihat daftar peran.

const router = require("express").Router();
const c = require("./roles.controller");
const { requireRole } = require("../../middleware/auth");

router.get("/", requireRole("admin"), c.daftar);

module.exports = router;
