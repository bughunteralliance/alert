// modules/pesanan/stock-movements.service.js
// Riwayat pergerakan unit alat per pesanan (alokasi, serah terima, pengembalian).

const pool = require("../../db/pool");

const TYPES = ["alokasi", "serah_terima", "pengembalian", "rusak", "hilang", "penyesuaian"];
const DIRECTIONS = ["keluar", "masuk"];
const CONDITIONS = ["baik", "rusak_ringan", "rusak_berat", "hilang"];

const mapMovement = (row) => ({
  id: row.movement_id,
  bookingId: row.booking_id,
  itemId: row.item_id,
  locationId: row.location_id,
  type: row.movement_type,
  direction: row.direction,
  qty: Number(row.qty),
  condition: row.item_condition,
  movedAt: row.moved_at,
  note: row.note,
  recordedBy: row.recorded_by,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const findByIdWith = async (conn, id) => {
  const [rows] = await conn.query(
    "SELECT * FROM stock_movements WHERE movement_id = ? LIMIT 1",
    [id]
  );
  return rows.length ? mapMovement(rows[0]) : null;
};

const summarySelect = `
  SELECT booking_id,
         MAX(CASE WHEN movement_type = 'alokasi' THEN moved_at END) AS allocated_at,
         MAX(CASE WHEN movement_type = 'serah_terima' THEN moved_at END) AS handed_over_at,
         MAX(CASE WHEN movement_type = 'pengembalian' THEN moved_at END) AS returned_at,
         COALESCE(SUM(CASE WHEN movement_type = 'serah_terima' AND direction = 'keluar' THEN qty ELSE 0 END), 0) AS qty_out,
         COALESCE(SUM(CASE WHEN movement_type = 'pengembalian' AND direction = 'masuk' THEN qty ELSE 0 END), 0) AS qty_back,
         COALESCE(SUM(CASE WHEN item_condition <> 'baik' THEN qty ELSE 0 END), 0) AS qty_issue,
         COUNT(*) AS movement_count
  FROM stock_movements`;

const mapSummary = (row) => ({
  bookingId: row.booking_id,
  allocatedAt: row.allocated_at,
  handedOverAt: row.handed_over_at,
  returnedAt: row.returned_at,
  qtyOut: Number(row.qty_out),
  qtyBack: Number(row.qty_back),
  qtyIssue: Number(row.qty_issue),
  movementCount: Number(row.movement_count),
});

exports.constants = { TYPES, DIRECTIONS, CONDITIONS };

exports.list = async ({ bookingId, itemId, locationId, type, direction } = {}) => {
  const where = [];
  const params = [];
  if (bookingId) { where.push("booking_id = ?"); params.push(bookingId); }
  if (itemId) { where.push("item_id = ?"); params.push(itemId); }
  if (locationId) { where.push("location_id = ?"); params.push(locationId); }
  if (type) { where.push("movement_type = ?"); params.push(type); }
  if (direction) { where.push("direction = ?"); params.push(direction); }

  const [rows] = await pool.query(
    `SELECT * FROM stock_movements
     ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
     ORDER BY moved_at DESC, movement_id DESC`,
    params
  );
  return rows.map(mapMovement);
};

exports.findById = (id) => findByIdWith(pool, id);

exports.summaryByBooking = async (bookingId) => {
  const [rows] = await pool.query(`${summarySelect} WHERE booking_id = ?`, [bookingId]);
  if (!rows.length) {
    return {
      bookingId,
      allocatedAt: null,
      handedOverAt: null,
      returnedAt: null,
      qtyOut: 0,
      qtyBack: 0,
      qtyIssue: 0,
      movementCount: 0,
    };
  }
  return mapSummary(rows[0]);
};

// Ringkasan pergerakan semua booking yang punya movement. Dipakai halaman 07.
exports.listInbox = async () => {
  const [rows] = await pool.query(
    `${summarySelect} WHERE booking_id IS NOT NULL GROUP BY booking_id`
  );
  return rows.map(mapSummary);
};

// Catatan: pembaruan stocks.qty_available bukan tanggung jawab service ini.
// Modul Persediaan (Vico) yang mengelola angka stok setelah integrasi cabang.
exports.create = async (data, conn = pool) => {
  const [result] = await conn.query(
    `INSERT INTO stock_movements
       (booking_id, item_id, location_id, movement_type, direction, qty,
        item_condition, moved_at, note, recorded_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.bookingId ?? null,
      data.itemId,
      data.locationId,
      data.type,
      data.direction,
      data.qty,
      data.condition || "baik",
      // moved_at NOT NULL di database, jadi null harus diganti waktu sekarang.
      data.movedAt ?? new Date(),
      data.note ?? null,
      data.recordedBy ?? null,
    ]
  );
  return findByIdWith(conn, result.insertId);
};
