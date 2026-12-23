#!/usr/bin/env node
// scripts/uji-booking-pricing.js
// Uji rumus harga. Jalankan: node scripts/uji-booking-pricing.js
//
// Dua jenis barang:
//   unit 'hari' -> SEWA,  subtotal = harga x hari x qty
//   unit 'buah' -> BELI,  subtotal = harga x qty   (hari tidak dipakai)
//
// Dasarnya wawancara 00:25:39: air tray, jas hujan, hand warmer, emergency
// blanket "diperlakukan sebagai transaksi jual beli - stok langsung berkurang
// tanpa siklus pengembalian".

const p = require("../src/modules/katalog/booking-pricing");

let gagal = 0;
function cek(nama, dapat, harap) {
  const ok = dapat === harap;
  console.log(`  ${ok ? "OK   " : "GAGAL"} ${nama}: ${dapat}${ok ? "" : ` (harap ${harap})`}`);
  if (!ok) gagal += 1;
}

console.log("\n=== 1. hitungHari (inklusif) ===");
cek("tanggal sama = 1 hari", p.hitungHari("2026-12-25", "2026-12-25"), 1);
cek("besoknya = 2 hari", p.hitungHari("2026-12-25", "2026-12-26"), 2);
cek("tiga hari", p.hitungHari("2026-12-25", "2026-12-27"), 3);
cek("lintas bulan", p.hitungHari("2026-12-30", "2027-01-02"), 4);
cek("lintas tahun", p.hitungHari("2026-12-31", "2027-01-01"), 2);
cek("bulan pendek Feb 2027", p.hitungHari("2027-02-27", "2027-03-01"), 3);

console.log("\n=== 2. hitungHari menolak yang salah ===");
for (const [nama, a, b] of [
  ["tanggal terbalik", "2026-12-27", "2026-12-25"],
  ["format salah", "25-12-2026", "2026-12-27"],
  ["bukan tanggal", "abc", "def"],
]) {
  let pesan = "tidak melempar";
  try {
    p.hitungHari(a, b);
  } catch (e) {
    pesan = "melempar";
  }
  cek(nama, pesan, "melempar");
}

console.log("\n=== 3. SEWA (unit hari) ===");
// Tenda 4 Orang Rp45.000, sewa 3 hari, 2 unit -> 45.000 x 3 x 2 = 270.000
cek(
  "tenda 45rb, 3 hari, qty 2",
  p.hitungSubtotal({ harga: 45000, unit: "hari", qty: 2, jumlahHari: 3 }),
  270000
);
// Kompor + Gas Rp12.000 (satu-satunya harga nyata dari klien), 1 hari, 1 unit
cek(
  "kompor 12rb, 1 hari, qty 1",
  p.hitungSubtotal({ harga: 12000, unit: "hari", qty: 1, jumlahHari: 1 }),
  12000
);
// Kompor 2 unit untuk 2 hari = 48.000, bukan 24.000
cek(
  "kompor 12rb, 2 hari, qty 2",
  p.hitungSubtotal({ harga: 12000, unit: "hari", qty: 2, jumlahHari: 2 }),
  48000
);

console.log("\n=== 4. BELI (unit buah) - jumlah hari TIDAK dipakai ===");
// Jas Hujan Rp5.000. Dibeli 2 buah. Mau disewa 1 hari atau 30 hari, harganya
// sama: 10.000. Ini inti dari keputusan jenis barang.
cek(
  "jas hujan 5rb, qty 2, 1 hari",
  p.hitungSubtotal({ harga: 5000, unit: "buah", qty: 2, jumlahHari: 1 }),
  10000
);
cek(
  "jas hujan 5rb, qty 2, 30 hari (harus sama)",
  p.hitungSubtotal({ harga: 5000, unit: "buah", qty: 2, jumlahHari: 30 }),
  10000
);
// Air Tray Rp7.000, qty 3
cek(
  "air tray 7rb, qty 3",
  p.hitungSubtotal({ harga: 7000, unit: "buah", qty: 3, jumlahHari: 7 }),
  21000
);

console.log("\n=== 5. pembulatan per baris ===");
// Harga berdesimal: 8.333,33 x 3 hari x 1 = 24.999,99
cek(
  "desimal dibulatkan 2 angka",
  p.hitungSubtotal({ harga: 8333.33, unit: "hari", qty: 1, jumlahHari: 3 }),
  24999.99
);

console.log("\n=== 6. masukan tidak sah ditolak ===");
for (const [nama, arg] of [
  ["qty 0", { harga: 1000, unit: "hari", qty: 0, jumlahHari: 1 }],
  ["qty negatif", { harga: 1000, unit: "hari", qty: -2, jumlahHari: 1 }],
  ["qty desimal", { harga: 1000, unit: "hari", qty: 1.5, jumlahHari: 1 }],
  ["harga negatif", { harga: -100, unit: "hari", qty: 1, jumlahHari: 1 }],
  ["harga bukan angka", { harga: "abc", unit: "hari", qty: 1, jumlahHari: 1 }],
  ["jumlahHari 0", { harga: 1000, unit: "hari", qty: 1, jumlahHari: 0 }],
]) {
  let pesan = "tidak melempar";
  try {
    p.hitungSubtotal(arg);
  } catch (e) {
    pesan = "melempar";
  }
  cek(nama, pesan, "melempar");
}

console.log("\n=== 7. hitungTotal ===");
cek("array kosong = 0", p.hitungTotal([]), 0);
cek("bukan array = 0", p.hitungTotal(null), 0);
cek(
  "jumlah tiga baris",
  p.hitungTotal([
    { subtotal: 270000 },
    { subtotal: 10000 },
    { subtotal: 12000 },
  ]),
  292000
);
// Total adalah jumlah subtotal yang SUDAH dibulatkan per baris, jadi tidak
// ada selisih pembulatan antara tampilan baris dan tampilan total.
cek(
  "tidak ada selisih pembulatan",
  p.hitungTotal([
    { subtotal: 24999.99 },
    { subtotal: 24999.99 },
    { subtotal: 24999.99 },
  ]),
  74999.97
);

console.log("\n=== 8. kasus nyata dari seed ===");
// ALT-A2B3C4: Tenda 2 Orang x2 (3 hari) + Kompor + Gas x1 (3 hari)
const seedTotal = p.hitungTotal([
  { subtotal: p.hitungSubtotal({ harga: 30000, unit: "hari", qty: 2, jumlahHari: 3 }) },
  { subtotal: p.hitungSubtotal({ harga: 12000, unit: "hari", qty: 1, jumlahHari: 3 }) },
]);
// 30000x3x2 = 180000, 12000x3x1 = 36000 -> 216000
cek("ALT-A2B3C4 dihitung ulang", seedTotal, 216000);
console.log(
  "       (seed menyimpan total_amount=84000 untuk pesanan ini; selisihnya\n" +
    "        disengaja - total adalah taksiran, admin menetapkan angka final)"
);

console.log(`\n${gagal === 0 ? "SEMUA LOLOS" : `${gagal} GAGAL`}\n`);
process.exit(gagal === 0 ? 0 : 1);