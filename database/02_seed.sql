-- ==========================================
-- ALERT · Seed data
--
-- Sengaja dikosongkan. Harga sewa dan spesifikasi alat belum
-- diberikan klien (lihat DESIGN.md bagian 10). Angka contoh yang
-- ditulis di sini akan terbaca sebagai data asli di katalog.
-- Satu-satunya harga yang benar-benar disebut klien:
--   Kompor + Gas = Rp 12.000
--
-- Diisi setelah data klien masuk, dipisah per kategori.
-- ==========================================

SET NAMES utf8mb4;

-- Peran staf tetap, mengikuti DESIGN.md bagian 5.3.
-- INSERT IGNORE supaya aman dijalankan ulang tanpa menggandakan baris.
INSERT IGNORE INTO roles (role_name, description) VALUES
  ('admin',         'Mengelola pesanan, serah terima, dan pengembalian'),
  ('tim_cuci',      'Mengerjakan antrean cuci alat yang kembali'),
  ('tim_packing',   'Menyiapkan dan mengecek kelengkapan pesanan'),
  ('pemilik',       'Melihat laporan'),
  ('kepala_gudang', 'Mengatur stok per toko dan data master');