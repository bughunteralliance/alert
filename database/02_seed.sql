-- ==========================================
-- ALERT - Data awal (contoh untuk prototipe)
-- ==========================================

INSERT INTO produk (nama, harga) VALUES
  ('Produk A', 10000),
  ('Produk B', 25000),
  ('Produk C', 50000);

-- Dua toko sesuai wireframe ("habis di kedua toko")
INSERT INTO locations (id, nama, alamat, telepon) VALUES
  (1, 'Toko Utama', NULL, NULL),
  (2, 'Toko Cabang', NULL, NULL);

-- Alat contoh. Harga selain Kompor + Gas adalah angka contoh prototipe.
INSERT INTO items (id, slug, nama, kategori, spesifikasi, tarif_per_hari, is_paket, is_habis_pakai) VALUES
  (1, 'kompor-gas', 'Kompor + Gas', 'Memasak', '1 kompor portable + 1 tabung gas', 12000, 1, 0),
  (2, 'tenda-dome-4-orang', 'Tenda Dome 4 Orang', 'Shelter', 'Kapasitas 4 orang, frame fiberglass', 45000, 0, 0),
  (3, 'sleeping-bag', 'Sleeping Bag', 'Tidur', 'Bahan polar, suhu nyaman 10 derajat', 15000, 0, 0),
  (4, 'carrier-60l', 'Carrier 60L', 'Tas', 'Kapasitas 60 liter, frame internal', 35000, 0, 0),
  (5, 'matras-gulung', 'Matras Gulung', 'Tidur', 'EVA foam, tebal 1 cm', 10000, 0, 0),
  (6, 'headlamp', 'Headlamp', 'Penerangan', 'LED 200 lumen, 3 mode', 12000, 0, 0),
  (7, 'kursi-lipat', 'Kursi Lipat', 'Perlengkapan', 'Aluminium, bisa dilipat', 15000, 0, 0),
  (8, 'gas-kaleng', 'Gas Kaleng', 'Memasak', 'Kaleng 220 g, sekali pakai', 5000, 0, 1);

-- Stok 6 status per alat per toko.
-- Baris 0 tetap disimpan supaya semua kombinasi alat x toko tampil.
INSERT INTO stocks (item_id, location_id, ready, cuci, packing, tersewa, dialokasikan, rusak) VALUES
  (1, 1,  6, 1, 0, 2, 0, 0),
  (1, 2,  3, 0, 1, 1, 1, 0),
  (2, 1,  8, 0, 1, 3, 1, 0),
  (2, 2,  4, 1, 0, 1, 0, 0),
  (3, 1, 12, 2, 0, 4, 0, 1),
  (3, 2,  6, 0, 1, 2, 0, 0),
  (4, 1,  5, 0, 0, 1, 0, 0),
  (4, 2,  2, 0, 0, 0, 0, 0),
  (5, 1, 10, 1, 0, 2, 0, 0),
  (5, 2,  0, 0, 0, 0, 0, 0),
  (6, 1,  7, 0, 1, 1, 0, 1),
  (6, 2,  3, 0, 0, 0, 0, 0),
  (7, 1,  4, 0, 0, 0, 1, 0),
  (7, 2,  2, 1, 0, 0, 0, 0),
  (8, 1,  0, 0, 0, 0, 0, 0),
  (8, 2,  0, 0, 0, 0, 0, 0);

-- Barang rusak contoh.
-- Dua unit belum ditangani (sesuai kolom rusak = 1 pada Sleeping Bag dan Headlamp di Toko Utama).
INSERT INTO damaged_items (item_id, location_id, uraian, tingkat, tindakan, catatan, ditangani_pada) VALUES
  (3, 1, 'Resleting patah', 'ringan', NULL, NULL, NULL),
  (6, 1, 'Lampu redup, baterai tidak mengunci', 'berat', NULL, NULL, NULL),
  (5, 1, 'Jahitan tepi sobek', 'ringan', 'perbaiki', 'Sudah dijahit ulang', CURRENT_TIMESTAMP);
