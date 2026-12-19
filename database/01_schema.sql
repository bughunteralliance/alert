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
-- Wajib dibuat setelah `roles` karena punya FOREIGN KEY ke sana.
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

-- customers: pelanggan penyewa, perorangan maupun instansi.
--
-- Catatan rancangan:
--   * Tanpa FOREIGN KEY keluar. Tabel ini adalah ujung atas hierarki;
--     yang menunjuk ke sini adalah `bookings.customer_id`, bukan
--     sebaliknya. Jadi tabel ini aman dijalankan lebih dulu.
--   * `phone` UNIQUE karena admin mencari pesanan lewat nomor WhatsApp
--     saat pelanggan kehilangan kode pesanan (wireframe 04). Satu nomor
--     = satu pelanggan. Nomor ganda membuat pencarian ambigu.
--   * `customer_type` VARCHAR + CHECK, bukan ENUM, mengikuti ERD dan
--     Tugas 6. Gaya yang sama dipakai `chk_items_unit` di atas.
--   * `chk_customers_org_name` mencegah baris Instansi/Organisasi tanpa
--     nama instansi. Tanpa ini, tagihan tidak punya nama badan yang
--     bisa ditagih.
--   * Tanpa `updated_at`. ERD tidak memintanya, dan kolom yang tidak ada
--     di rancangan tidak boleh dikarang.
CREATE TABLE IF NOT EXISTS customers (
  customer_id       INT AUTO_INCREMENT PRIMARY KEY,
  customer_name     VARCHAR(100) NOT NULL,
  phone             VARCHAR(20)  NOT NULL,
  customer_type     VARCHAR(20)  NOT NULL DEFAULT 'Perorangan',
  organization_name VARCHAR(150) NULL,
  address           VARCHAR(255) NULL,
  created_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_customers_phone (phone),
  CONSTRAINT chk_customers_name     CHECK (TRIM(customer_name) <> ''),
  CONSTRAINT chk_customers_phone    CHECK (TRIM(phone) <> ''),
  CONSTRAINT chk_customers_type     CHECK (
    customer_type IN ('Perorangan', 'Instansi', 'Organisasi')
  ),
  CONSTRAINT chk_customers_org_name CHECK (
    customer_type = 'Perorangan' OR organization_name IS NOT NULL
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- bookings: satu pesanan sewa, milik satu pelanggan.
--
-- Catatan rancangan:
--   * `booking_code` adalah kunci acak yang dipakai pelanggan untuk cek
--     status tanpa login (halaman 04 dan 05). Sengaja BUKAN nomor urut:
--     nomor urut memungkinkan siapa pun membuka pesanan orang lain dengan
--     mencoba angka berikutnya. Format `ALT-` + 6 karakter mengikuti
--     DESIGN.md bagian 10.
--     Format itu TIDAK dipaksakan lewat CHECK: ERD tidak memintanya, dan
--     DDL tidak boleh lebih ketat dari rancangan yang sudah disepakati.
--     Penjagaannya ada di kode pembuat kode pesanan, bukan di database.
--   * `booking_status` hanya berisi lima nilai. Daftar ini sama dengan
--     ERD, Tugas 6, dan README. Tahap kerja staf (serah terima,
--     pengembalian) TIDAK menambah status; keduanya dicatat sebagai
--     `pickup_date` dan `actual_return_date`.
--   * `penalty_amount` dipisah dari `total_amount` supaya denda bisa
--     dihitung ulang saat pengembalian tanpa merusak nilai sewa awal.
--
-- FOREIGN KEY YANG SENGAJA BELUM DIPASANG:
--   `pickup_location_id` seharusnya menunjuk ke `locations(location_id)`,
--   tetapi tabel itu milik modul Persediaan dan belum dibuat. Selama belum
--   ada, kolom ini berdiri sendiri: isinya tidak divalidasi database.
--   Kalau `01_schema.sql` dijalankan dengan FK itu, SELURUH file gagal dan
--   database tidak pernah ter-init. Tambahkan setelah `locations` ada:
--
--     ALTER TABLE bookings
--       ADD CONSTRAINT fk_bookings_locations
--       FOREIGN KEY (pickup_location_id) REFERENCES locations(location_id)
--       ON UPDATE CASCADE ON DELETE RESTRICT;
--
CREATE TABLE IF NOT EXISTS bookings (
  booking_id         INT AUTO_INCREMENT PRIMARY KEY,
  booking_code       VARCHAR(12)   NOT NULL,
  customer_id        INT           NOT NULL,
  pickup_location_id INT           NOT NULL,  -- FK menyusul, lihat catatan di atas
  confirmed_by       INT           NULL,
  booking_date       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  rental_start       DATE          NOT NULL,
  rental_end         DATE          NOT NULL,
  pickup_date        DATE          NULL,
  actual_return_date DATE          NULL,
  penalty_amount     DECIMAL(12,2) NOT NULL DEFAULT 0,
  booking_status     VARCHAR(50)   NOT NULL,
  total_amount       DECIMAL(12,2) NOT NULL,
  UNIQUE KEY uq_bookings_code (booking_code),
  KEY idx_bookings_customer (customer_id),
  KEY idx_bookings_status (booking_status),
  KEY idx_bookings_rental (rental_start, rental_end),
  CONSTRAINT fk_bookings_customers FOREIGN KEY (customer_id)
    REFERENCES customers(customer_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_bookings_users FOREIGN KEY (confirmed_by)
    REFERENCES users(user_id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT chk_booking_status CHECK (
    booking_status IN (
      'Menunggu Konfirmasi', 'Terkonfirmasi', 'Aktif', 'Selesai', 'Dibatalkan'
    )
  ),
  CONSTRAINT chk_booking_dates CHECK (rental_end >= rental_start),
  CONSTRAINT chk_booking_amounts CHECK (penalty_amount >= 0 AND total_amount >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;