/* Pemanggil API katalog. Satu tempat, supaya alamat endpoint dan cara
   membaca balasan tidak tersebar di banyak komponen. */

const AKAR = "/api";

async function ambil(jalur) {
  const res = await fetch(`${AKAR}${jalur}`);

  // Balasan galat dari server berbentuk { error: "..." }. Status HTTP tetap
  // diperiksa karena 404 juga dipakai untuk "alat tidak ditemukan".
  let isi = null;
  try {
    isi = await res.json();
  } catch {
    isi = null;
  }

  if (!res.ok) {
    const pesan = isi?.error || `Gagal memuat data (${res.status})`;
    const err = new Error(pesan);
    err.status = res.status;
    throw err;
  }

  return isi;
}

export async function daftarAlat({ category } = {}) {
  const q = category && category !== "Semua" ? `?category=${encodeURIComponent(category)}` : "";
  const balasan = await ambil(`/catalog/items${q}`);
  return balasan?.data ?? [];
}

export async function satuAlat(slug) {
  const balasan = await ambil(`/catalog/items/${encodeURIComponent(slug)}`);
  return balasan?.data ?? null;
}

export async function daftarKategori() {
  const balasan = await ambil("/catalog/categories");
  return balasan?.data ?? [];
}