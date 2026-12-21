import { useCallback, useEffect, useState } from "react";
import StaffLayout from "../layouts/StaffLayout";
import { api, formatTanggal, kirim } from "../api/persediaan";
import "./Persediaan.css";

const TINDAKAN = [
  { value: "perbaiki", label: "Perbaiki" },
  { value: "ganti", label: "Ganti" },
  { value: "buang", label: "Buang" },
];

const LABEL_TINDAKAN = Object.fromEntries(
  TINDAKAN.map((t) => [t.value, t.label])
);

const FILTER = [
  { key: "semua", label: "Semua" },
  { key: "belum", label: "Belum ditangani" },
  { key: "selesai", label: "Selesai" },
];

export default function BarangRusak() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("semua");
  const [pesan, setPesan] = useState("");
  const [keputusan, setKeputusan] = useState({});
  const [rowErr, setRowErr] = useState({});
  const [menyimpanId, setMenyimpanId] = useState(null);

  const muat = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const rows = await api("/rusak");
      setData(rows);
    } catch (err) {
      setError(err.message || "Gagal memuat barang rusak. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    muat();
  }, [muat]);

  const jumlahBelum = data.filter((d) => !d.tindakan).length;
  const jumlahSelesai = data.length - jumlahBelum;

  const dataTampil = data.filter((d) => {
    if (filter === "belum") return !d.tindakan;
    if (filter === "selesai") return Boolean(d.tindakan);
    return true;
  });

  function ubahKeputusan(id, patch) {
    setKeputusan((k) => ({
      ...k,
      [id]: { tindakan: "", catatan: "", ...(k[id] || {}), ...patch },
    }));
    setRowErr((e) => {
      if (!e[id]) return e;
      const next = { ...e };
      delete next[id];
      return next;
    });
  }

  async function simpanTindakan(row) {
    const pilihan = keputusan[row.id] || { tindakan: "", catatan: "" };
    if (!pilihan.tindakan) {
      setRowErr((e) => ({
        ...e,
        [row.id]: "Pilih tindakan penanganan dulu.",
      }));
      return;
    }

    setMenyimpanId(row.id);
    setRowErr((e) => {
      const next = { ...e };
      delete next[row.id];
      return next;
    });
    setPesan("");
    try {
      const hasil = await kirim(`/rusak/${row.id}`, "PATCH", {
        tindakan: pilihan.tindakan,
        catatan: pilihan.catatan,
      });
      setData((rows) => rows.map((r) => (r.id === row.id ? hasil : r)));
      setPesan(
        `${row.item_nama} ditandai ${LABEL_TINDAKAN[
          hasil.tindakan
        ].toLowerCase()}.`
      );
    } catch (err) {
      if (err.field) {
        setRowErr((e) => ({ ...e, [row.id]: err.message }));
      } else if (err.status === 409) {
        setRowErr((e) => ({ ...e, [row.id]: err.message }));
        await muat();
      } else {
        setRowErr((e) => ({ ...e, [row.id]: err.message }));
      }
    } finally {
      setMenyimpanId(null);
    }
  }

  return (
    <StaffLayout judul="Barang rusak">
      <div className="hal-head">
        <p className="hal-desc">
          Satu baris adalah satu unit rusak. Pilih tindakan penanganan untuk
          setiap unit yang belum ditangani.
        </p>
      </div>

      {pesan && (
        <div className="note note-ok" role="status">
          <span className="dot dot-ready" aria-hidden="true" />
          <span>{pesan}</span>
        </div>
      )}

      <div className="toolbar">
        <div className="chip-row" role="group" aria-label="Filter barang rusak">
          {FILTER.map((f) => (
            <button
              key={f.key}
              type="button"
              className={`chip${filter === f.key ? " chip-aktif" : ""}`}
              aria-pressed={filter === f.key}
              onClick={() => setFilter(f.key)}
            >
              {f.label}
              {f.key === "belum"
                ? ` (${jumlahBelum})`
                : f.key === "selesai"
                  ? ` (${jumlahSelesai})`
                  : ""}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <div className="state-box" role="alert">
          <p>{error}</p>
          <button type="button" className="btn btn-ghost" onClick={muat}>
            Ulangi
          </button>
        </div>
      ) : loading ? (
        <div className="skeleton-table" aria-busy="true" aria-label="Memuat barang rusak">
          {[0, 1, 2].map((i) => (
            <div className="sk-row" key={i}>
              <span className="sk sk-lg" />
              <span className="sk sk-sm" />
              <span className="sk sk-lg" />
              <span className="sk sk-sm" />
            </div>
          ))}
        </div>
      ) : dataTampil.length === 0 ? (
        <div className="state-box">
          <p>
            {data.length === 0
              ? "Belum ada barang rusak."
              : "Tidak ada barang rusak dengan filter ini."}
          </p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="tabel">
            <thead>
              <tr>
                <th scope="col">Alat</th>
                <th scope="col">Toko</th>
                <th scope="col">Uraian kerusakan</th>
                <th scope="col">Tingkat</th>
                <th scope="col">Dilaporkan</th>
                <th scope="col">Tindakan penanganan</th>
              </tr>
            </thead>
            <tbody>
              {dataTampil.map((row) => {
                const pilihan = keputusan[row.id] || {
                  tindakan: "",
                  catatan: "",
                };
                const sedangSimpan = menyimpanId === row.id;
                return (
                  <tr key={row.id}>
                    <th scope="row" className="sel-alat">
                      {row.item_nama}
                    </th>
                    <td>{row.lokasi_nama}</td>
                    <td className="sel-uraian">{row.uraian}</td>
                    <td>
                      <span className="status-teks">
                        <span
                          className={`dot ${
                            row.tingkat === "berat" ? "dot-berat" : "dot-ringan"
                          }`}
                          aria-hidden="true"
                        />
                        {row.tingkat === "berat" ? "Berat" : "Ringan"}
                      </span>
                    </td>
                    <td className="sel-tanggal">
                      {formatTanggal(row.dilaporkan_pada)}
                    </td>
                    <td className="sel-tindakan">
                      {row.tindakan ? (
                        <div className="hasil-tindakan">
                          <span className="status-teks">
                            <span className="dot dot-ready" aria-hidden="true" />
                            {LABEL_TINDAKAN[row.tindakan] || row.tindakan}
                          </span>
                          <span className="catatan-kecil">
                            {formatTanggal(row.ditangani_pada)}
                          </span>
                          {row.catatan ? (
                            <span className="catatan-tindakan">
                              {row.catatan}
                            </span>
                          ) : null}
                        </div>
                      ) : (
                        <div className="form-tindakan">
                          <div className="field">
                            <label
                              htmlFor={`tindakan-${row.id}`}
                              className="sr-only"
                            >
                              Tindakan untuk {row.item_nama}
                            </label>
                            <select
                              id={`tindakan-${row.id}`}
                              value={pilihan.tindakan}
                              onChange={(e) =>
                                ubahKeputusan(row.id, {
                                  tindakan: e.target.value,
                                })
                              }
                              aria-invalid={
                                rowErr[row.id] ? "true" : undefined
                              }
                              aria-describedby={
                                rowErr[row.id]
                                  ? `err-rusak-${row.id}`
                                  : undefined
                              }
                            >
                              <option value="">Pilih tindakan</option>
                              {TINDAKAN.map((t) => (
                                <option key={t.value} value={t.value}>
                                  {t.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="field">
                            <label
                              htmlFor={`catatan-${row.id}`}
                              className="sr-only"
                            >
                              Catatan untuk {row.item_nama}
                            </label>
                            <input
                              id={`catatan-${row.id}`}
                              value={pilihan.catatan}
                              onChange={(e) =>
                                ubahKeputusan(row.id, {
                                  catatan: e.target.value,
                                })
                              }
                              placeholder="Catatan (opsional)"
                            />
                          </div>
                          <button
                            type="button"
                            className="btn btn-primary btn-kecil"
                            onClick={() => simpanTindakan(row)}
                            disabled={sedangSimpan}
                          >
                            {sedangSimpan ? "Menyimpan..." : "Simpan tindakan"}
                          </button>
                          {rowErr[row.id] && (
                            <p
                              id={`err-rusak-${row.id}`}
                              className="field-error"
                              role="alert"
                            >
                              {rowErr[row.id]}
                            </p>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </StaffLayout>
  );
}
