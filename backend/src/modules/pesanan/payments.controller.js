// modules/pesanan/payments.controller.js
// Endpoint pembayaran pesanan: DP, pelunasan, denda, dan inbox halaman 07.
// Semua handler async dan meneruskan galat ke error handler global (next(err)).

const payments = require("./payments.service");
const movements = require("./stock-movements.service");

const PAYMENT_TYPES = payments.constants.TYPES;
const PAYMENT_STATUSES = payments.constants.STATUSES;
const PAYMENT_METHODS = payments.constants.METHODS;

function badRequest(message) {
  const err = new Error(message);
  err.status = 400;
  return err;
}

function notFound(message) {
  const err = new Error(message);
  err.status = 404;
  return err;
}

function parseId(value, label = "id") {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw badRequest(`${label} tidak valid`);
  return n;
}

function parseAmount(value, label = "amount", allowZero = false) {
  const n = Number(value);
  const valid = Number.isFinite(n) && (allowZero ? n >= 0 : n > 0);
  if (!valid) throw badRequest(`${label} harus angka ${allowZero ? ">= 0" : "> 0"}`);
  return Math.round(n * 100) / 100;
}

function parseOptionalEnum(value, allowed, label) {
  if (value === undefined || value === null || value === "") return undefined;
  return parseEnum(value, allowed, label);
}

function parseEnum(value, allowed, label, fallback) {
  if (value === undefined || value === null || value === "") {
    if (fallback !== undefined) return fallback;
    throw badRequest(`${label} wajib diisi`);
  }
  const text = String(value);
  if (!allowed.includes(text)) throw badRequest(`${label} tidak valid`);
  return text;
}

function handleDbError(err, next, fkMessage) {
  if (err && err.code === "ER_NO_REFERENCED_ROW_2") {
    err.status = 400;
    err.message = fkMessage;
  } else if (err && err.code === "ER_CHECK_CONSTRAINT_VIOLATED") {
    err.status = 400;
    err.message = "Data tidak memenuhi aturan database";
  } else if (err && String(err.code || "").startsWith("ER_TRUNCATED")) {
    err.status = 400;
    err.message = "Format tanggal atau angka tidak valid";
  }
  next(err);
}

const emptyPaymentSummary = (bookingId) => ({
  bookingId,
  dpAmount: 0,
  pelunasanAmount: 0,
  dendaAmount: 0,
  totalLunas: 0,
  dpPaidAt: null,
  paymentCount: 0,
});

const emptyMovementSummary = (bookingId) => ({
  bookingId,
  allocatedAt: null,
  handedOverAt: null,
  returnedAt: null,
  qtyOut: 0,
  qtyBack: 0,
  qtyIssue: 0,
  movementCount: 0,
});

// --- Halaman 07: Inbox ---
// TODO: menunggu bookings.service dari modul katalog. Inbox sekarang hanya
// memuat booking yang sudah punya pembayaran/movement, dan belum menampilkan
// kode pesanan, nama pelanggan, tanggal sewa, atau status booking.
// Bentuk yang diharapkan: listForInbox({ status }) ->
//   [{ id, code, customerName, status, rentalStart, rentalEnd, totalAmount }]
exports.listInbox = async (_req, res, next) => {
  try {
    const [paymentRows, movementRows] = await Promise.all([
      payments.listInbox(),
      movements.listInbox(),
    ]);
    const merged = new Map();

    for (const row of paymentRows) {
      merged.set(row.bookingId, { ...row, ...emptyMovementSummary(row.bookingId) });
    }
    for (const row of movementRows) {
      const current = merged.get(row.bookingId) || emptyPaymentSummary(row.bookingId);
      merged.set(row.bookingId, { ...current, ...row });
    }

    const data = [...merged.values()].sort((a, b) => a.bookingId - b.bookingId);
    res.json({ data });
  } catch (err) { next(err); }
};

exports.getInboxDetail = async (req, res, next) => {
  try {
    const bookingId = parseId(req.params.bookingId, "bookingId");
    const [payment, stock, paymentList, movementList] = await Promise.all([
      payments.summaryByBooking(bookingId),
      movements.summaryByBooking(bookingId),
      payments.list({ bookingId }),
      movements.list({ bookingId }),
    ]);
    res.json({
      data: { bookingId, payment, stock, payments: paymentList, movements: movementList },
    });
  } catch (err) { next(err); }
};

// --- Payments ---
exports.listPayments = async (req, res, next) => {
  try {
    const bookingId = req.query.bookingId ? parseId(req.query.bookingId, "bookingId") : undefined;
    const type = parseOptionalEnum(req.query.type, PAYMENT_TYPES, "type");
    const status = parseOptionalEnum(req.query.status, PAYMENT_STATUSES, "status");
    res.json({ data: await payments.list({ bookingId, type, status }) });
  } catch (err) { next(err); }
};

exports.getPaymentSummary = async (req, res, next) => {
  try {
    const bookingId = parseId(req.query.bookingId, "bookingId");
    res.json({ data: await payments.summaryByBooking(bookingId) });
  } catch (err) { next(err); }
};

exports.getPayment = async (req, res, next) => {
  try {
    const row = await payments.findById(parseId(req.params.id, "payment_id"));
    if (!row) return next(notFound("Pembayaran tidak ditemukan"));
    res.json({ data: row });
  } catch (err) { next(err); }
};

exports.createPayment = async (req, res, next) => {
  try {
    const status = parseEnum(req.body?.status, PAYMENT_STATUSES, "status", "menunggu");
    const created = await payments.create({
      bookingId: parseId(req.body?.bookingId, "bookingId"),
      type: parseEnum(req.body?.type, PAYMENT_TYPES, "type", "dp"),
      amount: parseAmount(req.body?.amount, "amount"),
      method: parseEnum(req.body?.method, PAYMENT_METHODS, "method", "tunai"),
      status,
      proofRef: req.body?.proofRef ?? null,
      paidAt: req.body?.paidAt ?? (status === "lunas" ? new Date() : null),
      note: req.body?.note ?? null,
      // Pencatat diambil dari sesi, bukan dari body (bisa dipalsukan klien).
      recordedBy: req.session.user.id,
    });
    res.status(201).json({ data: created });
  } catch (err) { handleDbError(err, next, "bookingId tidak ditemukan"); }
};

exports.updatePayment = async (req, res, next) => {
  try {
    const patch = {};
    if (req.body?.amount !== undefined) patch.amount = parseAmount(req.body.amount, "amount");
    if (req.body?.method !== undefined) patch.method = parseEnum(req.body.method, PAYMENT_METHODS, "method");
    if (req.body?.status !== undefined) patch.status = parseEnum(req.body.status, PAYMENT_STATUSES, "status");
    if (req.body?.proofRef !== undefined) patch.proofRef = req.body.proofRef;
    if (req.body?.paidAt !== undefined) patch.paidAt = req.body.paidAt;
    if (req.body?.note !== undefined) patch.note = req.body.note;

    const updated = await payments.update(parseId(req.params.id, "payment_id"), patch);
    if (!updated) return next(notFound("Pembayaran tidak ditemukan"));
    res.json({ data: updated });
  } catch (err) { handleDbError(err, next, "Data pembayaran tidak valid"); }
};

// --- Halaman 08: DP masuk ---
exports.recordDp = async (req, res, next) => {
  try {
    const created = await payments.create({
      bookingId: parseId(req.body?.bookingId, "bookingId"),
      type: "dp",
      amount: parseAmount(req.body?.amount, "amount"),
      method: parseEnum(req.body?.method, PAYMENT_METHODS, "method", "tunai"),
      status: "lunas",
      proofRef: req.body?.proofRef ?? null,
      paidAt: req.body?.paidAt ?? new Date(),
      note: req.body?.note ?? null,
      recordedBy: req.session.user.id,
    });
    res.status(201).json({ data: created });
  } catch (err) { handleDbError(err, next, "bookingId tidak ditemukan"); }
};
