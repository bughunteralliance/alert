/* Halaman 14 Laporan.

   Ringkasan dari GET /api/operasional/laporan, bentuk balasannya:
   { pesanan: { total, perStatus }, pembayaran, barangRusak }.

   Kunci pembayaran dibaca apa adanya dari balasan, bukan ditulis mati:
   schema saat ini memakai dp/pelunasan/denda, dan kalau ERD nanti berubah
   ke Belum/DP/Lunas halaman ini tetap jalan dengan label cadangan.

   Angka 0 tetap ditampilkan saat belum ada transaksi (DESIGN.md bagian 7),
   tidak diganti halaman kosong. */

import { useEffect, useState } from "react";
import { laporan } from "../api/operasional";
import StafLayout from "../layouts/StafLayout";
import "./Laporan.css";

const PERAN = ["pemilik", "admin"];

const LABEL_PEMBAYARAN = {
  dp: "DP",
  pelunasan: "Pelunasan",
  denda: "Denda",
  Belum: "Belum bayar",
  Lunas: "Lunas",
};

const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

function labelPembayaran(kunci) {
  return LABEL_PEMBAYARAN[kunci] || kunci;
}

export default function Laporan() {
  const [status, setStatus] = useState("memuat"); // memuat | siap | galat
  const [data, setData] = useState(null);
  const [galat, setGalat] = useState("");
  const [versi, setVersi] = useState(0);

  useEffect(() => {
    let batal = false;

    (async () => {
      try {
        const isi = await laporan();
        if (batal) return;
        setData(isi);
        setGalat("");
        setStatus("siap");
      } catch (err) {
        if (batal) return;
        setGalat(err.message || "Gagal memuat laporan.");
        setStatus("galat");
      }
    })();

    return () => {
      batal = true;
    };
  }, [versi]);

  // Ulangi memakai efek yang sama lewat versi, supaya tidak ada setState
  // sinkron di dalam effect.
  function ulangi() {
    setStatus("memuat");
    setVersi((v) => v + 1);
  }

  const perStatus = Object.entries(data?.pesanan?.perStatus || {});
  const pembayaran = Object.entries(data?.pembayaran || {});
  const barangRusak = Number(data?.barangRusak || 0);
  const totalPembayaran = pembayaran.reduce((n, [, v]) => n + Number(v.total || 0), 0);
  const totalTransaksiPembayaran = pembayaran.reduce((n, [, v]) => n + Number(v.jumlah || 0), 0);
  const belumAdaTransaksi =
    Number(data?.pesanan?.total || 0) === 0 && totalTransaksiPembayaran === 0 && barangRusak === 0;

  const angka = [
    { label: "Total pesanan", nilai: Number(data?.pesanan?.total || 0) },
    {
      label: "Menunggu konfirmasi",
      nilai: Number(data?.pesanan?.perStatus?.["Menunggu Konfirmasi"] || 0),
    },
    { label: "Pesanan selesai", nilai: Number(data?.pesanan?.perStatus?.Selesai || 0) },
    { label: "Barang rusak", nilai: barangRusak },
  ];

  return (
    <StafLayout judul="Laporan" peranDiizinkan={PERAN}>
      <section className="lap" aria-labelledby="lap-ringkasan">
        <h2 id="lap-ringkasan">Ringkasan</h2>

        {status === "memuat" ? (
          <div className="lap-angka" aria-busy="true" aria-label="Memuat ringkasan">
            {[0, 1, 2, 3].map((n) => (
              <div key={n} className="lap-kartu lap-skeleton" aria-hidden="true">
                <span />
                <span />
              </div>
            ))}
          </div>
        ) : null}

        {status === "galat" ? (
          <div className="lap-galat" role="alert">
            <p>{galat}</p>
            <button type="button" className="lap-ulangi" onClick={ulangi}>
              Ulangi
            </button>
          </div>
        ) : null}

        {status === "siap" && data ? (
          <>
            <div className="lap-angka">
              {angka.map((a) => (
                <div key={a.label} className="lap-kartu">
                  <span className="lap-label">{a.label}</span>
                  <b className="lap-nilai" data-angka>
                    {a.nilai}
                  </b>
                </div>
              ))}
            </div>

            {belumAdaTransaksi ? (
              <p className="lap-catatan">
                Belum ada transaksi. Angka di atas akan terisi setelah ada
                pesanan dan pembayaran.
              </p>
            ) : null}

            <div className="lap-tabel-bungkus">
              <table className="lap-tabel">
                <caption className="sr-only">Rekap pesanan per status</caption>
                <thead>
                  <tr>
                    <th scope="col">Status pesanan</th>
                    <th scope="col">Jumlah</th>
                  </tr>
                </thead>
                <tbody>
                  {perStatus.map(([nama, jumlah]) => (
                    <tr key={nama}>
                      <td>{nama}</td>
                      <td data-angka>{jumlah}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row">Total</th>
                    <td data-angka>{data.pesanan.total}</td>
                  </tr>
                </tfoot>
              </table>

              <table className="lap-tabel">
                <caption className="sr-only">Rekap pembayaran</caption>
                <thead>
                  <tr>
                    <th scope="col">Jenis pembayaran</th>
                    <th scope="col">Transaksi</th>
                    <th scope="col">Nilai</th>
                  </tr>
                </thead>
                <tbody>
                  {pembayaran.map(([kunci, isi]) => (
                    <tr key={kunci}>
                      <td>{labelPembayaran(kunci)}</td>
                      <td data-angka>{isi.jumlah}</td>
                      <td data-angka>{rupiah.format(Number(isi.total))}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row">Total</th>
                    <td data-angka>{totalTransaksiPembayaran}</td>
                    <td data-angka>{rupiah.format(totalPembayaran)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <section className="lap-perhatian" aria-labelledby="lap-perhatian">
              <h2 id="lap-perhatian">Perlu perhatian</h2>
              {barangRusak === 0 ? (
                <p className="lap-catatan">Tidak ada barang rusak yang menunggu keputusan.</p>
              ) : (
                <ul className="lap-daftar">
                  <li>
                    <span className="lap-tanda" aria-hidden="true" />
                    {barangRusak} barang rusak menunggu keputusan penanganan.
                  </li>
                </ul>
              )}
            </section>
          </>
        ) : null}
      </section>
    </StafLayout>
  );
}
