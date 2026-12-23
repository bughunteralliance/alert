/* Pemanggil API pembayaran pesanan (/api/payments).
   Cookie sesi ikut otomatis karena lewat origin yang sama (proxy /api). */

const AKAR = "/api/payments";

async function ambil(jalur, opsi = {}) {
  const res = await fetch(`${AKAR}${jalur}`, {
    credentials: "same-origin",
    ...opsi,
    headers: {
      ...(opsi.body ? { "Content-Type": "application/json" } : {}),
      ...(opsi.headers || {}),
    },
  });

  let isi = null;
  try {
    isi = await res.json();
  } catch {
    isi = null;
  }

  if (!res.ok) {
    const err = new Error(isi?.error || `Permintaan gagal (HTTP ${res.status}).`);
    err.status = res.status;
    err.field = isi?.field;
    throw err;
  }
  // Backend membungkus hasil sukses sebagai { data } (AGENTS.md 4.3).
  return isi?.data ?? isi;
}

export function daftarInbox() {
  return ambil("/inbox");
}

export function detailInbox(bookingId) {
  return ambil(`/inbox/${bookingId}`);
}

export function ringkasanPembayaran(bookingId) {
  return ambil(`/summary?bookingId=${encodeURIComponent(bookingId)}`);
}

export function daftarPembayaran({ bookingId, type, status } = {}) {
  const q = new URLSearchParams();
  if (bookingId) q.set("bookingId", bookingId);
  if (type) q.set("type", type);
  if (status) q.set("status", status);
  const query = q.toString();
  return ambil(query ? `/?${query}` : "/");
}

export function catatDp(data) {
  return ambil("/dp", { method: "POST", body: JSON.stringify(data) });
}

export function catatPembayaran(data) {
  return ambil("/", { method: "POST", body: JSON.stringify(data) });
}

export function ubahPembayaran(id, data) {
  return ambil(`/${id}`, { method: "PATCH", body: JSON.stringify(data) });
}

export function formatRupiah(angka) {
  const n = Number(angka) || 0;
  return `Rp ${n.toLocaleString("id-ID")}`;
}

export function formatTanggal(nilai) {
  if (!nilai) return "-";
  const d = new Date(nilai);
  if (Number.isNaN(d.getTime())) return String(nilai);
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
