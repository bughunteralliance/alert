// modules/pesanan/workflow.service.js
// Alur kerja halaman 08 (DP), 09 (serah terima), dan 10 (pengembalian).
// Beberapa baris ditulis dalam satu transaksi agar tidak ada pembayaran tanpa
// riwayat pergerakan, atau sebaliknya.

const pool = require("../../db/pool");
const payments = require("./payments.service");
const movements = require("./stock-movements.service");

async function withTransaction(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

// Halaman 08: DP dianggap masuk saat baris pembayaran dibuat.
exports.recordDp = async (data) =>
  payments.create({
    ...data,
    type: "dp",
    status: "lunas",
    paidAt: data.paidAt ?? new Date(),
  });

// Halaman 09: catat unit yang diserahkan + pembayaran pelunasan.
exports.recordHandover = async ({ bookingId, items, payment, recordedBy }) =>
  withTransaction(async (conn) => {
    const createdMovements = [];
    for (const item of items) {
      createdMovements.push(
        await movements.create(
          {
            bookingId,
            itemId: item.itemId,
            locationId: item.locationId,
            type: "serah_terima",
            direction: "keluar",
            qty: item.qty,
            condition: item.condition,
            note: item.note,
            movedAt: item.movedAt,
            recordedBy,
          },
          conn
        )
      );
    }

    const createdPayment = await payments.create(
      {
        bookingId,
        type: "pelunasan",
        amount: payment.amount,
        method: payment.method,
        status: "lunas",
        proofRef: payment.proofRef,
        paidAt: payment.paidAt ?? new Date(),
        note: payment.note,
        recordedBy,
      },
      conn
    );

    return { movements: createdMovements, payment: createdPayment };
  });

// Halaman 10: perbandingan kelengkapan + denda (bila ada).
exports.recordReturn = async ({ bookingId, items, denda, recordedBy }) =>
  withTransaction(async (conn) => {
    const createdMovements = [];
    for (const item of items) {
      let type = "pengembalian";
      let direction = "masuk";
      if (item.condition === "hilang") {
        type = "hilang";
        direction = "keluar";
      } else if (item.condition.startsWith("rusak")) {
        type = "rusak";
      }

      createdMovements.push(
        await movements.create(
          {
            bookingId,
            itemId: item.itemId,
            locationId: item.locationId,
            type,
            direction,
            qty: item.qty,
            condition: item.condition,
            note: item.note,
            movedAt: item.movedAt,
            recordedBy,
          },
          conn
        )
      );
    }

    let createdPayment = null;
    if (denda && Number(denda.amount) > 0) {
      createdPayment = await payments.create(
        {
          bookingId,
          type: "denda",
          amount: denda.amount,
          method: denda.method || "tunai",
          status: "lunas",
          proofRef: denda.proofRef ?? null,
          paidAt: denda.paidAt ?? new Date(),
          note: denda.note ?? null,
          recordedBy,
        },
        conn
      );
    }

    return { movements: createdMovements, payment: createdPayment };
  });
