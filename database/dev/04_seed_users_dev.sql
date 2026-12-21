-- ==========================================
-- ALERT · Seed akun percobaan (DEV ONLY)
--
-- BUKAN akun produksi. Semua akun di bawah memakai password: admin123
--   admin    -> admin
--   cuci     -> tim_cuci
--   packing  -> tim_packing
--   pemilik  -> pemilik
--   gudang   -> kepala_gudang
-- Hash bcrypt dibuat dengan bcryptjs (cost 10), sesuai dependensi backend.
--
-- File ini ada di subfolder `database/dev/` supaya TIDAK ikut dijalankan
-- otomatis oleh entrypoint MySQL. Jalankan manual setelah 01_schema.sql
-- dan 02_seed.sql. Nilai DB_PASS dimuat dari .env, jangan ditulis
-- di file ini:
--
--   docker compose exec -T db mysql --default-character-set=utf8mb4 \
--     -u root -p"$DB_PASS" alert_db < database/dev/04_seed_users_dev.sql
--
-- Hapus akun percobaan dengan:  DELETE FROM users WHERE username = 'admin';
-- ==========================================

SET NAMES utf8mb4;

-- INSERT IGNORE + JOIN supaya idempoten dan role_id selalu diambil dari
-- tabel roles, bukan angka yang ditulis manual.
INSERT IGNORE INTO users (role_id, username, full_name, password_hash, is_active)
SELECT r.role_id, a.username, a.full_name, a.password_hash, 1
FROM (
            SELECT 'admin'   AS username, 'Admin Percobaan'         AS full_name, 'admin'         AS role_name,
                   '$2b$10$8.WBeRZjY.yBlcPD5AE/HObYYGDH3lohZFcLXH6COhUzJHRF7USkG' AS password_hash
  UNION ALL SELECT 'cuci',    'Tim Cuci Percobaan',     'tim_cuci',
                   '$2b$10$8.WBeRZjY.yBlcPD5AE/HObYYGDH3lohZFcLXH6COhUzJHRF7USkG'
  UNION ALL SELECT 'packing', 'Tim Packing Percobaan',  'tim_packing',
                   '$2b$10$8.WBeRZjY.yBlcPD5AE/HObYYGDH3lohZFcLXH6COhUzJHRF7USkG'
  UNION ALL SELECT 'pemilik', 'Pemilik Percobaan',      'pemilik',
                   '$2b$10$8.WBeRZjY.yBlcPD5AE/HObYYGDH3lohZFcLXH6COhUzJHRF7USkG'
  UNION ALL SELECT 'gudang',  'Kepala Gudang Percobaan', 'kepala_gudang',
                   '$2b$10$8.WBeRZjY.yBlcPD5AE/HObYYGDH3lohZFcLXH6COhUzJHRF7USkG'
) AS a
JOIN roles r ON r.role_name = a.role_name;
