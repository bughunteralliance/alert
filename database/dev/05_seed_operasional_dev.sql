-- ==========================================
-- ALERT · Seed data operasional (DEV ONLY)
--
-- Data percobaan untuk antrean cuci, antrean packing, dan laporan.
-- BUKAN data klien. Nama toko, pelanggan, dan nomor telepon karangan.
--
-- Jalankan setelah 01_schema.sql, 02_seed.sql, 03_seed_dev.sql, dan
-- 04_seed_users_dev.sql. Nilai DB_PASS dimuat dari .env, jangan ditulis
-- di file ini:
--
--   docker compose exec -T db mysql --default-character-set=utf8mb4 \
--     -u root -p"$DB_PASS" alert_db < database/dev/05_seed_operasional_dev.sql
--
-- Hapus isinya (urutan penting karena foreign key):
--   DELETE FROM stock_movements; DELETE FROM damaged_items;
--   DELETE FROM payments; DELETE FROM booking_details;
--   DELETE FROM bookings; DELETE FROM customers;
--   DELETE FROM stocks; DELETE FROM locations;
-- ==========================================

SET NAMES utf8mb4;

-- ---------- Lokasi (placeholder) ----------
INSERT IGNORE INTO locations (location_name, address) VALUES
  ('Toko 1', '[alamat toko 1]'),
  ('Toko 2', '[alamat toko 2]');

-- ---------- Stok per status ----------
INSERT IGNORE INTO stocks (item_id, location_id, status, qty)
SELECT i.item_id, l.location_id, s.status, s.qty
FROM (
            SELECT 'tenda-2-orang' AS slug, 'Toko 1' AS lokasi, 'ready' AS status, 5 AS qty
  UNION ALL SELECT 'tenda-2-orang',        'Toko 2', 'ready',        3
  UNION ALL SELECT 'tenda-4-orang',        'Toko 1', 'ready',        4
  UNION ALL SELECT 'tenda-4-orang',        'Toko 1', 'tersewa',      2
  UNION ALL SELECT 'tenda-6-orang',        'Toko 1', 'ready',        2
  UNION ALL SELECT 'matras-foil',          'Toko 1', 'ready',        8
  UNION ALL SELECT 'matras-angin',         'Toko 2', 'dialokasikan', 1
  UNION ALL SELECT 'sleeping-bag-standar', 'Toko 1', 'ready',        6
  UNION ALL SELECT 'sleeping-bag-polar',   'Toko 2', 'cuci',         1
  UNION ALL SELECT 'carrier-45l',          'Toko 2', 'rusak',        1
  UNION ALL SELECT 'kompor-gas',           'Toko 1', 'packing',      1
  UNION ALL SELECT 'nesting-cook-set',     'Toko 1', 'ready',        3
  UNION ALL SELECT 'jas-hujan',            'Toko 1', 'ready',       20
  UNION ALL SELECT 'air-tray',             'Toko 1', 'ready',       15
  UNION ALL SELECT 'tenda-2-orang',        'Toko 1', 'cuci',         2
) AS s
JOIN items i ON i.slug = s.slug
JOIN locations l ON l.location_name = s.lokasi;

-- ---------- Pelanggan percobaan ----------
-- Harus masuk sebelum bookings karena bookings memakai customer_id.
INSERT IGNORE INTO customers (customer_name, phone, customer_type, address) VALUES
  ('Rina Percobaan', '081200000001', 'Perorangan', '[alamat percobaan]'),
  ('Budi Percobaan', '081200000002', 'Perorangan', '[alamat percobaan]'),
  ('Sari Percobaan', '081200000003', 'Perorangan', '[alamat percobaan]');

-- ---------- Pesanan percobaan ----------
-- KODE DI BAWAH HARUS LOLOS booking-code.js. Alfabetnya
-- ABCDEFGHJKLMNPQRSTUVWXYZ23456789 - tanpa 0, 1, I, dan O, karena pelanggan
-- membaca kode ini dari layar dan sering tertukar saat mengetik ulang.
-- Kode seed yang memakai karakter terlarang akan DITOLAK isValid(), sehingga
-- halaman 05 menjawab "tidak ditemukan" padahal barisnya ada di database.
-- Ini pernah terjadi: ALT-A1B2C3 (ada '1') dan ALT-G7H8I9 (ada 'I') selalu 404.
--
-- ALT-A2B3C4: akan datang, sudah dikonfirmasi, masuk antrean packing.
-- ALT-D4E5F6: sudah kembali, selesai.
-- ALT-G7H8J9: selesai, dipakai untuk laporan.
--
-- Tanggal ditulis eksplisit per baris, bukan selisih hari yang bisa
-- terbalik: rental_end < rental_start ditolak chk_booking_dates, dan
-- INSERT IGNORE membuang barisnya tanpa suara.
INSERT IGNORE INTO bookings
  (booking_code, customer_id, pickup_location_id, booking_date,
   rental_start, rental_end, pickup_date, actual_return_date,
   penalty_amount, booking_status, total_amount)
SELECT b.booking_code, c.customer_id, l.location_id, b.dibuat,
       b.mulai, b.selesai, b.pickup, b.kembali, 0, b.status, b.total
FROM (
            SELECT 'ALT-A2B3C4' AS booking_code, '081200000001' AS phone,
                   'Toko 1' AS lokasi,
                   NOW() - INTERVAL 2 DAY AS dibuat,
                   DATE_ADD(CURDATE(), INTERVAL 2 DAY) AS mulai,
                   DATE_ADD(CURDATE(), INTERVAL 4 DAY) AS selesai,
                   DATE_ADD(CURDATE(), INTERVAL 2 DAY) AS pickup,
                   CAST(NULL AS DATE) AS kembali,
                   'Terkonfirmasi' AS status, 84000 AS total
  UNION ALL SELECT 'ALT-D4E5F6', '081200000002', 'Toko 1',
                   NOW() - INTERVAL 5 DAY,
                   DATE_SUB(CURDATE(), INTERVAL 5 DAY),
                   DATE_SUB(CURDATE(), INTERVAL 2 DAY),
                   DATE_SUB(CURDATE(), INTERVAL 5 DAY),
                   DATE_SUB(CURDATE(), INTERVAL 2 DAY),
                   'Selesai', 61000
  UNION ALL SELECT 'ALT-G7H8J9', '081200000003', 'Toko 2',
                   NOW() - INTERVAL 10 DAY,
                   DATE_SUB(CURDATE(), INTERVAL 10 DAY),
                   DATE_SUB(CURDATE(), INTERVAL 7 DAY),
                   DATE_SUB(CURDATE(), INTERVAL 10 DAY),
                   DATE_SUB(CURDATE(), INTERVAL 7 DAY),
                   'Selesai', 120000
) AS b
JOIN customers c ON c.phone = b.phone
JOIN locations l ON l.location_name = b.lokasi;

-- ---------- Rincian pesanan ----------
-- subtotal WAJIB diisi karena ERD menjadikannya NOT NULL.
INSERT IGNORE INTO booking_details
  (booking_id, item_id, location_id, quantity, rental_price, subtotal)
SELECT b.booking_id, i.item_id, l.location_id, d.qty, d.harga, d.qty * d.harga
FROM (
            SELECT 'ALT-A2B3C4' AS kode, 'tenda-2-orang' AS slug, 'Toko 1' AS lokasi,
                   2 AS qty, 30000 AS harga
  UNION ALL SELECT 'ALT-A2B3C4', 'kompor-gas',    'Toko 1', 1, 12000
  UNION ALL SELECT 'ALT-D4E5F6', 'tenda-4-orang', 'Toko 1', 1, 45000
  UNION ALL SELECT 'ALT-D4E5F6', 'matras-foil',   'Toko 1', 2,  8000
  UNION ALL SELECT 'ALT-G7H8J9', 'carrier-45l',   'Toko 2', 2, 20000
) AS d
JOIN bookings b ON b.booking_code = d.kode
JOIN items i ON i.slug = d.slug
JOIN locations l ON l.location_name = d.lokasi;

-- ---------- Pembayaran ----------
-- status 'lunas' karena baris ini mewakili uang yang sudah masuk.
-- Tanpa UNIQUE (booking_id, payment_type), pengulangan dicegah NOT EXISTS.
INSERT INTO payments (booking_id, payment_type, amount, method, status, paid_at, note)
SELECT b.booking_id, p.tipe, p.jumlah, 'tunai', 'lunas',
       NOW() - INTERVAL p.hari DAY, p.catatan
FROM (
            SELECT 'ALT-A2B3C4' AS kode, 'dp' AS tipe, 60000 AS jumlah, 2 AS hari,
                   'DP 50 persen' AS catatan
  UNION ALL SELECT 'ALT-G7H8J9', 'pelunasan', 120000, 7, 'Lunas'
) AS p
JOIN bookings b ON b.booking_code = p.kode
WHERE NOT EXISTS (
  SELECT 1 FROM payments pay
  WHERE pay.booking_id = b.booking_id
    AND pay.payment_type = p.tipe
    AND pay.note = p.catatan
);

-- ---------- Riwayat pergerakan stok ----------
-- Bentuk mengikuti stock_movements versi modul pesanan: satu baris per
-- kejadian dengan booking_id, arah, dan kondisi unit.
INSERT INTO stock_movements
  (booking_id, item_id, location_id, movement_type, direction, qty,
   item_condition, moved_at, note, recorded_by)
SELECT b.booking_id, i.item_id, l.location_id, m.tipe, m.arah, m.qty,
       m.kondisi, NOW() - INTERVAL m.hari DAY, m.catatan, u.user_id
FROM (
            SELECT 'ALT-D4E5F6' AS kode, 'tenda-2-orang' AS slug, 'Toko 1' AS lokasi,
                   2 AS qty, 'serah_terima' AS tipe, 'keluar' AS arah,
                   'baik' AS kondisi, 5 AS hari, 'Keluar untuk ALT-D4E5F6' AS catatan
  UNION ALL SELECT 'ALT-D4E5F6', 'tenda-2-orang', 'Toko 1', 2, 'pengembalian', 'masuk', 'baik', 2, 'Masuk antrean cuci ALT-D4E5F6'
  UNION ALL SELECT 'ALT-D4E5F6', 'tenda-4-orang', 'Toko 1', 1, 'serah_terima', 'keluar', 'baik', 5, 'Keluar untuk ALT-D4E5F6'
  UNION ALL SELECT 'ALT-D4E5F6', 'tenda-4-orang', 'Toko 1', 1, 'pengembalian', 'masuk', 'baik', 2, 'Kembali dari ALT-D4E5F6'
  UNION ALL SELECT 'ALT-A2B3C4', 'tenda-2-orang', 'Toko 1', 2, 'alokasi', 'keluar', 'baik', 1, 'Disiapkan untuk ALT-A2B3C4'
  UNION ALL SELECT 'ALT-A2B3C4', 'kompor-gas',    'Toko 1', 1, 'alokasi', 'keluar', 'baik', 1, 'Disiapkan untuk ALT-A2B3C4'
  UNION ALL SELECT NULL,        'carrier-45l',   'Toko 2', 1, 'rusak', 'keluar', 'rusak_berat', 3, 'Tali carrier putus'
) AS m
JOIN items i ON i.slug = m.slug
JOIN locations l ON l.location_name = m.lokasi
LEFT JOIN bookings b ON b.booking_code = m.kode
LEFT JOIN users u ON u.username = 'admin'
WHERE NOT EXISTS (
  SELECT 1 FROM stock_movements sm WHERE sm.note = m.catatan
);

-- ---------- Barang rusak ----------
INSERT INTO damaged_items (item_id, location_id, qty, description, status, reported_by)
SELECT i.item_id, l.location_id, 1, 'Tali carrier putus', 'dicuci', u.user_id
FROM items i
JOIN locations l ON l.location_name = 'Toko 2'
LEFT JOIN users u ON u.username = 'admin'
WHERE i.slug = 'carrier-45l'
  AND NOT EXISTS (
    SELECT 1 FROM damaged_items d WHERE d.description = 'Tali carrier putus'
  );
