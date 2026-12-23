// modules/katalog/bookings.service.js
// PEMILIK: Alung (modul Katalog & Pesanan Online)
//
// Orkestrasi pesanan: validasi, hitung harga, buat kode, simpan.
//
// Berkas ini sengaja TIDAK memuat rumus harga (lihat booking-pricing.js) dan
// TIDAK memuat pembuat kode (lihat booking-code.js). Alasannya ada di kepala
// masing-masing berkas. Yang tersisa di sini adalah urutan langkah dan query.
//
// ---------------------------------------------------------------------------
// APA YANG DIBUAT DAN APA YANG TIDAK
// ---------------------------------------------------------------------------
// POST /api/bookings HANYA MENCATAT PERMINTAAN. Stok tidak dikunci.
//
// Itu keputusan klien, bukan kemalasan:
//   - README bagian "Status Pesanan": status "Menunggu Konfirmasi" berarti
//     "Pesanan masuk, admin belum memeriksa ketersediaan. Stok belum dikunci."
//   - Wawancara 00:13:18 dan 00:13:50 (ringkasan 6.3): "Booking belum
//     mengurangi stok ready; stok berkurang saat status berubah menjadi sewa."
//
// Jadi pesanan masuk dengan status 'Menunggu Konfirmasi' dan tidak menyentuh
// stocks sama sekali. Pengurangan stok terjadi nanti saat admin mengonfirmasi
// (halaman 08, modul Pesanan milik Daniel).
//
// Endpoint ini MEMERIKSA ketersediaan sebagai peringatan dini, tetapi TIDAK
// menjamin unit akan tersedia. Itu konsisten dengan keluhan klien yang
// justru ingin diperbaiki sistem ini: pelanggan menganggap angka online
// sebagai jaminan, padahal tidak.

const pool = require("../../db/pool");
const bookingCode = require("./booking-code");
const pricing = require("./booking-pricing");
const stocksReader = require("./stocks.reader");

const STATUS_AWAL = "Menunggu Konfirmasi";

// Format tanggal yang diterima: YYYY-MM-DD, sama dengan tipe DATE di MySQL.
const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

// ---------------------------------------------------------------------------
// ATURAN TANGGAL: HARI INI DAN BESOK DITOLAK
// ---------------------------------------------------------------------------
// Wireframe 03 catatan 5: "Tanggal hari ini dan besok ditolak. Klien tidak
// menerima DP online untuk pesanan mendesak."
//
// Dasarnya wawancara 00:36:27 dan 00:38:39 (ringkasan 6.4): untuk pesanan H-1
// dan hari H, kanal online hanya menampilkan pesan bahwa barang ready dan agar
// pelanggan datang langsung ke toko. Alasannya, stok bisa direbut pelanggan
// offline yang datang lebih dulu, dan klien tidak mau mengembalikan DP terus-
// menerus.
//
// Diperiksa di SERVER, bukan hanya di form. Endpoint ini publik; siapa pun bisa
// memanggilnya tanpa melewati form.
const HARI_MINIMAL = 2;

// Batas atas lama sewa. Lihat alasannya di periksaTanggal().
const HARI_MAKSIMAL = 30;

// Tanggal "hari ini" dihitung pada zona waktu toko (Asia/Jakarta), bukan zona
// server. Server bisa saja berjalan di UTC, dan pada pukul 00:00-07:00 WIB
// tanggal UTC masih kemarin - cukup untuk meloloskan pesanan H-1 yang
// seharusnya ditolak.
function tanggalHariIniJakarta() {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  // en-CA menghasilkan YYYY-MM-DD, persis format yang dibutuhkan.
  return fmt.format(new Date());
}

function tambahHari(tanggalISO, jumlah) {
  const d = new Date(`${tanggalISO}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + jumlah);
  return d.toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// TANGGAL MUSTAHIL: 2027-02-30 LOLOS new Date()
// ---------------------------------------------------------------------------
// `new Date("2027-02-30T00:00:00Z")` TIDAK menghasilkan Invalid Date. JavaScript
// membuang kelebihan hari ke bulan berikutnya, jadi hasilnya 2027-03-02. Akibatnya
// tanggal yang tidak ada di kalender lolos validasi, lalu ditolak MySQL dengan
// ERROR 1292 - yang sampai ke pengguna sebagai 500 plus pesan SQL mentah.
//
// Sudah diuji sebelum perbaikan ini: POST rentalStart=2027-02-30 -> 500
// "Incorrect date value: '2027-02-30' for column 'rental_start'".
//
// Satu-satunya cara mendeteksinya adalah membandingkan balik hasil parse dengan
// teks aslinya (round-trip). Kalau `toISOString()` tidak mengembalikan teks yang
// sama, tanggal itu tidak ada.
function pastikanTanggalNyata(tanggal, label) {
  const d = new Date(`${tanggal}T00:00:00Z`);

  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== tanggal) {
    const err = new Error(`${label} bukan tanggal yang ada di kalender: ${tanggal}`);
    err.status = 400;
    throw err;
  }
}

function periksaTanggal(rentalStart, rentalEnd) {
  // Tipe diperiksa SEBELUM regex, bukan lewat String(). `String(["2026-12-23"])`
  // menghasilkan "2026-12-23" sehingga array lolos regex, lolos perbandingan
  // string, dan tersimpan sebagai tanggal sementara respons menggemakan array.
  // Sudah diuji: rentalStart=["2026-12-23"] -> 201 dan DB berisi 2026-12-23.
  for (const [nilai, label] of [
    [rentalStart, "Tanggal mulai"],
    [rentalEnd, "Tanggal kembali"],
  ]) {
    if (typeof nilai !== "string") {
      const err = new Error(`${label} harus berupa teks berformat YYYY-MM-DD`);
      err.status = 400;
      throw err;
    }
    if (!POLA_TANGGAL.test(nilai)) {
      const err = new Error(`${label} harus berformat YYYY-MM-DD`);
      err.status = 400;
      throw err;
    }
    pastikanTanggalNyata(nilai, label);
  }

  const hariIni = tanggalHariIniJakarta();
  const palingAwal = tambahHari(hariIni, HARI_MINIMAL);

  if (rentalStart < palingAwal) {
    const err = new Error(
      `Pemesanan online paling cepat ${HARI_MINIMAL} hari dari hari ini ` +
        `(${palingAwal}). Untuk hari ini atau besok, datang langsung ke toko.`
    );
    err.status = 400;
    throw err;
  }

  // hitungHari juga menolak rental_end < rental_start. Dipanggil di sini
  // supaya pesan galatnya muncul sebelum query apa pun berjalan.
  const jumlahHari = pricing.hitungHari(rentalStart, rentalEnd);

  // -------------------------------------------------------------------------
  // BATAS ATAS LAMA SEWA
  // -------------------------------------------------------------------------
  // Tanpa batas ini, rentalEnd=2100-01-01 diterima: 26.673 hari, total
  // Rp800 juta, dan di atas itu nilai meluap ke DECIMAL(12,2) lalu berubah
  // menjadi 500. Angka plafonnya BUKAN dari klien - belum pernah ditanyakan.
  // 30 hari dipilih sebagai pagar teknis supaya luapan tidak terjadi dan
  // antrean admin tidak diisi pesanan yang mustahil dilayani.
  //
  // TODO: ganti dengan kebijakan klien setelah dikonfirmasi.
  if (jumlahHari > HARI_MAKSIMAL) {
    const err = new Error(
      `Lama sewa maksimal ${HARI_MAKSIMAL} hari. Hubungi toko untuk sewa lebih lama.`
    );
    err.status = 400;
    throw err;
  }

  return jumlahHari;
}

// ---------------------------------------------------------------------------
// KODE PESANAN UNIK
// ---------------------------------------------------------------------------
// Keunikan dijaga indeks uq_bookings_code, bukan oleh pemeriksaan SELECT
// lebih dulu. Alasannya: antara SELECT dan INSERT ada celah waktu, dan dua
// permintaan bersamaan bisa lolos pemeriksaan lalu bentrok saat INSERT.
// Menangkap ER_DUP_ENTRY adalah satu-satunya cara yang benar.
//
// Dengan 32^6 kemungkinan, bentrokan praktis tidak terjadi. Tetapi jumlah
// percobaan dibatasi supaya kegagalan yang tidak terduga (misalnya ALFABET
// salah diubah) muncul sebagai galat jelas, bukan loop tak berujung.
const PERCOBAAN_KODE = 5;

async function insertDenganKodeBaru(simpan) {
  let terakhir;

  for (let i = 0; i < PERCOBAAN_KODE; i += 1) {
    const kode = bookingCode.generate();
    try {
      return await simpan(kode);
    } catch (err) {
      if (err.code !== "ER_DUP_ENTRY") throw err;
      terakhir = err;
    }
  }

  const err = new Error(
    "Gagal membuat kode pesanan unik setelah beberapa percobaan. Coba lagi."
  );
  err.status = 500;
  err.cause = terakhir;
  throw err;
}

// ---------------------------------------------------------------------------
// VALIDASI ISI PESANAN
// ---------------------------------------------------------------------------
// Mengembalikan baris yang sudah lengkap dengan harga dan subtotal, atau
// melempar galat 400. Tidak ada penulisan database di sini.
async function siapkanBaris({ items, locationId, jumlahHari }) {
  if (!Array.isArray(items) || items.length === 0) {
    const err = new Error("Pilih minimal satu alat");
    err.status = 400;
    throw err;
  }

  // Gabungkan baris dengan itemId sama. Kalau form mengirim tenda dua kali
  // dalam dua baris, hasilnya harus satu baris berjumlah total, bukan dua
  // baris yang melanggar uq_booking_details (booking_id, item_id).
  const perItem = new Map();

  for (const baris of items) {
    const itemId = Number(baris.itemId);
    const qty = Number(baris.quantity);

    if (!Number.isInteger(itemId) || itemId < 1) {
      const err = new Error("ID alat tidak valid");
      err.status = 400;
      throw err;
    }

    if (!Number.isInteger(qty) || qty < 1) {
      const err = new Error("Jumlah alat harus bilangan bulat minimal 1");
      err.status = 400;
      throw err;
    }

    perItem.set(itemId, (perItem.get(itemId) || 0) + qty);
  }

  const itemIds = [...perItem.keys()];

  // Harga diambil dari database, BUKAN dari isi permintaan. Kalau frontend
  // mengirim harga sendiri, siapa pun bisa memesan tenda seharga Rp1.
  const [alat] = await pool.query(
    `SELECT item_id, item_name, unit, rental_price, is_active
     FROM items
     WHERE item_id IN (?)`,
    [itemIds]
  );

  const petaAlat = new Map(alat.map((a) => [a.item_id, a]));

  const tidakAda = itemIds.filter((id) => !petaAlat.has(id));
  if (tidakAda.length) {
    const err = new Error(`Alat tidak ditemukan: ${tidakAda.join(", ")}`);
    err.status = 400;
    throw err;
  }

  const nonaktif = alat.filter((a) => !a.is_active).map((a) => a.item_name);
  if (nonaktif.length) {
    const err = new Error(`Alat sudah tidak disewakan: ${nonaktif.join(", ")}`);
    err.status = 400;
    throw err;
  }

  // Ready diperiksa sekali untuk semua alat (satu query), bukan per alat.
  const petaReady = await stocksReader.qtyReadyBanyak(itemIds, locationId);

  const baris = [];
  const kurang = [];

  for (const [itemId, qty] of perItem) {
    const a = petaAlat.get(itemId);
    const ready = petaReady.get(itemId) || 0;

    // Barang habis pakai (unit 'buah') BUKAN sewa, jadi tidak masuk hitungan
    // ready yang akan kembali. Tetap diperiksa terhadap stok karena
    // persediaan barang jual juga terbatas.
    if (qty > ready) {
      kurang.push(`${a.item_name} (minta ${qty}, ready ${ready})`);
    }

    baris.push({
      itemId,
      itemName: a.item_name,
      unit: a.unit,
      quantity: qty,
      rentalPrice: Number(a.rental_price),
      subtotal: pricing.hitungSubtotal({
        harga: a.rental_price,
        unit: a.unit,
        qty,
        jumlahHari,
      }),
    });
  }

  if (kurang.length) {
    const err = new Error(
      `Stok ready tidak cukup di toko yang dipilih: ${kurang.join("; ")}`
    );
    err.status = 409;
    throw err;
  }

  return baris;
}

// ---------------------------------------------------------------------------
// MEMBUAT PESANAN
// ---------------------------------------------------------------------------
exports.buat = async ({ customerId, locationId, rentalStart, rentalEnd, items, note }) => {
  const customer = Number(customerId);
  const lokasi = Number(locationId);

  if (!Number.isInteger(customer) || customer < 1) {
    const err = new Error("Pelanggan tidak valid");
    err.status = 400;
    throw err;
  }

  if (!Number.isInteger(lokasi) || lokasi < 1) {
    const err = new Error("Toko pengambilan wajib dipilih");
    err.status = 400;
    throw err;
  }

  // Toko harus benar-benar ada. chk/FK akan menolaknya juga, tapi pesan
  // "Cannot add or update a child row" tidak berguna untuk pengguna.
  const [toko] = await pool.query(
    "SELECT location_id, location_name FROM locations WHERE location_id = ? LIMIT 1",
    [lokasi]
  );
  if (!toko.length) {
    const err = new Error("Toko pengambilan tidak ditemukan");
    err.status = 400;
    throw err;
  }

  const jumlahHari = periksaTanggal(rentalStart, rentalEnd);
  const baris = await siapkanBaris({ items, locationId: lokasi, jumlahHari });
  const total = pricing.hitungTotal(baris);

  const conn = await pool.getConnection();
  try {
    // Transaksi: pesanan dan rinciannya harus masuk bersama atau tidak sama
    // sekali. Tanpa ini, kegagalan di tengah meninggalkan pesanan tanpa
    // rincian, dan total_amount-nya tidak bisa dipertanggungjawabkan.
    await conn.beginTransaction();

    const { bookingId, kode } = await insertDenganKodeBaru(async (kodeCoba) => {
      const [hasil] = await conn.query(
        `INSERT INTO bookings
           (booking_code, customer_id, pickup_location_id, rental_start,
            rental_end, booking_status, total_amount)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [kodeCoba, customer, lokasi, rentalStart, rentalEnd, STATUS_AWAL, total]
      );
      return { bookingId: hasil.insertId, kode: kodeCoba };
    });

    // location_id pada booking_details = lokasi asal unit, mengikuti ERD.
    // Di sini sama dengan toko pengambilan, karena stok yang diperiksa adalah
    // stok toko itu.
    const nilai = baris.map((b) => [
      bookingId,
      b.itemId,
      lokasi,
      b.quantity,
      b.rentalPrice,
      b.subtotal,
    ]);

    await conn.query(
      `INSERT INTO booking_details
         (booking_id, item_id, location_id, quantity, rental_price, subtotal)
       VALUES ?`,
      [nilai]
    );

    await conn.commit();

    return {
      id: bookingId,
      code: kode,
      status: STATUS_AWAL,
      rentalStart,
      rentalEnd,
      days: jumlahHari,
      locationId: lokasi,
      locationName: toko[0].location_name,
      // Total ini TAKSIRAN. Admin menetapkan angka final saat konfirmasi
      // (wireframe 03 catatan 6). Perbedaan nanti bukan bug.
      estimatedTotal: total,
      items: baris.map((b) => ({
        itemId: b.itemId,
        name: b.itemName,
        unit: b.unit,
        quantity: b.quantity,
        pricePerUnit: b.rentalPrice,
        subtotal: b.subtotal,
      })),
      // `note` belum disimpan: tabel bookings tidak punya kolom catatan dan
      // ERD tidak memintanya. Diterima di sini supaya bentuk permintaan tidak
      // berubah kalau nanti kolomnya ditambahkan, tetapi diabaikan dengan
      // sadar, bukan lupa. Lihat ALERT - Utang Teknis.
      noteIgnored: note ? true : undefined,
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

// ---------------------------------------------------------------------------
// MENCARI PESANAN LEWAT KODE (halaman 05, publik)
// ---------------------------------------------------------------------------
// Bentuk balasan SENGAJA tidak memuat data pribadi lengkap. Kode pesanan
// adalah satu-satunya kunci di endpoint publik, jadi pemegang kode dianggap
// berhak melihat pesanannya - tetapi nomor telepon dan alamat tetap disamarkan,
// karena kode bisa bocor lewat tangkapan layar atau diteruskan ke orang lain.
//
// Nomor disamarkan sebagai 0812****7766: cukup untuk pelanggan memastikan itu
// nomornya, tidak cukup untuk dipakai orang lain menghubunginya.
function samarkanTelepon(phone) {
  const s = String(phone || "");
  if (s.length < 8) return "****";
  return `${s.slice(0, 4)}****${s.slice(-4)}`;
}

exports.cariByKode = async (kode) => {
  const bersih = String(kode || "").trim().toUpperCase();

  // Kode yang bentuknya salah langsung dijawab "tidak ditemukan" tanpa query.
  // Dua alasan: menghemat query pada percobaan tebak-tebakan, dan tidak
  // membocorkan perbedaan antara "format salah" dan "tidak terdaftar".
  if (!bookingCode.isValid(bersih)) return null;

  // DATE_FORMAT dipakai karena pool tidak memakai dateStrings: mysql2
  // mengembalikan kolom DATE sebagai objek Date, dan String(Date).slice(0, 10)
  // menghasilkan "Wed Dec 16" - nama hari, tanpa tahun. Frontend tidak bisa
  // mem-parse bentuk itu. Modul operasional memakai pola yang sama
  // (operasional.service.js), jadi di sini pun begitu. Mengaktifkan
  // dateStrings global bukan pilihan: itu mengubah hasil untuk semua modul.
  const [kepala] = await pool.query(
    `SELECT b.booking_id, b.booking_code,
            DATE_FORMAT(b.rental_start, '%Y-%m-%d') AS rental_start,
            DATE_FORMAT(b.rental_end, '%Y-%m-%d') AS rental_end,
            DATE_FORMAT(b.pickup_date, '%Y-%m-%d') AS pickup_date,
            DATE_FORMAT(b.actual_return_date, '%Y-%m-%d') AS actual_return_date,
            b.penalty_amount,
            b.booking_status, b.total_amount,
            c.customer_name, c.phone,
            l.location_name
     FROM bookings b
     JOIN customers c ON c.customer_id = b.customer_id
     JOIN locations l ON l.location_id = b.pickup_location_id
     WHERE b.booking_code = ?
     LIMIT 1`,
    [bersih]
  );

  if (!kepala.length) return null;

  const b = kepala[0];

  const [rincian] = await pool.query(
    `SELECT bd.quantity, bd.rental_price, bd.subtotal,
            i.item_name, i.unit, i.is_consumable
     FROM booking_details bd
     JOIN items i ON i.item_id = bd.item_id
     WHERE bd.booking_id = ?
     ORDER BY i.item_name`,
    [b.booking_id]
  );

  return {
    code: b.booking_code,
    status: b.booking_status,
    rentalStart: b.rental_start,
    rentalEnd: b.rental_end,
    pickupDate: b.pickup_date || null,
    actualReturnDate: b.actual_return_date || null,
    penaltyAmount: Number(b.penalty_amount),
    totalAmount: Number(b.total_amount),
    locationName: b.location_name,
    customerName: b.customer_name,
    customerPhoneMasked: samarkanTelepon(b.phone),
    items: rincian.map((r) => ({
      name: r.item_name,
      unit: r.unit,
      // Barang habis pakai adalah jual beli, bukan sewa. Frontend memakai
      // penanda ini untuk tidak menampilkan "kembalikan sebelum ..." pada
      // baris tersebut.
      isPurchase: r.unit === "buah" || Boolean(r.is_consumable),
      quantity: Number(r.quantity),
      pricePerUnit: Number(r.rental_price),
      subtotal: Number(r.subtotal),
    })),
  };
};