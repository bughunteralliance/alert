-- ==========================================
-- ALERT - Skema Database
-- Modul Persediaan & Data Master:
--   items, locations, stocks, damaged_items
-- ==========================================

CREATE TABLE IF NOT EXISTS produk (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nama VARCHAR(100) NOT NULL,
  harga INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Toko / gudang penyimpanan alat
CREATE TABLE IF NOT EXISTS locations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nama VARCHAR(100) NOT NULL,
  alamat VARCHAR(255) NULL,
  telepon VARCHAR(30) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_locations_nama (nama)
);

-- Master alat / barang sewaan
CREATE TABLE IF NOT EXISTS items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(160) NOT NULL,
  nama VARCHAR(120) NOT NULL,
  kategori VARCHAR(60) NULL,
  spesifikasi VARCHAR(255) NULL,
  tarif_per_hari INT NOT NULL,
  is_paket TINYINT(1) NOT NULL DEFAULT 0,
  is_habis_pakai TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_items_slug (slug),
  UNIQUE KEY uq_items_nama (nama)
);

-- Stok alat per toko, dipecah per status unit
CREATE TABLE IF NOT EXISTS stocks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  item_id INT NOT NULL,
  location_id INT NOT NULL,
  ready INT NOT NULL DEFAULT 0,
  cuci INT NOT NULL DEFAULT 0,
  packing INT NOT NULL DEFAULT 0,
  tersewa INT NOT NULL DEFAULT 0,
  dialokasikan INT NOT NULL DEFAULT 0,
  rusak INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_stocks_item_location (item_id, location_id),
  CONSTRAINT fk_stocks_item FOREIGN KEY (item_id) REFERENCES items (id) ON DELETE RESTRICT,
  CONSTRAINT fk_stocks_location FOREIGN KEY (location_id) REFERENCES locations (id) ON DELETE RESTRICT
);

-- Laporan barang rusak, satu baris = satu unit rusak
CREATE TABLE IF NOT EXISTS damaged_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  item_id INT NOT NULL,
  location_id INT NOT NULL,
  uraian VARCHAR(255) NOT NULL,
  tingkat ENUM('ringan', 'berat') NOT NULL,
  tindakan ENUM('perbaiki', 'ganti', 'buang') NULL DEFAULT NULL,
  catatan VARCHAR(255) NULL,
  dilaporkan_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  ditangani_pada TIMESTAMP NULL DEFAULT NULL,
  CONSTRAINT fk_damaged_item FOREIGN KEY (item_id) REFERENCES items (id) ON DELETE RESTRICT,
  CONSTRAINT fk_damaged_location FOREIGN KEY (location_id) REFERENCES locations (id) ON DELETE RESTRICT
);
