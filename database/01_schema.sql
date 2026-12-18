-- ==========================================
-- ALERT · Schema database (MySQL 8.0)
-- Dijalankan otomatis oleh mysql:8.0 saat volume kosong
-- (./database di-mount ke /docker-entrypoint-initdb.d).
--
-- Cakupan saat ini: tabel `items` saja, sesuai pembagian modul.
-- Tabel lain (roles, users, customers, locations, stocks,
-- damaged_items, bookings, booking_details, payments,
-- stock_movements) dikerjakan oleh anggota lain.
-- ==========================================

-- Client mysql dari entrypoint berjalan dengan charset latin1. Tanpa baris
-- ini, literal non-ASCII di CHECK atau seed akan tersimpan rusak.
SET NAMES utf8mb4;

-- items: master alat yang disewakan.
--
-- Catatan rancangan:
--   * `category` sengaja bebas (bukan enum). Chip "Habis Pakai" di
--     katalog BUKAN kategori, melainkan filter atas `is_consumable`.
--     Kategori baru bisa ditambah tanpa migrasi.
--   * `is_consumable` = barang tidak kembali ke gudang (jas hujan,
--     air tray). Tidak punya angka ready.
--   * `is_package` = komponen tidak boleh disewakan terpisah
--     (Kompor + Gas). Tetap punya stok ready dan siklus cuci.
--     Dua dimensi berbeda, jadi dua kolom, bukan satu enum.
--   * `slug` dipakai rute publik /alat/:slug. Format dibatasi
--     huruf kecil, angka, dan tanda hubung tunggal.
CREATE TABLE IF NOT EXISTS items (
  item_id       INT AUTO_INCREMENT PRIMARY KEY,
  item_name     VARCHAR(100)  NOT NULL,
  slug          VARCHAR(60)   NOT NULL,
  category      VARCHAR(50)   NOT NULL,
  spec_short    VARCHAR(150)  NULL,
  unit          VARCHAR(10)   NOT NULL DEFAULT 'hari',
  rental_price  DECIMAL(12,2) NOT NULL,
  image_url     VARCHAR(255)  NULL,
  is_consumable TINYINT(1)    NOT NULL DEFAULT 0,
  is_package    TINYINT(1)    NOT NULL DEFAULT 0,
  is_active     TINYINT(1)    NOT NULL DEFAULT 1,
  created_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP
                                ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_items_slug (slug),
  KEY idx_items_category (category),
  CONSTRAINT chk_items_unit     CHECK (unit IN ('hari', 'buah')),
  CONSTRAINT chk_items_price    CHECK (rental_price >= 0),
  CONSTRAINT chk_items_name     CHECK (TRIM(item_name) <> ''),
  CONSTRAINT chk_items_slug_fmt CHECK (
    slug COLLATE utf8mb4_bin REGEXP '^[a-z0-9]+(-[a-z0-9]+)*$'
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- roles: peran staf. Nama peran mengikuti DESIGN.md bagian 5.3
-- (pengalihan setelah login) dan dipakai untuk menentukan menu serta
-- hak akses. Penolakan akses tetap di server, bukan hanya menyembunyikan menu.
CREATE TABLE IF NOT EXISTS roles (
  role_id      INT AUTO_INCREMENT PRIMARY KEY,
  role_name    VARCHAR(30)  NOT NULL,
  description  VARCHAR(150) NULL,
  created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
                              ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_roles_role_name (role_name),
  CONSTRAINT chk_roles_name CHECK (
    role_name IN ('admin', 'tim_cuci', 'tim_packing', 'pemilik', 'kepala_gudang')
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- users: akun staf untuk login (halaman 06).
-- password_hash menyimpan hash bcrypt (bcryptjs), bukan password asli.
-- Tidak ada kolom penguncian akun: login gagal cukup menampilkan pesan
-- "username atau password salah" sesuai DESIGN.md.
CREATE TABLE IF NOT EXISTS users (
  user_id        INT AUTO_INCREMENT PRIMARY KEY,
  role_id        INT          NOT NULL,
  username       VARCHAR(50)  NOT NULL,
  full_name      VARCHAR(100) NOT NULL,
  password_hash  VARCHAR(255) NOT NULL,
  is_active      TINYINT(1)   NOT NULL DEFAULT 1,
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
                                ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_users_username (username),
  KEY idx_users_role (role_id),
  CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(role_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_users_username CHECK (TRIM(username) <> ''),
  CONSTRAINT chk_users_full_name CHECK (TRIM(full_name) <> ''),
  CONSTRAINT chk_users_password CHECK (TRIM(password_hash) <> '')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;