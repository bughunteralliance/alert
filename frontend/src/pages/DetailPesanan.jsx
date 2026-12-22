import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import AdminLayout from "../layouts/AdminLayout";
import {
  catatDp,
  detailInbox,
  formatRupiah,
  formatTanggal,
} from "../api/payments";
import StatusBadge from "../components/StatusBadge";
import { statusPesanan } from "../components/statusPesanan";
import { Skeleton, Galat } from "../components/PesananStates";
import "./DetailPesanan.css";

const METODE = ["tunai", "transfer", "qris"];

export default function DetailPesanan() {
  const { kode } = useParams();
  const bookingId = Number(kode);
  const valid = Number.isInteger(bookingId) && bookingId > 0;

  const [status, setStatus] = useState("memuat"); // memuat | siap | galat
  const [error, setError] = useState("");
  const [detail, setDetail] = useState(null);
  const [pesan, setPesan] = useState("");

  const dialogRef = useRef(null);
  const [form, setForm] = useState({ amount: "", method: "tunai", note: "" });
  const [formErr, setFormErr] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);

  const muat = useCallback(async () => {
    if (!valid) {
      setStatus("galat");
      setError("Nomor pesanan tidak valid. Kembali ke daftar pesanan.");
      return;
    }
    setStatus("memuat");
    setError("");
    try {
      setDetail(await detailInbox(bookingId));
      setStatus("siap");
    } catch (err) {
      setError(err.message || "Gagal memuat detail pesanan. Coba lagi.");
      setStatus("galat");
    }
  }, [bookingId, valid]);

  useEffect(() => {
    // eslint-disable-next-line react/set-state-in-effect
    muat();
  }, [muat]);

  function bukaDialog() {
    setForm({ amount: "", method: "tunai", note: "" });
    setFormErr("");
    dialogRef.current?.showModal();
  }

  async function simpanDp(e) {
    e.preventDefault();
    setFormErr("");
    const amount = Number(form.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setFormErr("Jumlah DP harus angka lebih dari 0.");
      return;
    }

    setMenyimpan(true);
    try {
      await catatDp({
        bookingId,
        amount,
        method: form.method,
        note: form.note.trim() || null,
      });
      dialogRef.current?.close();
      setPesan("DP berhasil dicatat.");
      await muat();
    } catch (err) {
      setFormErr(err.message || "Gagal menyimpan DP. Coba lagi.");
    } finally {
      setMenyimpan(false);
    }
  }

  const payment = detail?.payment;
  const stock = detail?.stock;
  const statusNow = detail
    ? statusPesanan({ ...stock, dpPaidAt: payment?.dpPaidAt })
    : "menunggu";
  const dpSudahMasuk = Number(payment?.dpAmount) > 0;

  return (
    <AdminLayout judul="Detail pesanan">
      <p className="detail-remah">
        <Link to="/admin/pesanan">Pesanan masuk</Link>
        <span aria-hidden="true"> / </span>#{kode}
      </p>

      {pesan && (
        <div className="adm-note adm-note-ok" role="status">
          <span className="adm-dot adm-dot-ok" aria-hidden="true" />
          <span>{pesan}</span>
        </div>
      )}

      {status === "galat" ? (
        <Galat pesan={error} onUlang={valid ? muat : null} />
      ) : status === "memuat" ? (
        <Skeleton baris={4} kolom={4} label="Memuat detail pesanan" />
      ) : (
        <>
          <section className="detail-kepala" aria-labelledby="judul-pesanan">
            <div>
              <h2 id="judul-pesanan" className="detail-kode">
                #{bookingId}
              </h2>
              <p className="adm-catatan-kecil">
                Kode pesanan dan data pemesan menunggu API modul katalog.
              </p>
            </div>
            <StatusBadge status={statusNow} />
          </section>

          <section className="detail-grid" aria-label="Ringkasan">
            <div className="detail-kartu">
              <p className="detail-label">DP</p>
              <p className="detail-angka">{formatRupiah(payment?.dpAmount)}</p>
              <p className="detail-kecil">
                {payment?.dpPaidAt
                  ? `Masuk ${formatTanggal(payment.dpPaidAt)}`
                  : "Belum masuk"}
              </p>
            </div>
            <div className="detail-kartu">
              <p className="detail-label">Pelunasan</p>
              <p className="detail-angka">{formatRupiah(payment?.pelunasanAmount)}</p>
            </div>
            <div className="detail-kartu">
              <p className="detail-label">Denda</p>
              <p className="detail-angka">{formatRupiah(payment?.dendaAmount)}</p>
            </div>
            <div className="detail-kartu">
              <p className="detail-label">Total lunas</p>
              <p className="detail-angka">{formatRupiah(payment?.totalLunas)}</p>
            </div>
          </section>

          <section className="detail-kartu detail-unit" aria-label="Ringkasan unit">
            <p className="detail-label">Unit</p>
            <p>
              <span>{stock?.qtyOut ?? 0} keluar</span>
              <span aria-hidden="true"> · </span>
              <span>{stock?.qtyBack ?? 0} kembali</span>
              {Number(stock?.qtyIssue) > 0 && (
                <>
                  <span aria-hidden="true"> · </span>
                  <strong>{stock.qtyIssue} bermasalah</strong>
                </>
              )}
            </p>
            <p className="detail-kecil">
              Dialokasikan {formatTanggal(stock?.allocatedAt)} · diserahkan{" "}
              {formatTanggal(stock?.handedOverAt)} · kembali{" "}
              {formatTanggal(stock?.returnedAt)}
            </p>
          </section>

          <section className="detail-aksi" aria-label="Aksi pesanan">
            <button
              type="button"
              className="adm-btn adm-btn-primary"
              onClick={bukaDialog}
              disabled={dpSudahMasuk}
            >
              {dpSudahMasuk ? "DP sudah masuk" : "Catat DP"}
            </button>
            <Link className="adm-btn adm-btn-ghost" to="/admin/pesanan">
              Kembali ke daftar
            </Link>
          </section>

          <section aria-labelledby="judul-riwayat-bayar">
            <h2 id="judul-riwayat-bayar" className="detail-sub">
              Riwayat pembayaran
            </h2>
            {detail.payments.length === 0 ? (
              <p className="detail-kecil">Belum ada pembayaran.</p>
            ) : (
              <div className="adm-table-wrap">
                <table className="adm-tabel">
                  <thead>
                    <tr>
                      <th scope="col">Tipe</th>
                      <th scope="col" className="num">Jumlah</th>
                      <th scope="col">Metode</th>
                      <th scope="col">Status</th>
                      <th scope="col">Tanggal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.payments.map((p) => (
                      <tr key={p.id}>
                        <td>{p.type}</td>
                        <td className="num">{formatRupiah(p.amount)}</td>
                        <td>{p.method}</td>
                        <td><StatusBadge status={p.status} /></td>
                        <td>{formatTanggal(p.paidAt || p.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section aria-labelledby="judul-riwayat-unit">
            <h2 id="judul-riwayat-unit" className="detail-sub">
              Riwayat unit
            </h2>
            {detail.movements.length === 0 ? (
              <p className="detail-kecil">Belum ada pergerakan unit.</p>
            ) : (
              <div className="adm-table-wrap">
                <table className="adm-tabel">
                  <thead>
                    <tr>
                      <th scope="col">Tipe</th>
                      <th scope="col">Arah</th>
                      <th scope="col" className="num">Qty</th>
                      <th scope="col">Kondisi</th>
                      <th scope="col">Tanggal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.movements.map((m) => (
                      <tr key={m.id}>
                        <td>{m.type}</td>
                        <td>{m.direction}</td>
                        <td className="num">{m.qty}</td>
                        <td>{m.condition}</td>
                        <td>{formatTanggal(m.movedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <dialog
        ref={dialogRef}
        className="adm-dialog"
        aria-labelledby="judul-dp"
        onClose={() => setFormErr("")}
      >
        <form className="adm-dialog-isi" onSubmit={simpanDp} noValidate>
          <h2 id="judul-dp">Catat DP</h2>
          <p className="adm-dialog-sub">Pesanan #{bookingId}</p>

          <div className="adm-field">
            <label htmlFor="dp-jumlah">Jumlah DP (Rp)</label>
            <input
              id="dp-jumlah"
              type="number"
              min="1"
              step="1"
              inputMode="numeric"
              value={form.amount}
              onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
              aria-invalid={formErr ? "true" : undefined}
              aria-describedby={formErr ? "err-dp" : undefined}
            />
          </div>

          <div className="adm-field">
            <label htmlFor="dp-metode">Metode</label>
            <select
              id="dp-metode"
              value={form.method}
              onChange={(e) => setForm((f) => ({ ...f, method: e.target.value }))}
            >
              {METODE.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>

          <div className="adm-field">
            <label htmlFor="dp-catatan">Catatan (opsional)</label>
            <input
              id="dp-catatan"
              value={form.note}
              onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
              placeholder="mis. transfer BCA"
            />
          </div>

          {formErr && (
            <p id="err-dp" className="adm-form-error" role="alert">
              {formErr}
            </p>
          )}

          <div className="adm-dialog-aksi">
            <button
              type="button"
              className="adm-btn adm-btn-ghost"
              onClick={() => dialogRef.current?.close()}
            >
              Batal
            </button>
            <button type="submit" className="adm-btn adm-btn-primary" disabled={menyimpan}>
              {menyimpan ? "Menyimpan..." : "Simpan DP"}
            </button>
          </div>
        </form>
      </dialog>
    </AdminLayout>
  );
}
