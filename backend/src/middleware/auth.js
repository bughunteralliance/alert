// Middleware autentikasi & otorisasi.
// Sesi dibuat oleh express-session di app.js dan berisi req.session.user
// berbentuk { id, username, fullName, role }.

// Hanya boleh lewat kalau sudah login.
exports.requireAuth = (req, res, next) => {
  if (!req.session || !req.session.user) {
    const err = new Error("Sesi tidak valid. Silakan login lagi.");
    err.status = 401;
    return next(err);
  }
  next();
};

// Hanya boleh lewat kalau peran sesi termasuk daftar yang diizinkan.
// Penolakan tetap di server; menyembunyikan menu di UI bukan pengamanan
// (DESIGN.md bagian 5.2).
exports.requireRole = (...roles) => (req, res, next) => {
  if (!req.session || !req.session.user) {
    const err = new Error("Sesi tidak valid. Silakan login lagi.");
    err.status = 401;
    return next(err);
  }

  if (!roles.includes(req.session.user.role)) {
    const err = new Error("Akses ditolak.");
    err.status = 403;
    return next(err);
  }

  next();
};
