-- ==========================================
-- ALERT · Seed percobaan (DEV ONLY)
--
-- BUKAN data klien. Harga di bawah angka bulat karangan untuk menguji
-- tampilan katalog, kecuali Kompor + Gas = Rp 12.000 yang benar-benar
-- disebut klien (wawancara 00:28:05).
-- Spesifikasi sengaja ditulis sebagai placeholder `[...]` sesuai
-- DESIGN.md bagian 10.
--
-- File ini ditaruh di subfolder `database/dev/` supaya TIDAK ikut
-- dijalankan otomatis oleh entrypoint MySQL (entrypoint hanya membaca
-- berkas *.sql di level atas). Jalankan manual:
--
--   PASS=$(grep -E '^DB_PASS=' .env | cut -d= -f2-)
--   docker compose exec -T db mysql -u root -p"$PASS" alert_db \
--     < database/dev/03_seed_dev.sql
--
-- Hapus isinya dengan:  TRUNCATE TABLE items;
-- ==========================================

SET NAMES utf8mb4;

-- 14 baris. 13 aktif, 1 nonaktif (tenda-6-orang) untuk menguji filter
-- is_active di endpoint /api/katalog.
INSERT INTO items
  (item_name, slug, category, description, unit, rental_price, is_consumable, is_package, is_active)
VALUES
  -- Tenda
  ('Tenda 2 Orang',        'tenda-2-orang',      'Tenda',        '[spesifikasi dari klien]',                                    'hari', 30000, 0, 0, 1),
  ('Tenda 4 Orang',        'tenda-4-orang',      'Tenda',        '[spesifikasi dari klien, sengaja dibuat panjang untuk uji pemotongan teks di kartu katalog]', 'hari', 45000, 0, 0, 1),
  ('Tenda 6 Orang',        'tenda-6-orang',      'Tenda',        '[spesifikasi dari klien]',                                    'hari', 60000, 0, 0, 0),

  -- Matras
  ('Matras Foil',          'matras-foil',        'Matras',       '[spesifikasi dari klien]',                                    'hari',  8000, 0, 0, 1),
  ('Matras Angin',         'matras-angin',       'Matras',       '[spesifikasi dari klien]',                                    'hari', 15000, 0, 0, 1),

  -- Sleeping Bag
  ('Sleeping Bag Standar', 'sleeping-bag-standar','Sleeping Bag', '[spesifikasi dari klien]',                                   'hari', 10000, 0, 0, 1),
  ('Sleeping Bag Polar',   'sleeping-bag-polar', 'Sleeping Bag', '[spesifikasi dari klien]',                                    'hari', 15000, 0, 0, 1),

  -- Carrier
  ('Carrier 45L',          'carrier-45l',        'Carrier',      '[spesifikasi dari klien]',                                    'hari', 20000, 0, 0, 1),
  ('Carrier 60L',          'carrier-60l',        'Carrier',      '[spesifikasi dari klien]',                                    'hari', 25000, 0, 0, 1),
  ('Carrier 80L',          'carrier-80l',        'Carrier',      '[spesifikasi dari klien]',                                    'hari', 30000, 0, 0, 1),

  -- Nesting
  ('Kompor + Gas',         'kompor-gas',         'Nesting',      '[spesifikasi dari klien]',                                    'hari', 12000, 0, 1, 1),
  ('Nesting Cook Set',     'nesting-cook-set',   'Nesting',      '[spesifikasi dari klien]',                                    'hari', 20000, 0, 0, 1),

  -- Habis pakai: tidak kembali ke gudang, dijual per buah
  ('Jas Hujan',            'jas-hujan',          'Habis Pakai',  '[spesifikasi dari klien]',                                    'buah',  5000, 1, 0, 1),
  ('Air Tray',             'air-tray',           'Habis Pakai',  '[spesifikasi dari klien]',                                    'buah',  7000, 1, 0, 1);