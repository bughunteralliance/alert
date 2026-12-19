// modules/operasional/roles.service.js
// Daftar peran staf, dipakai admin untuk melihat pilihan peran.

const pool = require("../../db/pool");

exports.daftar = async () => {
  const [rows] = await pool.query(
    `SELECT role_id, role_name, description
     FROM roles
     ORDER BY role_id`
  );

  return rows.map((row) => ({
    id: row.role_id,
    name: row.role_name,
    description: row.description,
  }));
};
