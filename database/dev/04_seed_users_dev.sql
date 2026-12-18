-- ==========================================
-- ALERT · Seed akun percobaan (DEV ONLY)
--
-- BUKAN akun produksi. Password default akun di bawah:
--   username: admin
--   password: admin123
-- Hash bcrypt dibuat dengan bcryptjs (cost 10), sesuai dependensi backend.
--
-- File ini ada di subfolder `database/dev/` supaya TIDAK ikut dijalankan
-- otomatis oleh entrypoint MySQL. Jalankan manual setelah 01_schema.sql
-- dan 02_seed.sql:
--
--   cmd /c "docker compose exec -T db mysql --default-character-set=utf8mb4 -u root -pRahasiaTeteng alert_db < database\dev\04_seed_users_dev.sql"
--
-- Hapus akun percobaan dengan:  DELETE FROM users WHERE username = 'admin';
-- ==========================================

SET NAMES utf8mb4;

-- INSERT IGNORE + SELECT supaya idempoten dan role_id selalu diambil dari
-- tabel roles, bukan angka yang ditulis manual.
INSERT IGNORE INTO users (role_id, username, full_name, password_hash, is_active)
SELECT role_id, 'admin', 'Admin Percobaan',
       '$2b$10$8.WBeRZjY.yBlcPD5AE/HObYYGDH3lohZFcLXH6COhUzJHRF7USkG', 1
FROM roles
WHERE role_name = 'admin';
