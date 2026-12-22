import { useCallback, useEffect, useRef, useState } from "react";
import StaffLayout from "../layouts/StaffLayout";
import Halftone from "../components/Halftone";
import { STATUS_STOK } from "../components/statusStok";
import { api, kirim } from "../api/persediaan";
import "./Persediaan.css";

const STATUS_LABEL = Object.fromEntries(STATUS_STOK.map((s) => [s.key, s.label]));

export default function StokPerToko() {
  const [rows, setRows] = useState([]);
  const [lokasi, setLokasi] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filterLokasi, setFilterLokasi] = useState("");
  const [pesan, setPesan] = useState("");

  const dialogRef = useRef(null);
  const [pindah, setPindah] = useState({
    item_id: null,
    item_nama: "",
    from_location_id: "",
    asal_nama: "",
    to_location_id: "",
    status: "ready",
    jumlah: "1",
  });
  const [pindahErr, setPindahErr] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);

  const muat = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [dataStok, dataLokasi] = await Promise.all([
        api("/stocks"),
        api("/locations?aktif=1"),
      ]);
      setRows(dataStok);
      setLokasi(dataLokasi);
    } catch (err) {
      setError(err.message || "Gagal memuat stok. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Memuat data dari server saat halaman dibuka memang menyinkronkan dengan
    // sistem luar. muat() async, jadi pembaruan state terjadi setelah await.
    // eslint-disable-next-line react/set-state-in-effect
    muat();
  }, [muat]);

  const rowsTampil = filterLokasi
    ? rows.filter((r) => String(r.location_id) === String(filterLokasi))
    : rows;

  const adaMinus = rows.some((r) =>
    STATUS_STOK.some((s) => Number(r[s.key]) < 0)
  );

  const stokTersedia = (() => {
    const row = rows.find(
      (r) =>
        r.item_id === pindah.item_id &&
        r.location_id === pindah.from_location_id
    );
    return row ? Number(row[pindah.status]) || 0 : 0;
  })();

  function bukaDialog(row) {
    const tujuan = lokasi.find((l) => l.id !== row.location_id);
    setPindah({
      item_id: row.item_id,
      item_nama: row.item_nama,
      from_location_id: row.location_id,
      asal_nama: row.lokasi_nama,
      to_location_id: tujuan?.id ?? "",
      status: "ready",
      jumlah: "1",
    });
    setPindahErr("");
    dialogRef.current?.showModal();
  }

  function tutupDialog() {
    dialogRef.current?.close();
  }

  async function simpanPindah(e) {
    e.preventDefault();
    setPindahErr("");
    const jumlah = Number(pindah.jumlah);

    if (!pindah.to_location_id) {
      setPindahErr("Pilih toko tujuan dulu.");
      return;
    }
    if (String(pindah.to_location_id) === String(pindah.from_location_id)) {
      setPindahErr("Toko asal dan toko tujuan harus berbeda.");
      return;
    }
    if (!Number.isInteger(jumlah) || jumlah < 1) {
      setPindahErr("Jumlah harus angka bulat minimal 1.");
      return;
    }
    if (jumlah > stokTersedia) {
      setPindahErr(
        `Stok ${STATUS_LABEL[pindah.status].toLowerCase()} di ${pindah.asal_nama} cuma ${stokTersedia} unit.`
      );
      return;
    }

    setMenyimpan(true);
    try {
      const hasil = await kirim("/stocks/pindah", "POST", {
        item_id: pindah.item_id,
        from_location_id: pindah.from_location_id,
        to_location_id: Number(pindah.to_location_id),
        status: pindah.status,
        jumlah,
      });
      tutupDialog();
      setPesan(hasil.message || "Stok berhasil dipindahkan.");
      await muat();
    } catch (err) {
      setPindahErr(err.message || "Gagal menyimpan pemindahan. Coba lagi.");
    } finally {
      setMenyimpan(false);
    }
  }

  return (
    <StaffLayout judul="Dashboard">
      <div className="hal-head">
        <p className="hal-desc">
          Stok dipecah per status unit. Satu titik mewakili satu unit.
        </p>
        <p className="catatan-kecil">
          Angka stok di prototipe adalah data contoh.
        </p>
      </div>

      {pesan && (
        <div className="note note-ok" role="status">
          <span className="dot dot-ready" aria-hidden="true" />
          <span>{pesan}</span>
        </div>
      )}

      {adaMinus && (
        <div className="note note-warn" role="alert">
          <span className="dot dot-rusak" aria-hidden="true" />
          <span>
            Ada stok minus. Periksa kembali data stok sebelum dipakai.
          </span>
        </div>
      )}

      <div className="toolbar">
        <div className="chip-row" role="group" aria-label="Filter toko">
          <button
            type="button"
            className={`chip${filterLokasi === "" ? " chip-aktif" : ""}`}
            aria-pressed={filterLokasi === ""}
            onClick={() => setFilterLokasi("")}
          >
            Semua toko
          </button>
          {lokasi.map((l) => (
            <button
              key={l.id}
              type="button"
              className={`chip${String(filterLokasi) === String(l.id) ? " chip-aktif" : ""}`}
              aria-pressed={String(filterLokasi) === String(l.id)}
              onClick={() => setFilterLokasi(l.id)}
            >
              {l.nama}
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
        <div className="skeleton-table" aria-busy="true" aria-label="Memuat stok">
          {[0, 1, 2, 3, 4].map((i) => (
            <div className="sk-row" key={i}>
              <span className="sk sk-sm" />
              <span className="sk sk-lg" />
              <span className="sk sk-sm" />
              <span className="sk sk-sm" />
              <span className="sk sk-sm" />
            </div>
          ))}
        </div>
      ) : rowsTampil.length === 0 ? (
        <div className="state-box">
          <p>
            {rows.length === 0
              ? "Belum ada alat atau toko aktif. Tambahkan dulu di Data master."
              : "Tidak ada stok untuk toko yang dipilih."}
          </p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="tabel">
            <thead>
              <tr>
                <th scope="col">Alat</th>
                <th scope="col">Toko</th>
                {STATUS_STOK.map((s) => (
                  <th scope="col" className="num" key={s.key}>
                    <span className="th-status">
                      <span
                        className={`dot dot-${s.key}`}
                        aria-hidden="true"
                      />
                      {s.label}
                    </span>
                  </th>
                ))}
                <th scope="col">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {rowsTampil.map((row) => {
                const adaTujuanLain = lokasi.some(
                  (l) => l.id !== row.location_id
                );
                return (
                  <tr key={`${row.item_id}-${row.location_id}`}>
                    <th scope="row" className="sel-alat">
                      <span className="alat-nama">
                        {row.gambar ? (
                          <img className="alat-mini" src={row.gambar} alt="" />
                        ) : null}
                        <span>{row.item_nama}</span>
                      </span>
                      {row.is_habis_pakai ? (
                        <span className="tag">Habis pakai</span>
                      ) : null}
                    </th>
                    <td>{row.lokasi_nama}</td>
                    {STATUS_STOK.map((s) => {
                      const nilai = Number(row[s.key]) || 0;
                      return (
                        <td className="num stok-sel" key={s.key}>
                          {nilai < 0 ? (
                            <span className="angka-minus">
                              {nilai}
                              <span className="minus-tanda">minus</span>
                            </span>
                          ) : (
                            <>
                              <span className="angka">{nilai}</span>
                              <Halftone status={s.key} jumlah={nilai} />
                            </>
                          )}
                        </td>
                      );
                    })}
                    <td>
                      <button
                        type="button"
                        className="btn btn-ghost btn-kecil"
                        onClick={() => bukaDialog(row)}
                        disabled={!adaTujuanLain}
                        title={
                          adaTujuanLain
                            ? `Pindahkan stok ${row.item_nama}`
                            : "Butuh toko aktif lain untuk memindahkan stok"
                        }
                      >
                        Pindahkan
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <dialog
        ref={dialogRef}
        className="dialog"
        aria-labelledby="judul-pindah"
        onClose={() => setPindahErr("")}
      >
        <form className="dialog-isi" onSubmit={simpanPindah} noValidate>
          <h2 id="judul-pindah">Pindahkan stok</h2>
          <p className="dialog-sub">
            {pindah.item_nama} dari {pindah.asal_nama}
          </p>

          <div className="field">
            <label htmlFor="pindah-status">Status unit</label>
            <select
              id="pindah-status"
              value={pindah.status}
              onChange={(e) =>
                setPindah((p) => ({ ...p, status: e.target.value }))
              }
            >
              {STATUS_STOK.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
            <p className="field-hint">
              Tersedia {stokTersedia} unit {STATUS_LABEL[pindah.status].toLowerCase()} di{" "}
              {pindah.asal_nama}.
            </p>
          </div>

          <div className="field">
            <label htmlFor="pindah-tujuan">Toko tujuan</label>
            <select
              id="pindah-tujuan"
              value={pindah.to_location_id}
              onChange={(e) =>
                setPindah((p) => ({ ...p, to_location_id: e.target.value }))
              }
              aria-invalid={pindahErr ? "true" : undefined}
            >
              {lokasi
                .filter((l) => l.id !== pindah.from_location_id)
                .map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nama}
                  </option>
                ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="pindah-jumlah">Jumlah</label>
            <input
              id="pindah-jumlah"
              type="number"
              min="1"
              step="1"
              inputMode="numeric"
              value={pindah.jumlah}
              onChange={(e) =>
                setPindah((p) => ({ ...p, jumlah: e.target.value }))
              }
              aria-invalid={pindahErr ? "true" : undefined}
              aria-describedby={pindahErr ? "galat-pindah" : undefined}
            />
          </div>

          {pindahErr && (
            <p id="galat-pindah" className="form-error" role="alert">
              {pindahErr}
            </p>
          )}

          <div className="dialog-aksi">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={tutupDialog}
            >
              Batal
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={menyimpan}
            >
              {menyimpan ? "Menyimpan..." : "Pindahkan stok"}
            </button>
          </div>
        </form>
      </dialog>
    </StaffLayout>
  );
}
