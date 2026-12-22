// modules/pesanan/stock-movements.controller.js
// Endpoint pergerakan unit alat dan alur kerja halaman 09 (serah terima)
// serta 10 (pengembalian dan denda).

const movements = require("./stock-movements.service");
const workflow = require("./workflow.service");
const payments = require("./payments.service");

const MOVEMENT_TYPES = movements.constants.TYPES;
const DIRECTIONS = movements.constants.DIRECTIONS;
const CONDITIONS = movements.constants.CONDITIONS;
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
      recordedBy: req.session.user.id,
    });
    res.status(201).json({ data: created });
  } catch (err) { handleDbError(err, next, "itemId atau locationId tidak valid"); }
};

// --- Halaman 09: Serah terima ---
exports.recordHandover = async (req, res, next) => {
  try {
    const payment = req.body?.payment || {};
    const result = await workflow.recordHandover({
      bookingId: parseId(req.body?.bookingId, "bookingId"),
      items: normalizeItems(req.body?.items),
      recordedBy: req.session.user.id,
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
      recordedBy: req.session.user.id,
    });
    res.status(201).json({ data: result });
  } catch (err) { handleDbError(err, next, "bookingId, itemId, atau locationId tidak valid"); }
};
