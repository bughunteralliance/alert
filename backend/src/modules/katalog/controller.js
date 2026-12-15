const pool = require("../../db/pool");

exports.list = async (req, res, next) => {
  try {
    const [rows] = await pool.query("SELECT * FROM produk");
    res.json(rows);
  } catch (err) {
    next(err);
  }
};

exports.create = async (req, res, next) => {
  try {
    const { nama, harga } = req.body;
    const [result] = await pool.query(
      "INSERT INTO produk (nama, harga) VALUES (?, ?)",
      [nama, harga]
    );
    res.status(201).json({ id: result.insertId, nama, harga });
  } catch (err) {
    next(err);
  }
};