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

<<<<<<< HEAD
-- ==========================================
-- Tabel pendukung modul Operasional.
-- Menurut pembagian di README, sebagian tabel ini milik modul lain
-- (bookings milik Pesanan, stocks milik Persediaan, payments milik
-- Administrasi Pesanan). Untuk sementara dibuat di sini supaya antrean
-- cuci/packing dan laporan bisa berjalan dan diuji. Saat modul lain
-- masuk, definisi ini yang dipakai bersama dan tidak diduplikasi.
-- ==========================================

-- locations: toko/gudang. Nama masih placeholder karena data asli
-- belum diberikan klien.
CREATE TABLE IF NOT EXISTS locations (
  location_id   INT AUTO_INCREMENT PRIMARY KEY,
  location_name VARCHAR(80)  NOT NULL,
  address       VARCHAR(150) NULL,
  is_active     TINYINT(1)   NOT NULL DEFAULT 1,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
                              ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_locations_name (location_name),
  CONSTRAINT chk_locations_name CHECK (TRIM(location_name) <> '')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- stocks: jumlah unit per alat per lokasi per status.
-- Enam status mengikuti DESIGN.md bagian 4: ready, cuci, packing,
-- tersewa, dialokasikan, rusak.
CREATE TABLE IF NOT EXISTS stocks (
  stock_id    INT AUTO_INCREMENT PRIMARY KEY,
  item_id     INT         NOT NULL,
  location_id INT         NOT NULL,
  status      VARCHAR(20) NOT NULL DEFAULT 'ready',
  qty         INT         NOT NULL DEFAULT 0,
  created_at  DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP
                            ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_stocks_item_location_status (item_id, location_id, status),
  KEY idx_stocks_status (status),
  CONSTRAINT fk_stocks_item FOREIGN KEY (item_id) REFERENCES items(item_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_stocks_location FOREIGN KEY (location_id) REFERENCES locations(location_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_stocks_status CHECK (
    status IN ('ready', 'cuci', 'packing', 'tersewa', 'dialokasikan', 'rusak')
  ),
  CONSTRAINT chk_stocks_qty CHECK (qty >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- bookings: pesanan. Data pelanggan ditulis langsung di sini karena
-- tabel `customers` belum ada. Akan dipisah saat modul Pesanan masuk.
CREATE TABLE IF NOT EXISTS bookings (
  booking_id     INT AUTO_INCREMENT PRIMARY KEY,
  booking_code   VARCHAR(10)   NOT NULL,
  customer_name  VARCHAR(100)  NOT NULL,
  customer_phone VARCHAR(20)   NOT NULL,
  rental_start   DATE          NOT NULL,
  rental_end     DATE          NOT NULL,
  status         VARCHAR(20)   NOT NULL DEFAULT 'menunggu',
  total_amount   DECIMAL(12,2) NOT NULL DEFAULT 0,
  created_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP
                                 ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_bookings_code (booking_code),
  KEY idx_bookings_status (status),
  CONSTRAINT chk_bookings_code CHECK (
    booking_code COLLATE utf8mb4_bin REGEXP '^ALT-[A-Z0-9]{6}$'
  ),
  CONSTRAINT chk_bookings_status CHECK (
    status IN ('menunggu', 'teralokasi', 'dikonfirmasi', 'diserahkan',
               'kembali', 'selesai', 'dibatalkan')
  ),
  CONSTRAINT chk_bookings_tanggal CHECK (rental_end >= rental_start),
  CONSTRAINT chk_bookings_total CHECK (total_amount >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- booking_details: alat per pesanan.
CREATE TABLE IF NOT EXISTS booking_details (
  detail_id     INT AUTO_INCREMENT PRIMARY KEY,
  booking_id    INT           NOT NULL,
  item_id       INT           NOT NULL,
  qty           INT           NOT NULL,
  price_per_day DECIMAL(12,2) NOT NULL,
  UNIQUE KEY uq_booking_details (booking_id, item_id),
  CONSTRAINT fk_booking_details_booking FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_booking_details_item FOREIGN KEY (item_id) REFERENCES items(item_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_booking_details_qty CHECK (qty > 0),
  CONSTRAINT chk_booking_details_harga CHECK (price_per_day >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- stock_movements: riwayat perpindahan dan perubahan status unit.
CREATE TABLE IF NOT EXISTS stock_movements (
  movement_id      INT AUTO_INCREMENT PRIMARY KEY,
  item_id          INT         NOT NULL,
  from_location_id INT         NULL,
  to_location_id   INT         NULL,
  qty              INT         NOT NULL,
  movement_type    VARCHAR(20) NOT NULL,
  note             VARCHAR(150) NULL,
  created_by       INT         NULL,
  created_at       DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_movements_item (item_id),
  KEY idx_movements_created (created_at),
  CONSTRAINT fk_movements_item FOREIGN KEY (item_id) REFERENCES items(item_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_movements_from FOREIGN KEY (from_location_id) REFERENCES locations(location_id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_movements_to FOREIGN KEY (to_location_id) REFERENCES locations(location_id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_movements_user FOREIGN KEY (created_by) REFERENCES users(user_id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT chk_movements_qty CHECK (qty > 0),
  CONSTRAINT chk_movements_type CHECK (
    movement_type IN ('masuk', 'keluar', 'kembali', 'cuci', 'packing', 'pindah', 'rusak')
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- payments: DP, pelunasan, dan denda per pesanan.
CREATE TABLE IF NOT EXISTS payments (
  payment_id   INT AUTO_INCREMENT PRIMARY KEY,
  booking_id   INT           NOT NULL,
  payment_type VARCHAR(20)   NOT NULL,
  amount       DECIMAL(12,2) NOT NULL,
  paid_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  note         VARCHAR(150)  NULL,
  created_at   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_payments_booking_type (booking_id, payment_type),
  KEY idx_payments_paid_at (paid_at),
  CONSTRAINT fk_payments_booking FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_payments_type CHECK (payment_type IN ('dp', 'pelunasan', 'denda')),
  CONSTRAINT chk_payments_amount CHECK (amount >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- damaged_items: barang rusak yang menunggu keputusan penanganan
-- (halaman 16 dan dialog 13b).
CREATE TABLE IF NOT EXISTS damaged_items (
  damage_id   INT AUTO_INCREMENT PRIMARY KEY,
  item_id     INT          NOT NULL,
  location_id INT          NOT NULL,
  qty         INT          NOT NULL,
  description VARCHAR(150) NULL,
  status      VARCHAR(20)  NOT NULL DEFAULT 'dicuci',
  reported_by INT          NULL,
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
                            ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_damaged_status (status),
  CONSTRAINT fk_damaged_item FOREIGN KEY (item_id) REFERENCES items(item_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_damaged_location FOREIGN KEY (location_id) REFERENCES locations(location_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_damaged_user FOREIGN KEY (reported_by) REFERENCES users(user_id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT chk_damaged_qty CHECK (qty > 0),
  CONSTRAINT chk_damaged_status CHECK (status IN ('dicuci', 'diperbaiki', 'dibuang'))
=======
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
>>>>>>> 53a40cbf66d76f788dad781eac25f85ee4535eb9
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;