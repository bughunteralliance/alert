// modules/operasional/users.service.js
// Akun staf untuk admin. password_hash tidak pernah dikirim keluar.

const pool = require("../../db/pool");

const KOLOM = `u.user_id, u.username, u.full_name, u.is_active,
               DATE_FORMAT(u.created_at, '%Y-%m-%d %H:%i:%s') AS created_at,
               r.role_name`;

const BENTUK = (row) => ({
  id: row.user_id,
  username: row.username,
  fullName: row.full_name,
  role: row.role_name,
  isActive: Boolean(row.is_active),
  createdAt: row.created_at,
});

exports.daftar = async () => {
  const [rows] = await pool.query(
    `SELECT ${KOLOM}
     FROM users u
     JOIN roles r ON r.role_id = u.role_id
     ORDER BY u.username`
  );

  return rows.map(BENTUK);
};

exports.cariById = async (userId) => {
  const [rows] = await pool.query(
    `SELECT ${KOLOM}
     FROM users u
     JOIN roles r ON r.role_id = u.role_id
     WHERE u.user_id = ?
     LIMIT 1`,
    [userId]
  );

  return rows.length ? BENTUK(rows[0]) : null;
};

// Peran harus diambil dari tabel roles, bukan diterima sebagai teks bebas.
exports.cariRole = async (roleName) => {
  const [rows] = await pool.query(
    "SELECT role_id, role_name FROM roles WHERE role_name = ? LIMIT 1",
    [roleName]
  );

  return rows[0] || null;
};

exports.buat = async ({ username, fullName, roleId, passwordHash }) => {
  const [hasil] = await pool.query(
    `INSERT INTO users (role_id, username, full_name, password_hash, is_active)
     VALUES (?, ?, ?, ?, 1)`,
    [roleId, username, fullName, passwordHash]
  );

  return exports.cariById(hasil.insertId);
};

// perubahan: { fullName?, roleId?, isActive? } — hanya field yang terisi.
exports.ubah = async (userId, perubahan) => {
  const bagian = [];
  const nilai = [];

  if (perubahan.fullName !== undefined) {
    bagian.push("full_name = ?");
    nilai.push(perubahan.fullName);
  }
  if (perubahan.roleId !== undefined) {
    bagian.push("role_id = ?");
    nilai.push(perubahan.roleId);
  }
  if (perubahan.isActive !== undefined) {
    bagian.push("is_active = ?");
    nilai.push(perubahan.isActive ? 1 : 0);
  }

  if (bagian.length) {
    nilai.push(userId);
    await pool.query(
      `UPDATE users SET ${bagian.join(", ")} WHERE user_id = ?`,
      nilai
    );
  }

  return exports.cariById(userId);
};
