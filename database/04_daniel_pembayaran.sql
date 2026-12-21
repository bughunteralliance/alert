-- ==========================================
-- ALERT · Modul Administrasi Pesanan & Pembayaran (Daniel)
-- ==========================================
-- Dijalankan setelah 01_schema.sql dan 02_seed.sql. Entrypoint MySQL membaca
-- berkas *.sql di folder database/ sesuai urutan nama saat volume kosong,
-- jadi berkas 04_... ikut terpasang otomatis.
--
-- Cakupan:
--   payments        -> halaman 08 (DP), 09 (pelunasan), 10 (denda)
--   stock_movements -> halaman 08 (alokasi), 09 (serah terima), 10 (pengembalian)
--
-- Beberapa tabel menjadi milik modul lain: bookings (Alung), items/locations/
-- stocks (Vico), dan users (Aang). Semua kolom lintas modul sengaja dibuat
-- tanpa FOREIGN KEY agar berkas ini bisa dijalankan sendiri pada cabang
-- Daniel. Perintah ALTER TABLE untuk menambahkan FK ada di bagian akhir.

SET NAMES utf8mb4;

-- Pembayaran pesanan: DP, pelunasan saat serah terima, dan denda saat kembali.
-- Status "DP belum masuk" pada halaman 08 dibaca dari ketiadaan baris
-- payment_type = 'dp' dengan status = 'lunas'.
CREATE TABLE IF NOT EXISTS payments (
  payment_id   INT AUTO_INCREMENT PRIMARY KEY,
  booking_id   INT NOT NULL,
  payment_type ENUM('dp', 'pelunasan', 'denda') NOT NULL,
  amount       DECIMAL(12,2) NOT NULL,
  method       ENUM('tunai', 'transfer', 'qris') NOT NULL DEFAULT 'tunai',
  status       ENUM('menunggu', 'lunas', 'gagal', 'dibatalkan') NOT NULL DEFAULT 'menunggu',
  proof_ref    VARCHAR(100) NULL,
  paid_at      DATETIME NULL,
  note         VARCHAR(255) NULL,
  recorded_by  INT NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_payments_booking (booking_id),
  KEY idx_payments_type (payment_type),
  KEY idx_payments_status (status),
  CONSTRAINT chk_payments_amount CHECK (amount > 0),
  CONSTRAINT chk_payments_paid CHECK (status <> 'lunas' OR paid_at IS NOT NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Riwayat pergerakan unit alat per pesanan.
-- Baris dibuat untuk alokasi (08), serah terima (09), pengembalian (10),
-- serta rusak/hilang yang ditemukan saat pemeriksaan pengembalian.
-- Arah 'keluar' mengurangi stok siap pakai, arah 'masuk' menambahnya.
-- Pembaruan angka stocks.qty_available bukan tanggung jawab tabel ini.
-- Modul Persediaan (Vico) yang mengelola angka stok setelah integrasi cabang.
CREATE TABLE IF NOT EXISTS stock_movements (
  movement_id    INT AUTO_INCREMENT PRIMARY KEY,
  booking_id     INT NULL,
  item_id        INT NOT NULL,
  location_id    INT NOT NULL,
  movement_type  ENUM('alokasi', 'serah_terima', 'pengembalian', 'rusak', 'hilang', 'penyesuaian') NOT NULL,
  direction      ENUM('keluar', 'masuk') NOT NULL,
  qty            INT NOT NULL,
  item_condition ENUM('baik', 'rusak_ringan', 'rusak_berat', 'hilang') NOT NULL DEFAULT 'baik',
  moved_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  note           VARCHAR(255) NULL,
  recorded_by    INT NULL,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_movements_booking (booking_id),
  KEY idx_movements_item (item_id),
  KEY idx_movements_location (location_id),
  KEY idx_movements_type (movement_type),
  KEY idx_movements_moved_at (moved_at),
  CONSTRAINT chk_movements_qty CHECK (qty > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ==========================================
-- FK lintas modul: jalankan setelah tabel terkait tersedia
-- ==========================================
-- ALTER TABLE payments
--   ADD CONSTRAINT fk_payments_booking
--   FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
--   ON UPDATE CASCADE ON DELETE RESTRICT;
--
-- ALTER TABLE stock_movements
--   ADD CONSTRAINT fk_movements_booking
--   FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
--   ON UPDATE CASCADE ON DELETE RESTRICT;
--
-- ALTER TABLE stock_movements
--   ADD CONSTRAINT fk_movements_item
--   FOREIGN KEY (item_id) REFERENCES items(item_id)
--   ON UPDATE CASCADE ON DELETE RESTRICT;
--
-- ALTER TABLE stock_movements
--   ADD CONSTRAINT fk_movements_location
--   FOREIGN KEY (location_id) REFERENCES locations(location_id)
--   ON UPDATE CASCADE ON DELETE RESTRICT;
