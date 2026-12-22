import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import AdminLayout from "../layouts/AdminLayout";
import { daftarInbox, formatRupiah } from "../api/payments";
import StatusBadge from "../components/StatusBadge";
import { statusPesanan } from "../components/statusPesanan";
import { Skeleton, Galat, Kosong } from "../components/PesananStates";
import "./InboxPesanan.css";

const TABS = [
  { key: "semua", label: "Semua" },
  { key: "menunggu", label: "Menunggu" },
  { key: "terkonfirmasi", label: "Terkonfirmasi" },
  { key: "aktif", label: "Aktif" },
  { key: "selesai", label: "Selesai" },
];

export default function InboxPesanan() {
  const navigate = useNavigate();
  const [status, setStatus] = useState("memuat"); // memuat | siap | galat
  const [error, setError] = useState("");
  const [rows, setRows] = useState([]);
  const [tab, setTab] = useState("semua");
  const [diperbarui, setDiperbarui] = useState(null);

  // diam = true untuk penyegaran otomatis: jangan tampilkan skeleton lagi.
  const muat = useCallback(async (diam = false) => {
    if (!diam) setStatus("memuat");
    setError("");
    try {
      const data = await daftarInbox();
      setRows(Array.isArray(data) ? data : []);
      setDiperbarui(new Date());
      setStatus("siap");
    } catch (err) {
      setError(err.message || "Gagal memuat pesanan. Coba lagi.");
      setStatus("galat");
    }
  }, []);

  useEffect(() => {
    // Memuat dari server saat halaman dibuka memang menyinkronkan dengan
    // sistem luar. muat() async, jadi pembaruan state terjadi setelah await.
    // eslint-disable-next-line react/set-state-in-effect
    muat();
    // Halaman 07 wajib menyegarkan sendiri tiap 30 detik (DESIGN.md bagian 7).
    const timer = setInterval(() => muat(true), 30000);
    return () => clearInterval(timer);
  }, [muat]);

  const denganStatus = useMemo(
    () => rows.map((row) => ({ ...row, statusPesanan: statusPesanan(row) })),
    [rows]
  );

  const jumlahPerTab = useMemo(() => {
    const hasil = { semua: denganStatus.length };
    for (const t of TABS) {
      if (t.key === "semua") continue;
      hasil[t.key] = denganStatus.filter((r) => r.statusPesanan === t.key).length;
    }
    return hasil;
  }, [denganStatus]);

  const tampil =
    tab === "semua"
      ? denganStatus
      : denganStatus.filter((r) => r.statusPesanan === tab);

  function buka(bookingId) {
    navigate(`/admin/pesanan/${bookingId}`);
  }

  const jam = diperbarui
    ? diperbarui.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
    : null;

  return (
    <AdminLayout judul="Pesanan masuk">
      <div className="adm-hal-head">
        <p className="adm-hal-desc">
          Pesanan yang masuk lewat katalog. Konfirmasi, serah terima, dan
          pengembalian dikerjakan dari halaman ini.
        </p>
        <p className="adm-catatan-kecil">
          Kode pesanan dan nama pemesan belum tersedia dari API modul katalog;
          sementara ditandai nomor pesanan.
        </p>
      </div>

      <div className="adm-toolbar">
        <div className="adm-chip-row" role="tablist" aria-label="Status pesanan">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              className={`adm-chip${tab === t.key ? " adm-chip-aktif" : ""}`}
              onClick={() => setTab(t.key)}
            >
              {t.label} ({jumlahPerTab[t.key] ?? 0})
            </button>
          ))}
        </div>
        <p className="inbox-meta" role="status">
          {jam ? `Diperbarui ${jam}` : "Belum diperbarui"}
          <button
            type="button"
            className="adm-btn adm-btn-ghost adm-btn-kecil"
            onClick={() => muat(true)}
          >
            Segarkan
          </button>
        </p>
      </div>

      {status === "galat" ? (
        <Galat pesan={error} onUlang={() => muat()} />
      ) : status === "memuat" ? (
        <Skeleton baris={5} kolom={5} label="Memuat pesanan" />
      ) : tampil.length === 0 ? (
        <Kosong
          pesan={
            rows.length === 0
              ? "Belum ada pesanan masuk."
              : `Tidak ada pesanan dengan status ${TABS.find((t) => t.key === tab)?.label.toLowerCase()}.`
          }
        />
      ) : (
        <div className="adm-table-wrap">
          <table className="adm-tabel">
            <thead>
              <tr>
                <th scope="col">Kode</th>
                <th scope="col">Pemesan</th>
                <th scope="col">Status</th>
                <th scope="col" className="num">DP</th>
                <th scope="col" className="num">Pelunasan</th>
                <th scope="col" className="num">Denda</th>
                <th scope="col" className="num">Total lunas</th>
                <th scope="col">Unit</th>
              </tr>
            </thead>
            <tbody>
              {tampil.map((row) => (
                <tr key={row.bookingId}>
                  <th scope="row" className="adm-sel-alat">
                    <button
                      type="button"
                      className="inbox-tautan"
                      onClick={() => buka(row.bookingId)}
                    >
                      #{row.bookingId}
                    </button>
                  </th>
                  <td>
                    <span className="inbox-placeholder">[nama pemesan]</span>
                  </td>
                  <td>
                    <StatusBadge status={row.statusPesanan} />
                  </td>
                  <td className="num">{formatRupiah(row.dpAmount)}</td>
                  <td className="num">{formatRupiah(row.pelunasanAmount)}</td>
                  <td className="num">{formatRupiah(row.dendaAmount)}</td>
                  <td className="num">{formatRupiah(row.totalLunas)}</td>
                  <td>
                    {row.movementCount
                      ? `${row.qtyOut} keluar, ${row.qtyBack} kembali`
                      : "Belum ada unit"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminLayout>
  );
}
