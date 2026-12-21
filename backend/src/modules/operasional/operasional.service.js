// modules/operasional/operasional.service.js
// PEMILIK: Aang (modul Autentikasi, Operasional & Pelaporan)
//
// Query untuk antrean cuci, antrean packing, dan laporan.
// Tabel pendukung (stocks, bookings, booking_details, payments,
// damaged_items) untuk sementara didefinisikan di 01_schema.sql.

const pool = require("../../db/pool");

// Status pesanan, single source of truth dari ERD dan README.
const STATUS_PESANAN = [
  "Menunggu Konfirmasi",
  "Terkonfirmasi",
  "Aktif",
  "Selesai",
  "Dibatalkan",
];

// Baris antrean cuci: unit yang sedang berstatus `cuci` (DESIGN.md 12).
exports.antreanCuci = async () => {
  const [rows] = await pool.query(
    `SELECT s.stock_id, s.qty,
            i.item_id, i.item_name, i.slug,
            l.location_id, l.location_name
     FROM stocks s
     JOIN items i ON i.item_id = s.item_id
     JOIN locations l ON l.location_id = s.location_id
     WHERE s.status = 'cuci'
     ORDER BY l.location_name, i.item_name`
  );

  return rows.map((row) => ({
    stockId: row.stock_id,
    itemId: row.item_id,
    itemName: row.item_name,
    slug: row.slug,
    locationId: row.location_id,
    locationName: row.location_name,
    qty: Number(row.qty),
  }));
};

// Pesanan yang perlu dipacking (DESIGN.md 13).
// Dua query, bukan N+1: ambil pesanan dulu, lalu semua detailnya sekaligus.
exports.antreanPacking = async () => {
  const [pesanan] = await pool.query(
    `SELECT b.booking_id, b.booking_code, c.customer_name,
            DATE_FORMAT(b.rental_start, '%Y-%m-%d') AS rental_start,
            DATE_FORMAT(b.rental_end, '%Y-%m-%d') AS rental_end,
            b.booking_status
     FROM bookings b
     JOIN customers c ON c.customer_id = b.customer_id
     WHERE b.booking_status = 'Terkonfirmasi'
     ORDER BY b.rental_start, b.booking_id`
  );

  if (!pesanan.length) return [];

  const id = pesanan.map((p) => p.booking_id);
  const [detail] = await pool.query(
    `SELECT bd.booking_id, bd.quantity,
            i.item_id, i.item_name, i.unit
     FROM booking_details bd
     JOIN items i ON i.item_id = bd.item_id
     WHERE bd.booking_id IN (?)
     ORDER BY i.item_name`,
    [id]
  );

  const perPesanan = new Map();
  for (const d of detail) {
    if (!perPesanan.has(d.booking_id)) perPesanan.set(d.booking_id, []);
    perPesanan.get(d.booking_id).push({
      itemId: d.item_id,
      itemName: d.item_name,
      unit: d.unit,
      qty: Number(d.quantity),
    });
  }

  return pesanan.map((p) => ({
    id: p.booking_id,
    code: p.booking_code,
    customerName: p.customer_name,
    rentalStart: p.rental_start,
    rentalEnd: p.rental_end,
    status: p.booking_status,
    items: perPesanan.get(p.booking_id) || [],
  }));
};

// Ringkasan laporan (DESIGN.md 14). Status yang belum punya transaksi
// tetap dikirim bernilai 0, bukan dihilangkan.
exports.laporan = async () => {
  const [perStatus] = await pool.query(
    `SELECT booking_status, COUNT(*) AS jumlah
     FROM bookings
     GROUP BY booking_status`
  );

  const [perPembayaran] = await pool.query(
    `SELECT payment_type, COUNT(*) AS jumlah, COALESCE(SUM(amount), 0) AS total
     FROM payments
     GROUP BY payment_type`
  );

  const [[rusak]] = await pool.query(
    `SELECT COUNT(*) AS jumlah
     FROM damaged_items
     WHERE status <> 'dibuang'`
  );

  const pesanan = Object.fromEntries(STATUS_PESANAN.map((s) => [s, 0]));
  for (const row of perStatus) {
    if (row.booking_status in pesanan) pesanan[row.booking_status] = Number(row.jumlah);
  }

  const pembayaran = {
    dp: { jumlah: 0, total: 0 },
    pelunasan: { jumlah: 0, total: 0 },
    denda: { jumlah: 0, total: 0 },
  };
  for (const row of perPembayaran) {
    if (row.payment_type in pembayaran) {
      pembayaran[row.payment_type] = {
        jumlah: Number(row.jumlah),
        total: Number(row.total),
      };
    }
  }

  return {
    pesanan: {
      total: Object.values(pesanan).reduce((n, x) => n + x, 0),
      perStatus: pesanan,
    },
    pembayaran,
    barangRusak: Number(rusak.jumlah),
  };
};
