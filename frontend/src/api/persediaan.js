const BASE = "/api";

export async function api(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {}),
    },
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    // Respons tanpa body JSON (misalnya 502 dari proxy).
  }

  if (!res.ok) {
    const err = new Error(
      data?.error || `Permintaan gagal (HTTP ${res.status}). Coba lagi.`
    );
    err.status = res.status;
    err.field = data?.field;
    throw err;
  }
  // Backend selalu membungkus hasil sukses sebagai { data } (AGENTS.md 4.3).
  // Halaman memakai isinya langsung, jadi pembungkusan dibuka di sini saja.
  return data?.data ?? data;
}

export function kirim(path, method, body) {
  return api(path, { method, body: JSON.stringify(body) });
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
