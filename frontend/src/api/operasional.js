/* Pemanggil API operasional staf.

   Dipakai halaman 12 (antrean cuci) dan 14 (laporan). Polanya sama dengan
   api/auth.js: cookie sesi dikirim otomatis karena permintaan lewat origin
   yang sama (proxy /api), dan balasan sukses selalu berbentuk { data }. */

const AKAR = "/api";

async function ambil(jalur) {
  const res = await fetch(`${AKAR}${jalur}`, { credentials: "same-origin" });

  let isi = null;
  try {
    isi = await res.json();
  } catch {
    isi = null;
  }

  if (!res.ok) {
    const pesan = isi?.error || `Permintaan gagal (${res.status})`;
    const err = new Error(pesan);
    err.status = res.status;
    throw err;
  }

  return isi?.data ?? null;
}

// Baris antrean cuci: { stockId, itemId, itemName, slug, locationId,
// locationName, qty }, satu baris per (alat, toko) yang qty_washing > 0.
export function antreanCuci() {
  return ambil("/operasional/cuci");
}

// Pesanan yang menunggu dipacking, satu entri per pesanan:
// { id, code, customerName, rentalStart, rentalEnd, status,
//   items: [{ itemId, itemName, unit, qty }] }
export function antreanPacking() {
  return ambil("/operasional/packing");
}

// Ringkasan laporan: { pesanan: { total, perStatus }, pembayaran, barangRusak }
export function laporan() {
  return ambil("/operasional/laporan");
}
