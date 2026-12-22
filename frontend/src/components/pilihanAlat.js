/* Penyimpan pilihan alat yang dipakai bersama halaman 01 dan 02.

   Kenapa bukan useState di Katalog saja: pilihan harus bertahan saat orang
   membuka detail satu alat lalu kembali ke daftar. Kalau state-nya lokal di
   Katalog, setiap navigasi menghapus pilihan, dan bar di dasar layar
   tiba-tiba kosong padahal orang baru saja memilih.

   Disimpan juga di sessionStorage supaya muat ulang halaman tidak
   menghapus pilihan. sessionStorage, bukan localStorage: pilihan ini milik
   satu kali pemesanan, bukan preferensi yang pantas diingat minggu depan.

   Dibaca lewat useSyncExternalStore, bukan Context, karena isinya satu
   daftar kecil dan tidak ada yang perlu di-provide berlapis. Dua halaman
   yang sama-sama menampilkan "3 alat dipilih" jadi otomatis ikut berubah. */

import { useSyncExternalStore } from "react";

const KUNCI = "alert.pilihan-alat";

function bacaSimpanan() {
  try {
    const isi = sessionStorage.getItem(KUNCI);
    if (!isi) return [];

    const data = JSON.parse(isi);

    // Isi sessionStorage bisa rusak (versi lama, diubah tangan, kuota).
    // Pilihan yang tidak bisa dibaca diperlakukan sebagai kosong, bukan
    // dibiarkan melempar galat di tengah render.
    if (!Array.isArray(data)) return [];
    return data.filter((a) => a && typeof a.id === "number");
  } catch {
    return [];
  }
}

let pilihan = bacaSimpanan();
const pendengar = new Set();

function simpan() {
  try {
    sessionStorage.setItem(KUNCI, JSON.stringify(pilihan));
  } catch {
    // Mode penyamaran atau kuota penuh. Pilihan tetap jalan di memori;
    // yang hilang hanya ketahanannya saat halaman dimuat ulang.
  }
}

function umumkan() {
  simpan();
  for (const dengar of pendengar) dengar();
}

function langganan(dengar) {
  pendengar.add(dengar);
  return () => pendengar.delete(dengar);
}

function ambilSekarang() {
  return pilihan;
}

export function toggleAlat(alat) {
  const sudahAda = pilihan.some((a) => a.id === alat.id);
  pilihan = sudahAda
    ? pilihan.filter((a) => a.id !== alat.id)
    : [...pilihan, alat];
  umumkan();
}

export function kosongkanPilihan() {
  if (pilihan.length === 0) return;
  pilihan = [];
  umumkan();
}

export function usePilihan() {
  return useSyncExternalStore(langganan, ambilSekarang, ambilSekarang);
}
