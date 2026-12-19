-- ==========================================
-- ALERT · Seed data operasional (DEV ONLY)
--
-- Data percobaan untuk antrean cuci, antrean packing, dan laporan.
-- BUKAN data klien. Nama toko, pelanggan, dan nomor telepon karangan.
--
-- Jalankan setelah 01_schema.sql, 02_seed.sql, dan 04_seed_users_dev.sql:
--
--   cmd /c "docker compose exec -T db mysql --default-character-set=utf8mb4 -u root -pRahasiaTeteng alert_db < database\dev\05_seed_operasional_dev.sql"
--
-- Hapus isinya (urutan penting karena foreign key):
--   DELETE FROM stock_movements; DELETE FROM damaged_items;
--   DELETE FROM payments; DELETE FROM booking_details; DELETE FROM bookings;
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

-- ---------- Pesanan percobaan ----------
-- ALT-A1B2C3: sudah dikonfirmasi, masuk antrean packing.
-- ALT-D4E5F6: sudah kembali, masuk antrean cuci.
-- ALT-G7H8I9: selesai, dipakai untuk laporan.
INSERT IGNORE INTO bookings
  (booking_code, customer_name, customer_phone, rental_start, rental_end, status, total_amount)
VALUES
  ('ALT-A1B2C3', 'Rina Percobaan', '081200000001',
   CURDATE() - INTERVAL 2 DAY, CURDATE() + INTERVAL 1 DAY, 'dikonfirmasi', 84000),
  ('ALT-D4E5F6', 'Budi Percobaan', '081200000002',
   CURDATE() - INTERVAL 5 DAY, CURDATE() - INTERVAL 2 DAY, 'kembali', 61000),
  ('ALT-G7H8I9', 'Sari Percobaan', '081200000003',
   CURDATE() - INTERVAL 10 DAY, CURDATE() - INTERVAL 7 DAY, 'selesai', 120000);

INSERT IGNORE INTO booking_details (booking_id, item_id, qty, price_per_day)
SELECT b.booking_id, i.item_id, d.qty, d.harga
FROM (
            SELECT 'ALT-A1B2C3' AS kode, 'tenda-2-orang' AS slug, 2 AS qty, 30000 AS harga
  UNION ALL SELECT 'ALT-A1B2C3', 'kompor-gas',       1, 12000
  UNION ALL SELECT 'ALT-D4E5F6', 'tenda-4-orang',    1, 45000
  UNION ALL SELECT 'ALT-D4E5F6', 'matras-foil',      2,  8000
  UNION ALL SELECT 'ALT-G7H8I9', 'carrier-45l',      2, 20000
) AS d
JOIN bookings b ON b.booking_code = d.kode
JOIN items i ON i.slug = d.slug;

-- ---------- Pembayaran ----------
INSERT IGNORE INTO payments (booking_id, payment_type, amount, paid_at, note)
SELECT b.booking_id, p.tipe, p.jumlah, NOW() - INTERVAL p.hari DAY, p.catatan
FROM (
            SELECT 'ALT-A1B2C3' AS kode, 'dp' AS tipe, 60000 AS jumlah, 2 AS hari, 'DP 50 persen' AS catatan
  UNION ALL SELECT 'ALT-G7H8I9', 'pelunasan', 120000, 7, 'Lunas'
) AS p
JOIN bookings b ON b.booking_code = p.kode;

-- ---------- Riwayat pergerakan stok ----------
INSERT INTO stock_movements
  (item_id, from_location_id, to_location_id, qty, movement_type, note, created_by)
SELECT i.item_id, fl.location_id, tl.location_id, m.qty, m.tipe, m.catatan, u.user_id
FROM (
            SELECT 'tenda-2-orang' AS slug, 'Toko 1' AS dari, NULL AS ke, 2 AS qty,
                   'keluar' AS tipe, 'Keluar untuk ALT-D4E5F6' AS catatan
  UNION ALL SELECT 'tenda-2-orang', 'Toko 1', NULL, 2, 'cuci',    'Masuk antrean cuci ALT-D4E5F6'
  UNION ALL SELECT 'tenda-4-orang', 'Toko 1', NULL, 1, 'keluar',  'Keluar untuk ALT-D4E5F6'
  UNION ALL SELECT 'tenda-2-orang', 'Toko 1', NULL, 2, 'packing', 'Disiapkan untuk ALT-A1B2C3'
  UNION ALL SELECT 'kompor-gas',    'Toko 1', NULL, 1, 'packing', 'Disiapkan untuk ALT-A1B2C3'
  UNION ALL SELECT 'carrier-45l',   'Toko 2', NULL, 1, 'rusak',   'Tali carrier putus'
) AS m
JOIN items i ON i.slug = m.slug
LEFT JOIN locations fl ON fl.location_name = m.dari
LEFT JOIN locations tl ON tl.location_name = m.ke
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
