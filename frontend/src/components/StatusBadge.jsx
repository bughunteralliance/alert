const LABEL = {
  menunggu: "Menunggu konfirmasi",
  terkonfirmasi: "Terkonfirmasi",
  aktif: "Aktif",
  selesai: "Selesai",
  dibatalkan: "Dibatalkan",
  lunas: "Lunas",
  gagal: "Gagal",
  dicuci: "Di cuci",
  diperbaiki: "Diperbaiki",
  dibuang: "Dibuang",
};

// Status selalu disampaikan dengan teks + titik, bukan warna saja (DESIGN.md 11).
export default function StatusBadge({ status }) {
  const kunci = String(status || "").toLowerCase();
  const label = LABEL[kunci] || status || "-";
  let dot = "adm-dot-off";
  if (["lunas", "selesai", "aktif", "terkonfirmasi", "diperbaiki"].includes(kunci)) {
    dot = "adm-dot-ok";
  } else if (["menunggu", "dicuci"].includes(kunci)) {
    dot = "adm-dot-warn";
  }
  return (
    <span className="adm-status">
      <span className={`adm-dot ${dot}`} aria-hidden="true" />
      {label}
    </span>
  );
}
