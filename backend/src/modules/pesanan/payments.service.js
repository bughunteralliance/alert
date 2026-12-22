// modules/pesanan/payments.service.js
// Data pembayaran pesanan: DP, pelunasan, dan denda.

const pool = require("../../db/pool");

const TYPES = ["dp", "pelunasan", "denda"];
const STATUSES = ["menunggu", "lunas", "gagal", "dibatalkan"];
const METHODS = ["tunai", "transfer", "qris"];

const mapPayment = (row) => ({
  id: row.payment_id,
  bookingId: row.booking_id,
  type: row.payment_type,
  amount: Number(row.amount),
  method: row.method,
  status: row.status,
  proofRef: row.proof_ref,
  paidAt: row.paid_at,
  note: row.note,
  recordedBy: row.recorded_by,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const findByIdWith = async (conn, id) => {
  const [rows] = await conn.query(
    "SELECT * FROM payments WHERE payment_id = ? LIMIT 1",
    [id]
  );
  return rows.length ? mapPayment(rows[0]) : null;
};

const summarySelect = `
  SELECT booking_id,
         COALESCE(SUM(CASE WHEN payment_type = 'dp' AND status = 'lunas' THEN amount ELSE 0 END), 0) AS dp_amount,
         COALESCE(SUM(CASE WHEN payment_type = 'pelunasan' AND status = 'lunas' THEN amount ELSE 0 END), 0) AS pelunasan_amount,
         COALESCE(SUM(CASE WHEN payment_type = 'denda' AND status = 'lunas' THEN amount ELSE 0 END), 0) AS denda_amount,
         MAX(CASE WHEN payment_type = 'dp' AND status = 'lunas' THEN paid_at END) AS dp_paid_at,
         COUNT(*) AS payment_count
  FROM payments`;

const mapSummary = (row) => ({
  bookingId: row.booking_id,
  dpAmount: Number(row.dp_amount),
  pelunasanAmount: Number(row.pelunasan_amount),
  dendaAmount: Number(row.denda_amount),
  totalLunas:
    Number(row.dp_amount) + Number(row.pelunasan_amount) + Number(row.denda_amount),
  dpPaidAt: row.dp_paid_at,
  paymentCount: Number(row.payment_count),
});

exports.constants = { TYPES, STATUSES, METHODS };

exports.list = async ({ bookingId, type, status } = {}) => {
  const where = [];
  const params = [];
  if (bookingId) { where.push("booking_id = ?"); params.push(bookingId); }
  if (type) { where.push("payment_type = ?"); params.push(type); }
  if (status) { where.push("status = ?"); params.push(status); }

  const [rows] = await pool.query(
    `SELECT * FROM payments
     ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
     ORDER BY COALESCE(paid_at, created_at) DESC, payment_id DESC`,
    params
  );
  return rows.map(mapPayment);
};

exports.findById = (id) => findByIdWith(pool, id);

exports.summaryByBooking = async (bookingId) => {
  const [rows] = await pool.query(`${summarySelect} WHERE booking_id = ?`, [bookingId]);
  if (!rows.length) {
    return {
      bookingId,
      dpAmount: 0,
      pelunasanAmount: 0,
      dendaAmount: 0,
      totalLunas: 0,
      dpPaidAt: null,
      paymentCount: 0,
    };
  }
  return mapSummary(rows[0]);
};

// Ringkasan semua booking yang punya pembayaran. Dipakai halaman 07 (Inbox).
exports.listInbox = async () => {
  const [rows] = await pool.query(`${summarySelect} GROUP BY booking_id`);
  return rows.map(mapSummary);
};

exports.create = async (data, conn = pool) => {
  const [result] = await conn.query(
    `INSERT INTO payments
       (booking_id, payment_type, amount, method, status, proof_ref, paid_at, note, recorded_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.bookingId,
      data.type,
      data.amount,
      data.method || "tunai",
      data.status || "menunggu",
      data.proofRef ?? null,
      data.paidAt ?? null,
      data.note ?? null,
      data.recordedBy ?? null,
    ]
  );
  return findByIdWith(conn, result.insertId);
};

exports.update = async (id, patch, conn = pool) => {
  const sets = [];
  const params = [];
  const fields = {
    amount: "amount",
    method: "method",
    status: "status",
    proofRef: "proof_ref",
    paidAt: "paid_at",
    note: "note",
    recordedBy: "recorded_by",
  };
  for (const [key, column] of Object.entries(fields)) {
    if (patch[key] !== undefined) {
      sets.push(`${column} = ?`);
      params.push(patch[key]);
    }
  }
  if (!sets.length) return findByIdWith(conn, id);

  params.push(id);
  const [result] = await conn.query(
    `UPDATE payments SET ${sets.join(", ")} WHERE payment_id = ?`,
    params
  );
  if (!result.affectedRows) return null;
  return findByIdWith(conn, id);
};
