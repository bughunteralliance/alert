// modules/autentikasi/autentikasi.service.js
// PEMILIK: Aang (modul Autentikasi, Operasional & Pelaporan)
//
// Pintu resmi untuk membaca tabel `users` dan `roles`.
// Modul lain tidak perlu menyentuh tabel ini langsung.

const pool = require("../../db/pool");

// Bentuk data pengguna yang aman dikirim ke klien (tanpa password_hash).
const BENTUK = (row) => ({
  id: row.user_id,
  username: row.username,
  fullName: row.full_name,
  role: row.role_name,
});

// Dipakai saat login. Mengembalikan null kalau username tidak terdaftar.
exports.findByUsername = async (username) => {
  const [rows] = await pool.query(
    `SELECT u.user_id, u.username, u.full_name, u.password_hash,
            u.is_active, r.role_name
     FROM users u
     JOIN roles r ON r.role_id = u.role_id
     WHERE u.username = ?
     LIMIT 1`,
    [username]
  );

  if (!rows.length) return null;

  const row = rows[0];
  return {
    ...BENTUK(row),
    passwordHash: row.password_hash,
    isActive: Boolean(row.is_active),
  };
};

// Dipakai untuk memeriksa sesi yang sedang aktif (/me).
// Hanya mengembalikan akun yang masih aktif; selain itu null.
exports.findById = async (userId) => {
  const [rows] = await pool.query(
    `SELECT u.user_id, u.username, u.full_name, u.is_active, r.role_name
     FROM users u
     JOIN roles r ON r.role_id = u.role_id
     WHERE u.user_id = ? AND u.is_active = 1
     LIMIT 1`,
    [userId]
  );

  return rows.length ? BENTUK(rows[0]) : null;
};
