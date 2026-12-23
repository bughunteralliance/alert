// modules/katalog/booking-pricing.js
// PEMILIK: Alung (modul Katalog & Pesanan Online)
//
// Rumus harga pesanan. Berkas terpisah dari bookings.service.js karena rumus
// ini dipakai lebih dari satu tempat: form halaman 03 (taksiran), halaman 08
// (admin menghitung DP), dan halaman 14 (laporan). Kalau rumusnya terkubur di
// dalam service, tiap modul akan menulis ulang dan angkanya bisa berbeda.
//
// Bukti bahwa ini bukan kekhawatiran teoretis: di seed dev, dua dari tiga
// total_amount tidak sama dengan SUM(subtotal)-nya. Bukan karena seed-nya
// salah, tetapi karena tidak ada satu tempat pun yang memegang rumusnya.
//
// ---------------------------------------------------------------------------
// DUA JENIS BARANG
// ---------------------------------------------------------------------------
// Wawancara 00:25:39 (ringkasan bagian 6.6): "Barang pendukung yang tidak
// disewakan: air tray, jas hujan, hand warmer, emergency blanket. Diperlakukan
// sebagai transaksi JUAL BELI - stok langsung berkurang tanpa siklus
// pengembalian."
//
// Jadi:
//   items.unit = 'hari'  -> SEWA.  subtotal = harga x jumlah_hari x qty
//   items.unit = 'buah'  -> BELI.  subtotal = harga x qty
//
// Untuk barang beli, jumlah hari TIDAK relevan: jas hujan yang dibeli tidak
// disewa tiga hari, hanya dibeli sekali. Menghitungnya per hari akan
// menagih pelanggan berkali-kali untuk barang yang tidak kembali.
//
// `is_consumable` di tabel items menandai hal yang sama (sudah diperiksa:
// seluruh 2 alat ber-unit 'buah' bernilai is_consumable=1, dan 12 alat
// ber-unit 'hari' bernilai 0). Rumus ini memakai `unit`, bukan
// `is_consumable`, karena `unit` juga menentukan kolom apa yang ditampilkan
// di katalog ("/hari" vs "/buah"). Keduanya konsisten, jadi tidak ada
// pertentangan yang perlu diselesaikan.
//
// Tanpa kolom penanda tambahan di booking_details (keputusan Opsi A): jenis
// baris dibaca dari items.unit saat dibaca, tidak dibekukan di baris pesanan.
// Konsekuensinya, kalau unit sebuah alat diubah di kemudian hari, pesanan lama
// ikut berubah maknanya. Diterima untuk proyek ini karena data alat masih
// placeholder; kalau nanti harga/unit sudah dari klien dan tidak boleh berubah,
// pertimbangkan menambah kolom line_type.

// Jumlah hari sewa, inklusif. Sewa 1 hari = tanggal mulai dan tanggal kembali
// sama, sehingga hasilnya 1, bukan 0. Perhatikan akibatnya pada barang BELI:
// DATEDIFF tetap dihitung untuk validasi tanggal, tetapi tidak dipakai di
// rumusnya.
function hitungHari(rentalStart, rentalEnd) {
  const mulai = new Date(`${rentalStart}T00:00:00Z`);
  const selesai = new Date(`${rentalEnd}T00:00:00Z`);

  if (Number.isNaN(mulai.getTime()) || Number.isNaN(selesai.getTime())) {
    const err = new Error("Tanggal sewa tidak bisa dibaca");
    err.status = 400;
    throw err;
  }

  const hari = Math.round((selesai - mulai) / 86400000) + 1;

  if (hari < 1) {
    const err = new Error("Tanggal kembali tidak boleh sebelum tanggal mulai");
    err.status = 400;
    throw err;
  }

  return hari;
}

// Subtotal satu baris pesanan.
//
// Dibulatkan ke 2 desimal karena kolomnya DECIMAL(12,2). Pembulatan dilakukan
// PER BARIS, bukan pada total, supaya jumlah seluruh subtotal selalu sama
// dengan total yang ditampilkan ke pelanggan. Kalau dibulatkan di akhir,
// penjumlahan baris di layar bisa berbeda beberapa rupiah dari total, dan itu
// terlihat seperti salah hitung.
function hitungSubtotal({ harga, unit, qty, jumlahHari }) {
  const hargaNum = Number(harga);
  const qtyNum = Number(qty);

  if (!Number.isFinite(hargaNum) || hargaNum < 0) {
    const err = new Error("Harga alat tidak valid");
    err.status = 400;
    throw err;
  }

  if (!Number.isInteger(qtyNum) || qtyNum < 1) {
    const err = new Error("Jumlah alat harus bilangan bulat minimal 1");
    err.status = 400;
    throw err;
  }

  const dasar = unit === "buah" ? 1 : jumlahHari;

  if (!Number.isFinite(dasar) || dasar < 1) {
    const err = new Error("Lama sewa tidak valid");
    err.status = 400;
    throw err;
  }

  return Math.round(hargaNum * qtyNum * dasar * 100) / 100;
}

// ---------------------------------------------------------------------------
// TAKSIRAN, BUKAN ANGKA FINAL
// ---------------------------------------------------------------------------
// Wireframe 03 catatan 6: "Total hanya perkiraan. Admin yang menetapkan angka
// final saat konfirmasi, sesuai cara kerja sekarang."
//
// Jadi angka yang dihitung di sini adalah titik awal, dan `bookings.total_amount`
// boleh berbeda setelah admin mengonfirmasi (misalnya menambah denda, memotong
// karena stok kurang, atau memberi harga khusus instansi).
//
// Akibat yang harus dipahami siapa pun yang membaca database nanti:
//   bookings.total_amount TIDAK HARUS sama dengan SUM(booking_details.subtotal)
//
// Itu disengaja, bukan bug. Jangan "memperbaiki" dengan memaksa keduanya sama.
function hitungTotal(baris) {
  if (!Array.isArray(baris) || baris.length === 0) {
    return 0;
  }

  const jumlah = baris.reduce((n, b) => n + Number(b.subtotal), 0);
  return Math.round(jumlah * 100) / 100;
}

module.exports = { hitungHari, hitungSubtotal, hitungTotal };