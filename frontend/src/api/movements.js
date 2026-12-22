/* Pemanggil API pergerakan unit pesanan (/api/stock-movements). */

const AKAR = "/api/stock-movements";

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
  return isi?.data ?? isi;
}

export function daftarMovement({ bookingId, itemId, locationId, type, direction } = {}) {
  const q = new URLSearchParams();
  if (bookingId) q.set("bookingId", bookingId);
  if (itemId) q.set("itemId", itemId);
  if (locationId) q.set("locationId", locationId);
  if (type) q.set("type", type);
  if (direction) q.set("direction", direction);
  const query = q.toString();
  return ambil(query ? `/?${query}` : "/");
}

export function ringkasanMovement(bookingId) {
  return ambil(`/summary?bookingId=${encodeURIComponent(bookingId)}`);
}

export function catatMovement(data) {
  return ambil("/", { method: "POST", body: JSON.stringify(data) });
}

export function serahTerima(data) {
  return ambil("/serah-terima", { method: "POST", body: JSON.stringify(data) });
}

export function pengembalian(data) {
  return ambil("/pengembalian", { method: "POST", body: JSON.stringify(data) });
}
