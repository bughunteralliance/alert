const bcrypt = require("bcryptjs");
const service = require("./users.service");

const galat = (status, message) => {
  const err = new Error(message);
  err.status = status;
  return err;
};

const MIN_PASSWORD = 8;
const MAX_PASSWORD = 72;

// GET /api/users
exports.daftar = async (req, res, next) => {
  try {
    res.json({ data: await service.daftar() });
  } catch (err) {
    next(err);
  }
};

// POST /api/users
exports.buat = async (req, res, next) => {
  try {
    const body = req.body || {};
    const { username, fullName, role, password } = body;

    if (
      typeof username !== "string" ||
      typeof fullName !== "string" ||
      typeof role !== "string" ||
      typeof password !== "string"
    ) {
      return next(galat(400, "Username, nama lengkap, peran, dan password wajib diisi."));
    }

    const usernameBersih = username.trim();
    const fullNameBersih = fullName.trim();
    const roleBersih = role.trim();

    if (!usernameBersih || !fullNameBersih || !roleBersih || !password) {
      return next(galat(400, "Username, nama lengkap, peran, dan password wajib diisi."));
    }
    if (usernameBersih.length > 50) {
      return next(galat(400, "Username maksimal 50 karakter."));
    }
    if (fullNameBersih.length > 100) {
      return next(galat(400, "Nama lengkap maksimal 100 karakter."));
    }
    if (password.length < MIN_PASSWORD || password.length > MAX_PASSWORD) {
      return next(
        galat(400, `Password harus ${MIN_PASSWORD} sampai ${MAX_PASSWORD} karakter.`)
      );
    }

    const peran = await service.cariRole(roleBersih);
    if (!peran) return next(galat(400, "Peran tidak dikenal."));

    const passwordHash = await bcrypt.hash(password, 10);
    let akun;
    try {
      akun = await service.buat({
        username: usernameBersih,
        fullName: fullNameBersih,
        roleId: peran.role_id,
        passwordHash,
      });
    } catch (err) {
      if (err.code === "ER_DUP_ENTRY") {
        return next(galat(409, "Username sudah dipakai."));
      }
      throw err;
    }

    res.status(201).json({ data: akun });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/users/:id
exports.ubah = async (req, res, next) => {
  try {
    const userId = Number(req.params.id);
    if (!Number.isInteger(userId) || userId <= 0) {
      return next(galat(400, "ID pengguna tidak valid."));
    }

    const body = req.body || {};
    const { fullName, role, isActive } = body;

    if (fullName === undefined && role === undefined && isActive === undefined) {
      return next(galat(400, "Tidak ada perubahan yang dikirim."));
    }

    const perubahan = {};

    if (fullName !== undefined) {
      if (typeof fullName !== "string" || !fullName.trim()) {
        return next(galat(400, "Nama lengkap tidak boleh kosong."));
      }
      if (fullName.trim().length > 100) {
        return next(galat(400, "Nama lengkap maksimal 100 karakter."));
      }
      perubahan.fullName = fullName.trim();
    }

    if (role !== undefined) {
      if (typeof role !== "string" || !role.trim()) {
        return next(galat(400, "Peran tidak boleh kosong."));
      }
      const peran = await service.cariRole(role.trim());
      if (!peran) return next(galat(400, "Peran tidak dikenal."));
      perubahan.roleId = peran.role_id;
    }

    if (isActive !== undefined) {
      if (typeof isActive !== "boolean") {
        return next(galat(400, "Status aktif harus true atau false."));
      }
      perubahan.isActive = isActive;
    }

    if (perubahan.isActive === false && req.session.user.id === userId) {
      return next(galat(403, "Kamu tidak bisa menonaktifkan akun sendiri."));
    }

    const lama = await service.cariById(userId);
    if (!lama) return next(galat(404, "Pengguna tidak ditemukan."));

    const akun = await service.ubah(userId, perubahan);
    res.json({ data: akun });
  } catch (err) {
    next(err);
  }
};
