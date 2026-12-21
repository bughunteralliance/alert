const bcrypt = require("bcryptjs");
const authService = require("./autentikasi.service");

// Tujuan setelah login per peran, sesuai DESIGN.md bagian 5.3.
const TUJUAN_PERAN = {
  admin: "/admin/pesanan",
  tim_cuci: "/cuci",
  tim_packing: "/packing",
  pemilik: "/laporan",
  kepala_gudang: "/admin/stok",
};

const GAGAL_LOGIN = () => {
  const err = new Error("Username atau password salah");
  err.status = 401;
  return err;
};

// express-session masih memakai callback untuk regenerate/destroy.
const regenerateSession = (req) =>
  new Promise((resolve, reject) => {
    req.session.regenerate((err) => (err ? reject(err) : resolve()));
  });

// POST /api/auth/login
exports.login = async (req, res, next) => {
  try {
    const { username, password } = req.body || {};

    if (
      typeof username !== "string" ||
      typeof password !== "string" ||
      !username.trim() ||
      !password
    ) {
      const err = new Error("Username dan password wajib diisi.");
      err.status = 400;
      return next(err);
    }

    const akun = await authService.findByUsername(username.trim());

    // Pesan galat sengaja sama untuk username tidak ada, akun nonaktif,
    // dan password salah supaya tidak membocorkan akun mana yang terdaftar.
    const cocok =
      akun &&
      akun.isActive &&
      (await bcrypt.compare(password, akun.passwordHash));

    if (!cocok) return next(GAGAL_LOGIN());

    // Regenerate mencegah session fixation.
    await regenerateSession(req);
    req.session.user = {
      id: akun.id,
      username: akun.username,
      fullName: akun.fullName,
      role: akun.role,
    };

    return res.json({
      data: {
        user: req.session.user,
        redirect: TUJUAN_PERAN[akun.role] || "/",
      },
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/logout
exports.logout = (req, res, next) => {
  if (!req.session) return res.json({ data: null });

  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie("alert.sid");
    res.json({ data: null });
  });
};

// GET /api/auth/me
exports.me = async (req, res, next) => {
  try {
    const user = await authService.findById(req.session.user.id);

    if (!user) {
      req.session.destroy(() => {
        const err = new Error("Sesi tidak valid. Silakan login lagi.");
        err.status = 401;
        next(err);
      });
      return;
    }

    res.json({ data: user });
  } catch (err) {
    next(err);
  }
};
