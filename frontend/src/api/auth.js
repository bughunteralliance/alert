/* Pemanggil API autentikasi staf.
   Satu tempat, supaya alamat endpoint dan cara membaca balasan tidak
   tersebar di banyak komponen. Cookie sesi dikirim otomatis karena
   permintaan lewat origin yang sama (proxy /api). */

const AKAR = "/api";

async function kirim(jalur, opsi = {}) {
  const res = await fetch(`${AKAR}${jalur}`, {
    credentials: "same-origin",
    ...opsi,
  });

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

  return isi;
}

export async function masuk({ username, password }) {
  const balasan = await kirim("/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  return balasan?.data ?? null;
}

export async function keluar() {
  await kirim("/auth/logout", { method: "POST" });
}

// 401 berarti memang belum ada sesi, bukan galat yang perlu ditampilkan.
export async function sesiSaatIni() {
  try {
    const balasan = await kirim("/auth/me");
    return balasan?.data ?? null;
  } catch (err) {
    if (err.status === 401) return null;
    throw err;
  }
}
