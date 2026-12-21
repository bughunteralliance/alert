// modules/pesanan/controller.js
const payments = require("./payments.service");
const movements = require("./stock-movements.service");
const workflow = require("./workflow.service");

const PAYMENT_TYPES = payments.constants.TYPES;
const PAYMENT_STATUSES = payments.constants.STATUSES;
const PAYMENT_METHODS = payments.constants.METHODS;
const MOVEMENT_TYPES = movements.constants.TYPES;
const DIRECTIONS = movements.constants.DIRECTIONS;
const CONDITIONS = movements.constants.CONDITIONS;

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

function parseQty(value, label = "qty") {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw badRequest(`${label} harus bilangan bulat > 0`);
  return n;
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

function normalizeItems(value) {
  if (!Array.isArray(value) || value.length === 0) {
    throw badRequest("items wajib berupa array dan tidak kosong");
  }
  return value.map((item, index) => ({
    itemId: parseId(item?.itemId, `items[${index}].itemId`),
    locationId: parseId(item?.locationId, `items[${index}].locationId`),
    qty: parseQty(item?.qty, `items[${index}].qty`),
    condition: parseEnum(item?.condition, CONDITIONS, `items[${index}].condition`, "baik"),
    note: item?.note ?? null,
    movedAt: item?.movedAt ?? null,
  }));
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
      recordedBy: req.body?.recordedBy ?? null,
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
    if (req.body?.recordedBy !== undefined) patch.recordedBy = req.body.recordedBy;

    const updated = await payments.update(parseId(req.params.id, "payment_id"), patch);
    if (!updated) return next(notFound("Pembayaran tidak ditemukan"));
    res.json({ data: updated });
  } catch (err) { handleDbError(err, next, "Data pembayaran tidak valid"); }
};

// --- Stock movements ---
exports.listMovements = async (req, res, next) => {
  try {
    const bookingId = req.query.bookingId ? parseId(req.query.bookingId, "bookingId") : undefined;
    const itemId = req.query.itemId ? parseId(req.query.itemId, "itemId") : undefined;
    const locationId = req.query.locationId ? parseId(req.query.locationId, "locationId") : undefined;
    const type = parseOptionalEnum(req.query.type, MOVEMENT_TYPES, "type");
    const direction = parseOptionalEnum(req.query.direction, DIRECTIONS, "direction");
    res.json({ data: await movements.list({ bookingId, itemId, locationId, type, direction }) });
  } catch (err) { next(err); }
};

exports.getMovementSummary = async (req, res, next) => {
  try {
    const bookingId = parseId(req.query.bookingId, "bookingId");
    res.json({ data: await movements.summaryByBooking(bookingId) });
  } catch (err) { next(err); }
};

exports.getMovement = async (req, res, next) => {
  try {
    const row = await movements.findById(parseId(req.params.id, "movement_id"));
    if (!row) return next(notFound("Pergerakan stok tidak ditemukan"));
    res.json({ data: row });
  } catch (err) { next(err); }
};

exports.createMovement = async (req, res, next) => {
  try {
    const created = await movements.create({
      bookingId: req.body?.bookingId !== undefined && req.body?.bookingId !== null
        ? parseId(req.body.bookingId, "bookingId")
        : null,
      itemId: parseId(req.body?.itemId, "itemId"),
      locationId: parseId(req.body?.locationId, "locationId"),
      type: parseEnum(req.body?.type, MOVEMENT_TYPES, "type"),
      direction: parseEnum(req.body?.direction, DIRECTIONS, "direction"),
      qty: parseQty(req.body?.qty, "qty"),
      condition: parseEnum(req.body?.condition, CONDITIONS, "condition", "baik"),
      movedAt: req.body?.movedAt ?? null,
      note: req.body?.note ?? null,
      recordedBy: req.body?.recordedBy ?? null,
    });
    res.status(201).json({ data: created });
  } catch (err) { handleDbError(err, next, "itemId atau locationId tidak valid"); }
};

// --- Halaman 08: Detail & DP ---
exports.recordDp = async (req, res, next) => {
  try {
    const created = await workflow.recordDp({
      bookingId: parseId(req.body?.bookingId, "bookingId"),
      amount: parseAmount(req.body?.amount, "amount"),
      method: parseEnum(req.body?.method, PAYMENT_METHODS, "method", "tunai"),
      proofRef: req.body?.proofRef ?? null,
      paidAt: req.body?.paidAt ?? null,
      note: req.body?.note ?? null,
      recordedBy: req.body?.recordedBy ?? null,
    });
    res.status(201).json({ data: created });
  } catch (err) { handleDbError(err, next, "bookingId tidak ditemukan"); }
};

// --- Halaman 09: Serah terima ---
exports.recordHandover = async (req, res, next) => {
  try {
    const payment = req.body?.payment || {};
    const result = await workflow.recordHandover({
      bookingId: parseId(req.body?.bookingId, "bookingId"),
      items: normalizeItems(req.body?.items),
      recordedBy: req.body?.recordedBy ?? null,
      payment: {
        amount: parseAmount(payment.amount, "payment.amount"),
        method: parseEnum(payment.method, PAYMENT_METHODS, "payment.method", "tunai"),
        proofRef: payment.proofRef ?? null,
        paidAt: payment.paidAt ?? null,
        note: payment.note ?? null,
      },
    });
    res.status(201).json({ data: result });
  } catch (err) { handleDbError(err, next, "bookingId, itemId, atau locationId tidak valid"); }
};

// --- Halaman 10: Pengembalian dan denda ---
exports.recordReturn = async (req, res, next) => {
  try {
    const raw = req.body?.denda;
    let denda = null;
    if (raw && raw.amount !== undefined && raw.amount !== null && raw.amount !== "") {
      denda = {
        amount: parseAmount(raw.amount, "denda.amount", true),
        method: parseEnum(raw.method, PAYMENT_METHODS, "denda.method", "tunai"),
        proofRef: raw.proofRef ?? null,
        paidAt: raw.paidAt ?? null,
        note: raw.note ?? null,
      };
    }

    const result = await workflow.recordReturn({
      bookingId: parseId(req.body?.bookingId, "bookingId"),
      items: normalizeItems(req.body?.items),
      denda,
      recordedBy: req.body?.recordedBy ?? null,
    });
    res.status(201).json({ data: result });
  } catch (err) { handleDbError(err, next, "bookingId, itemId, atau locationId tidak valid"); }
};
