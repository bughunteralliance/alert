import { useCallback, useEffect, useState } from "react";
import AdminLayout from "../layouts/AdminLayout";
import { detailInbox, formatRupiah } from "../api/payments";
import { pengembalian } from "../api/movements";
import { daftarAlat } from "../api/catalog";
import StatusBadge from "../components/StatusBadge";
import { statusPesanan } from "../components/statusPesanan";
import "./Pengembalian.css";

const KONDISI = ["baik", "rusak_ringan", "rusak_berat", "hilang"];
const METODE = ["tunai", "transfer", "qris"];

const barisKosong = () => ({
  itemId: "",
  locationId: "",
  qty: "1",
  condition: "baik",
  note: "",
});

export default function Pengembalian() {
  const [kode, setKode] = useState("");
  const [bookingId, setBookingId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [cariStatus, setCariStatus] = useState("idle"); // idle | memuat | siap | galat
  const [errorCari, setErrorCari] = useState("");

  const [alatList, setAlatList] = useState([]);
  const [baris, setBaris] = useState([barisKosong()]);
  const [denda, setDenda] = useState({ amount: "", method: "tunai", note: "" });

  const [pesan, setPesan] = useState("");
  const [errorSimpan, setErrorSimpan] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);

  useEffect(() => {
    daftarAlat()
      .then((data) => setAlatList(Array.isArray(data) ? data : []))
      .catch(() => setAlatList([]));
  }, []);

  const cari = useCallback(async (id) => {
    setCariStatus("memuat");
    setErrorCari("");
    setDetail(null);
    try {
      setDetail(await detailInbox(id));
      setBookingId(id);
      setCariStatus("siap");
    } catch (err) {
      setErrorCari(err.message || "Gagal memuat pesanan. Coba lagi.");
      setCariStatus("galat");
    }
  }, []);

  function submitCari(e) {
    e.preventDefault();
    setPesan("");
    const id = Number(kode);
    if (!Number.isInteger(id) || id <= 0) {
      setErrorCari("Nomor pesanan harus angka bulat lebih dari 0.");
      setCariStatus("galat");
      return;
    }
    cari(id);
  }

  function ubahBaris(index, patch) {
    setBaris((rows) => rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  }

  function tambahBaris() {
    setBaris((rows) => [...rows, barisKosong()]);
  }

  function hapusBaris(index) {
    setBaris((rows) => (rows.length === 1 ? [barisKosong()] : rows.filter((_, i) => i !== index)));
  }

  async function simpan(e) {
    e.preventDefault();
    setErrorSimpan("");
    setPesan("");

    if (!bookingId) {
      setErrorSimpan("Cari pesanan dulu sebelum mencatat pengembalian.");
      return;
    }
    for (const [i, b] of baris.entries()) {
      if (!b.itemId) return setErrorSimpan(`Baris ${i + 1}: pilih alat dulu.`);
      if (!Number.isInteger(Number(b.locationId)) || Number(b.locationId) <= 0)
        return setErrorSimpan(`Baris ${i + 1}: ID toko harus angka bulat lebih dari 0.`);
      if (!Number.isInteger(Number(b.qty)) || Number(b.qty) <= 0)
        return setErrorSimpan(`Baris ${i + 1}: jumlah harus angka bulat lebih dari 0.`);
    }
    if (denda.amount !== "" && (!Number.isFinite(Number(denda.amount)) || Number(denda.amount) < 0)) {
      setErrorSimpan("Jumlah denda harus angka 0 atau lebih.");
      return;
    }

    setMenyimpan(true);
    try {
      const hasil = await pengembalian({
        bookingId,
        items: baris.map((b) => ({
          itemId: Number(b.itemId),
          locationId: Number(b.locationId),
          qty: Number(b.qty),
          condition: b.condition,
          note: b.note.trim() || null,
        })),
        denda:
          denda.amount === ""
            ? null
            : {
                amount: Number(denda.amount),
                method: denda.method,
                note: denda.note.trim() || null,
              },
      });
      const jumlahUnit = hasil.movements.reduce((n, m) => n + Number(m.qty), 0);
      setPesan(
        `Pengembalian tercatat: ${jumlahUnit} unit diperiksa${
          hasil.payment ? `, denda ${formatRupiah(hasil.payment.amount)}` : ", tanpa denda"
        }.`
      );
      setBaris([barisKosong()]);
      setDenda({ amount: "", method: "tunai", note: "" });
      await cari(bookingId);
    } catch (err) {
      setErrorSimpan(err.message || "Gagal menyimpan pengembalian. Coba lagi.");
    } finally {
      setMenyimpan(false);
    }
  }

  const statusNow = detail
    ? statusPesanan({ ...detail.stock, dpPaidAt: detail.payment?.dpPaidAt })
    : "menunggu";

  return (
    <AdminLayout judul="Pengembalian">
      <div className="adm-hal-head">
        <p className="adm-hal-desc">
          Cari pesanan aktif, periksa kelengkapan unit yang kembali, lalu catat
          denda bila ada.
        </p>
      </div>

      {pesan && (
        <div className="adm-note adm-note-ok" role="status">
          <span className="adm-dot adm-dot-ok" aria-hidden="true" />
          <span>{pesan}</span>
        </div>
      )}

      <form className="pg-cari" onSubmit={submitCari} role="search">
        <div className="adm-field">
          <label htmlFor="cari-pesanan">Cari pesanan aktif</label>
          <input
            id="cari-pesanan"
            value={kode}
            onChange={(e) => setKode(e.target.value)}
            placeholder="Nomor pesanan, mis. 1"
            inputMode="numeric"
            autoComplete="off"
          />
          <p className="adm-field-hint">
            Kode pesanan (ALT-...) belum tersedia dari API katalog, jadi untuk
            sementara masukkan nomor pesanan.
          </p>
        </div>
        <button type="submit" className="adm-btn adm-btn-primary" disabled={cariStatus === "memuat"}>
          {cariStatus === "memuat" ? "Mencari..." : "Cari"}
        </button>
      </form>

      {cariStatus === "galat" && (
        <div className="adm-state" role="alert">
          <p>{errorCari}</p>
        </div>
      )}

      {cariStatus === "siap" && detail && (
        <>
          <section className="pg-ringkas" aria-label="Ringkasan pesanan">
            <div>
              <p className="pg-label">Pesanan</p>
              <p className="pg-kode">#{bookingId}</p>
            </div>
            <div>
              <p className="pg-label">Status</p>
              <StatusBadge status={statusNow} />
            </div>
            <div>
              <p className="pg-label">Unit keluar</p>
              <p>{detail.stock?.qtyOut ?? 0}</p>
            </div>
            <div>
              <p className="pg-label">Unit kembali</p>
              <p>{detail.stock?.qtyBack ?? 0}</p>
            </div>
            <div>
              <p className="pg-label">Bermasalah</p>
              <p>{detail.stock?.qtyIssue ?? 0}</p>
            </div>
          </section>

          <div className="adm-note adm-note-warn">
            <span className="adm-dot adm-dot-warn" aria-hidden="true" />
            <span>
              Tanggal jatuh tempo dan denda otomatis belum bisa dihitung karena
              data sewa belum tersedia dari modul katalog. Perbandingan
              kelengkapan resmi juga menunggu API booking_details. Isi unit dan
              denda secara manual di bawah.
            </span>
          </div>

          <form onSubmit={simpan} noValidate>
            <section aria-labelledby="judul-unit">
              <h2 id="judul-unit" className="pg-sub">Unit diperiksa</h2>
              {baris.map((b, i) => (
                <fieldset className="pg-baris" key={i}>
                  <legend>Unit {i + 1}</legend>
                  <div className="adm-form-grid">
                    <div className="adm-field">
                      <label htmlFor={`pg-alat-${i}`}>Alat</label>
                      <select
                        id={`pg-alat-${i}`}
                        value={b.itemId}
                        onChange={(e) => ubahBaris(i, { itemId: e.target.value })}
                      >
                        <option value="">Pilih alat</option>
                        {alatList.map((a) => (
                          <option key={a.id} value={a.id}>{a.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="adm-field">
                      <label htmlFor={`pg-toko-${i}`}>ID toko</label>
                      <input
                        id={`pg-toko-${i}`}
                        type="number"
                        min="1"
                        step="1"
                        inputMode="numeric"
                        value={b.locationId}
                        onChange={(e) => ubahBaris(i, { locationId: e.target.value })}
                      />
                    </div>
                    <div className="adm-field">
                      <label htmlFor={`pg-qty-${i}`}>Jumlah</label>
                      <input
                        id={`pg-qty-${i}`}
                        type="number"
                        min="1"
                        step="1"
                        inputMode="numeric"
                        value={b.qty}
                        onChange={(e) => ubahBaris(i, { qty: e.target.value })}
                      />
                    </div>
                    <div className="adm-field">
                      <label htmlFor={`pg-kondisi-${i}`}>Kondisi</label>
                      <select
                        id={`pg-kondisi-${i}`}
                        value={b.condition}
                        onChange={(e) => ubahBaris(i, { condition: e.target.value })}
                      >
                        {KONDISI.map((k) => (
                          <option key={k} value={k}>{k}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="adm-btn adm-btn-ghost adm-btn-kecil"
                    onClick={() => hapusBaris(i)}
                  >
                    Hapus unit
                  </button>
                </fieldset>
              ))}
              <button type="button" className="adm-btn adm-btn-ghost" onClick={tambahBaris}>
                Tambah unit
              </button>
            </section>

            <section aria-labelledby="judul-denda" className="pg-denda">
              <h2 id="judul-denda" className="pg-sub">Denda (opsional)</h2>
              <div className="adm-form-grid">
                <div className="adm-field">
                  <label htmlFor="pg-denda-jumlah">Jumlah (Rp)</label>
                  <input
                    id="pg-denda-jumlah"
                    type="number"
                    min="0"
                    step="1"
                    inputMode="numeric"
                    value={denda.amount}
                    onChange={(e) => setDenda((d) => ({ ...d, amount: e.target.value }))}
                    placeholder="Kosongkan bila tidak ada denda"
                  />
                </div>
                <div className="adm-field">
                  <label htmlFor="pg-denda-metode">Metode</label>
                  <select
                    id="pg-denda-metode"
                    value={denda.method}
                    onChange={(e) => setDenda((d) => ({ ...d, method: e.target.value }))}
                  >
                    {METODE.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="adm-field">
                <label htmlFor="pg-denda-catatan">Catatan denda (opsional)</label>
                <input
                  id="pg-denda-catatan"
                  value={denda.note}
                  onChange={(e) => setDenda((d) => ({ ...d, note: e.target.value }))}
                  placeholder="mis. telat 2 hari + tenda sobek"
                />
              </div>
            </section>

            {errorSimpan && (
              <p className="adm-form-error" role="alert">{errorSimpan}</p>
            )}

            <button type="submit" className="adm-btn adm-btn-primary" disabled={menyimpan}>
              {menyimpan ? "Menyimpan..." : "Simpan pengembalian"}
            </button>
          </form>
        </>
      )}
    </AdminLayout>
  );
}
