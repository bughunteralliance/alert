-- ==========================================
-- ALERT · Schema database (MySQL 8.0)
-- Dijalankan otomatis oleh mysql:8.0 saat volume kosong
-- (./database di-mount ke /docker-entrypoint-initdb.d).
--
-- Bentuk kolom mengikuti ERD yang disepakati tim (Tugas 6).
-- Tabel modul katalog (customers, bookings, booking_details) sudah
-- mengikuti ERD. Tabel modul lain (locations, stocks, payments,
-- stock_movements, damaged_items) masih versi modul masing-masing.
--
-- Urutan tabel penting: foreign key menunjuk tabel yang harus sudah ada.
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
  description   VARCHAR(500)  NULL,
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


-- item_images: gambar tambahan alat (maksimal 4 per alat, dijaga di kode).
-- Gambar utama tetap di `items.image_url`; tabel ini hanya untuk galeri.
-- ON DELETE CASCADE: gambar ikut terhapus saat alatnya dihapus.
CREATE TABLE IF NOT EXISTS item_images (
  image_id   INT          AUTO_INCREMENT PRIMARY KEY,
  item_id    INT          NOT NULL,
  image_url  VARCHAR(255) NOT NULL,
  sort_order TINYINT      NOT NULL DEFAULT 0,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_item_images (item_id, sort_order),
  CONSTRAINT fk_item_images_item FOREIGN KEY (item_id) REFERENCES items(item_id)
    ON UPDATE CASCADE ON DELETE CASCADE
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
--
-- PENYIMPANGAN DISENGAJA DARI ERD: `is_active` tidak ada di ERD, tetapi
-- dipakai autentikasi.service.js dan users.service.js untuk menonaktifkan
-- akun tanpa menghapus riwayatnya. Kolom `full_name` juga tetap memakai
-- nama itu, bukan `name` seperti di ERD, karena sudah dipakai kode dan seed
-- yang berjalan. Jangan diubah tanpa mengubah ketiga berkas itu sekaligus.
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


-- ==========================================
-- Tabel pendukung modul lain yang untuk sementara ikut didefinisikan di
-- sini supaya antrean cuci/packing dan laporan bisa berjalan dan diuji:
-- locations, stocks, damaged_items (Persediaan), payments dan
-- stock_movements (Pesanan). Saat branch modulnya masuk, definisi ini
-- yang dipakai bersama dan tidak diduplikasi.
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
--   * `pickup_location_id` punya FOREIGN KEY ke `locations`.
--     Sebelumnya ditunda karena tabel `locations` belum ada. Sekarang
--     ada, jadi FK-nya dipasang di file yang sama. Sudah diuji: nilai
--     lokasi yang tidak terdaftar ditolak database.
CREATE TABLE IF NOT EXISTS bookings (
  booking_id         INT AUTO_INCREMENT PRIMARY KEY,
  booking_code       VARCHAR(12)   NOT NULL,
  customer_id        INT           NOT NULL,
  pickup_location_id INT           NOT NULL,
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
  CONSTRAINT fk_bookings_locations FOREIGN KEY (pickup_location_id)
    REFERENCES locations(location_id)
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

-- booking_details: alat per pesanan.
-- Bentuk kolom dari ERD.sql yang disepakati tim. Tabel ini belum ada
-- di branch mana pun, jadi DDL-nya diturunkan langsung dari ERD.
-- `location_id` = lokasi asal unit yang dipesan.
--
-- Kenapa ON DELETE RESTRICT, bukan CASCADE seperti pola tabel anak biasa:
-- `payments` juga menunjuk `bookings` dengan RESTRICT. Kalau detailnya
-- CASCADE tapi pembayarannya RESTRICT, menghapus satu pesanan bisa berhasil
-- di satu sisi dan gagal di sisi lain, dan tebakannya membingungkan.
-- Sistem ini mencatat uang, jadi penghapusan pesanan harus disengaja:
-- hapus pembayaran dan detailnya lebih dulu, baru pesanannya.
CREATE TABLE IF NOT EXISTS booking_details (
  detail_id    INT AUTO_INCREMENT PRIMARY KEY,
  booking_id   INT           NOT NULL,
  item_id      INT           NOT NULL,
  location_id  INT           NOT NULL,
  quantity     INT           NOT NULL,
  rental_price DECIMAL(12,2) NOT NULL,
  subtotal     DECIMAL(12,2) NOT NULL,
  UNIQUE KEY uq_booking_details (booking_id, item_id),
  KEY idx_details_item (item_id),
  CONSTRAINT fk_details_booking FOREIGN KEY (booking_id)
    REFERENCES bookings(booking_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_details_item FOREIGN KEY (item_id)
    REFERENCES items(item_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_details_location FOREIGN KEY (location_id)
    REFERENCES locations(location_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_detail_quantity CHECK (quantity > 0),
  CONSTRAINT chk_detail_price CHECK (rental_price >= 0 AND subtotal >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- stock_movements: riwayat unit keluar/masuk per pesanan (halaman 08-10).
--
-- PENYIMPANGAN DISENGAJA DARI ERD: bentuk awal ERD hanya mencatat
-- perpindahan antar lokasi (from_location_id, to_location_id). Modul
-- pesanan butuh satu baris per kejadian serah terima/pengembalian dengan
-- booking_id, arah, kondisi unit, dan waktu kejadian, sehingga kolomnya
-- diganti. `location_id` = lokasi unit yang keluar/masuk. Jangan diubah
-- tanpa mengubah stock-movements.service.js sekaligus.
CREATE TABLE IF NOT EXISTS stock_movements (
  movement_id    INT AUTO_INCREMENT PRIMARY KEY,
  booking_id     INT         NULL,
  item_id        INT         NOT NULL,
  location_id    INT         NOT NULL,
  movement_type  VARCHAR(20) NOT NULL,
  direction      VARCHAR(10) NOT NULL,
  qty            INT         NOT NULL,
  item_condition VARCHAR(20) NOT NULL DEFAULT 'baik',
  moved_at       DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  note           VARCHAR(255) NULL,
  recorded_by    INT         NULL,
  created_at     DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP
                               ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_movements_booking (booking_id),
  KEY idx_movements_item (item_id),
  KEY idx_movements_location (location_id),
  KEY idx_movements_type (movement_type),
  KEY idx_movements_moved_at (moved_at),
  CONSTRAINT fk_movements_booking FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_movements_item FOREIGN KEY (item_id) REFERENCES items(item_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_movements_location FOREIGN KEY (location_id) REFERENCES locations(location_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_movements_user FOREIGN KEY (recorded_by) REFERENCES users(user_id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT chk_movements_qty CHECK (qty > 0),
  CONSTRAINT chk_movements_type CHECK (
    movement_type IN ('alokasi', 'serah_terima', 'pengembalian', 'rusak', 'hilang', 'penyesuaian')
  ),
  CONSTRAINT chk_movements_direction CHECK (direction IN ('keluar', 'masuk')),
  CONSTRAINT chk_movements_condition CHECK (
    item_condition IN ('baik', 'rusak_ringan', 'rusak_berat', 'hilang')
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- payments: DP, pelunasan, dan denda per pesanan (halaman 08-10).
--
-- PENYIMPANGAN DISENGAJA DARI ERD: ERD hanya punya payment_type, amount,
-- paid_at, dan note. Modul pesanan menambah method, status, proof_ref,
-- recorded_by, dan updated_at untuk mencatat pembayaran yang belum lunas
-- serta siapa yang mencatatnya. Tidak ada UNIQUE (booking_id, payment_type):
-- satu pesanan bisa punya lebih dari satu baris untuk tipe yang sama
-- (misalnya denda bertahap atau DP ulang setelah gagal). Duplikasi dijaga
-- di payments.service.js. Kolom payment_type dan amount tetap dipertahankan
-- karena laporan operasional (operasional.service.js) membacanya.
CREATE TABLE IF NOT EXISTS payments (
  payment_id   INT AUTO_INCREMENT PRIMARY KEY,
  booking_id   INT           NOT NULL,
  payment_type VARCHAR(20)   NOT NULL,
  amount       DECIMAL(12,2) NOT NULL,
  method       VARCHAR(20)   NOT NULL DEFAULT 'tunai',
  status       VARCHAR(20)   NOT NULL DEFAULT 'menunggu',
  proof_ref    VARCHAR(100)  NULL,
  paid_at      DATETIME      NULL,
  note         VARCHAR(255)  NULL,
  recorded_by  INT           NULL,
  created_at   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP
                             ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_payments_booking (booking_id),
  KEY idx_payments_type (payment_type),
  KEY idx_payments_status (status),
  KEY idx_payments_paid_at (paid_at),
  CONSTRAINT fk_payments_booking FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_payments_user FOREIGN KEY (recorded_by) REFERENCES users(user_id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT chk_payments_type CHECK (payment_type IN ('dp', 'pelunasan', 'denda')),
  CONSTRAINT chk_payments_method CHECK (method IN ('tunai', 'transfer', 'qris')),
  CONSTRAINT chk_payments_status CHECK (
    status IN ('menunggu', 'lunas', 'gagal', 'dibatalkan')
  ),
  CONSTRAINT chk_payments_amount CHECK (amount > 0),
  CONSTRAINT chk_payments_paid CHECK (status <> 'lunas' OR paid_at IS NOT NULL)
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
