import { useCallback, useEffect, useState } from "react";
import AdminLayout from "../layouts/AdminLayout";
import { detailInbox, formatRupiah, formatTanggal } from "../api/payments";
import { serahTerima } from "../api/movements";
import { daftarAlat } from "../api/catalog";
import StatusBadge from "../components/StatusBadge";
import { statusPesanan } from "../components/statusPesanan";
import "./SerahTerima.css";

const KONDISI = ["baik", "rusak_ringan", "rusak_berat"];
const METODE = ["tunai", "transfer", "qris"];

const barisKosong = () => ({
  itemId: "",
  locationId: "",
  qty: "1",
  condition: "baik",
  note: "",
});

export default function SerahTerima() {
  const [kode, setKode] = useState("");
  const [bookingId, setBookingId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [cariStatus, setCariStatus] = useState("idle"); // idle | memuat | siap | galat
  const [errorCari, setErrorCari] = useState("");

  const [alatList, setAlatList] = useState([]);
  const [baris, setBaris] = useState([barisKosong()]);
  const [payment, setPayment] = useState({ amount: "", method: "tunai", note: "" });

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
      setErrorSimpan("Cari pesanan dulu sebelum mencatat serah terima.");
      return;
    }
    for (const [i, b] of baris.entries()) {
      if (!b.itemId) return setErrorSimpan(`Baris ${i + 1}: pilih alat dulu.`);
      if (!Number.isInteger(Number(b.locationId)) || Number(b.locationId) <= 0)
        return setErrorSimpan(`Baris ${i + 1}: ID toko harus angka bulat lebih dari 0.`);
      if (!Number.isInteger(Number(b.qty)) || Number(b.qty) <= 0)
        return setErrorSimpan(`Baris ${i + 1}: jumlah harus angka bulat lebih dari 0.`);
    }
    const amount = Number(payment.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setErrorSimpan("Jumlah pelunasan harus angka lebih dari 0.");
      return;
    }

    setMenyimpan(true);
    try {
      const hasil = await serahTerima({
        bookingId,
        items: baris.map((b) => ({
          itemId: Number(b.itemId),
          locationId: Number(b.locationId),
          qty: Number(b.qty),
          condition: b.condition,
          note: b.note.trim() || null,
        })),
        payment: {
          amount,
          method: payment.method,
          note: payment.note.trim() || null,
        },
      });
      const jumlahUnit = hasil.movements.reduce((n, m) => n + Number(m.qty), 0);
      setPesan(
        `Serah terima tercatat: ${jumlahUnit} unit keluar, pelunasan ${formatRupiah(
          hasil.payment?.amount
        )}.`
      );
      setBaris([barisKosong()]);
      setPayment({ amount: "", method: "tunai", note: "" });
      await cari(bookingId);
    } catch (err) {
      setErrorSimpan(err.message || "Gagal menyimpan serah terima. Coba lagi.");
    } finally {
      setMenyimpan(false);
    }
  }

  const statusNow = detail
    ? statusPesanan({ ...detail.stock, dpPaidAt: detail.payment?.dpPaidAt })
    : "menunggu";

  return (
    <AdminLayout judul="Transaksi keluar">
      <div className="adm-hal-head">
        <p className="adm-hal-desc">
          Cari pesanan yang siap diserahkan, lalu catat unit yang keluar dan
          pelunasannya.
        </p>
      </div>

      {pesan && (
        <div className="adm-note adm-note-ok" role="status">
          <span className="adm-dot adm-dot-ok" aria-hidden="true" />
          <span>{pesan}</span>
        </div>
      )}

      <form className="st-cari" onSubmit={submitCari} role="search">
        <div className="adm-field">
          <label htmlFor="cari-pesanan">Cari pesanan siap serah</label>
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
          <section className="st-ringkas" aria-label="Ringkasan pesanan">
            <div>
              <p className="st-label">Pesanan</p>
              <p className="st-kode">#{bookingId}</p>
            </div>
            <div>
              <p className="st-label">Status</p>
              <StatusBadge status={statusNow} />
            </div>
            <div>
              <p className="st-label">DP</p>
              <p>{formatRupiah(detail.payment?.dpAmount)}</p>
            </div>
            <div>
              <p className="st-label">Unit keluar</p>
              <p>{detail.stock?.qtyOut ?? 0}</p>
            </div>
            <div>
              <p className="st-label">Terakhir kembali</p>
              <p>{formatTanggal(detail.stock?.returnedAt)}</p>
            </div>
          </section>

          <div className="adm-note adm-note-warn">
            <span className="adm-dot adm-dot-warn" aria-hidden="true" />
            <span>
              Checklist kelengkapan dari pesanan belum tersedia (menunggu API
              booking_details dari modul katalog). Isi unit secara manual di
              bawah sampai API itu ada.
            </span>
          </div>

          <form onSubmit={simpan} noValidate>
            <section aria-labelledby="judul-unit">
              <h2 id="judul-unit" className="st-sub">Unit diserahkan</h2>
              {baris.map((b, i) => (
                <fieldset className="st-baris" key={i}>
                  <legend>Unit {i + 1}</legend>
                  <div className="adm-form-grid">
                    <div className="adm-field">
                      <label htmlFor={`st-alat-${i}`}>Alat</label>
                      <select
                        id={`st-alat-${i}`}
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
                      <label htmlFor={`st-toko-${i}`}>ID toko</label>
                      <input
                        id={`st-toko-${i}`}
                        type="number"
                        min="1"
                        step="1"
                        inputMode="numeric"
                        value={b.locationId}
                        onChange={(e) => ubahBaris(i, { locationId: e.target.value })}
                      />
                    </div>
                    <div className="adm-field">
                      <label htmlFor={`st-qty-${i}`}>Jumlah</label>
                      <input
                        id={`st-qty-${i}`}
                        type="number"
                        min="1"
                        step="1"
                        inputMode="numeric"
                        value={b.qty}
                        onChange={(e) => ubahBaris(i, { qty: e.target.value })}
                      />
                    </div>
                    <div className="adm-field">
                      <label htmlFor={`st-kondisi-${i}`}>Kondisi</label>
                      <select
                        id={`st-kondisi-${i}`}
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

            <section aria-labelledby="judul-bayar" className="st-bayar">
              <h2 id="judul-bayar" className="st-sub">Pelunasan</h2>
              <div className="adm-form-grid">
                <div className="adm-field">
                  <label htmlFor="st-jumlah">Jumlah (Rp)</label>
                  <input
                    id="st-jumlah"
                    type="number"
                    min="1"
                    step="1"
                    inputMode="numeric"
                    value={payment.amount}
                    onChange={(e) => setPayment((p) => ({ ...p, amount: e.target.value }))}
                  />
                </div>
                <div className="adm-field">
                  <label htmlFor="st-metode">Metode</label>
                  <select
                    id="st-metode"
                    value={payment.method}
                    onChange={(e) => setPayment((p) => ({ ...p, method: e.target.value }))}
                  >
                    {METODE.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="adm-field">
                <label htmlFor="st-catatan">Catatan (opsional)</label>
                <input
                  id="st-catatan"
                  value={payment.note}
                  onChange={(e) => setPayment((p) => ({ ...p, note: e.target.value }))}
                />
              </div>
            </section>

            {errorSimpan && (
              <p className="adm-form-error" role="alert">{errorSimpan}</p>
            )}

            <button type="submit" className="adm-btn adm-btn-primary" disabled={menyimpan}>
              {menyimpan ? "Menyimpan..." : "Simpan serah terima"}
            </button>
          </form>
        </>
      )}
    </AdminLayout>
  );
}
