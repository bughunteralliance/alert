/* Halaman Dashboard staff.

   Ringkasan dua antrean yang dikerjakan peran staff: cuci dan packing.
   Datanya dari endpoint yang sama dengan halaman masing-masing
   (GET /api/operasional/cuci dan /packing), jadi angka di sini selalu
   sama dengan isi tabel di sana. Tidak ada aksi di halaman ini, hanya
   tautan ke antreannya. */

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { antreanCuci, antreanPacking } from "../api/operasional";
import StafLayout from "../layouts/StafLayout";
import "./Dashboard.css";

const PERAN = ["staff", "admin"];

const jumlahUnit = (daftar) =>
  daftar.reduce((n, b) => n + Number(b.qty || 0), 0);

export default function Dashboard() {
  const [status, setStatus] = useState("memuat"); // memuat | siap | galat
  const [cuci, setCuci] = useState([]);
  const [packing, setPacking] = useState([]);
  const [galat, setGalat] = useState("");
  const [versi, setVersi] = useState(0);

  useEffect(() => {
    let batal = false;

    (async () => {
      try {
        // Kedua antrean diambil bersamaan; gagal salah satu = gagal semua.
        const [dataCuci, dataPacking] = await Promise.all([
          antreanCuci(),
          antreanPacking(),
        ]);
        if (batal) return;
        setCuci(Array.isArray(dataCuci) ? dataCuci : []);
        setPacking(Array.isArray(dataPacking) ? dataPacking : []);
        setGalat("");
        setStatus("siap");
      } catch (err) {
        if (batal) return;
        setGalat(err.message || "Gagal memuat ringkasan antrean.");
        setStatus("galat");
      }
    })();

    return () => {
      batal = true;
    };
  }, [versi]);

  function ulangi() {
    setStatus("memuat");
    setVersi((v) => v + 1);
  }

  const unitCuci = jumlahUnit(cuci);
  const unitPacking = jumlahUnit(packing);
  const kosong = unitCuci === 0 && unitPacking === 0;

  const kartu = [
    {
      kunci: "cuci",
      judul: "Antrean cuci",
      unit: unitCuci,
      baris: cuci.length,
      keterangan:
        "Alat yang kembali dari pelanggan dan perlu dicuci sebelum dipacking.",
      ke: "/cuci",
      aksi: "Buka antrean cuci",
    },
    {
      kunci: "packing",
      judul: "Antrean packing",
      unit: unitPacking,
      baris: packing.length,
      keterangan:
        "Pesanan terkonfirmasi yang menunggu dicek dan dipacking.",
      ke: "/packing",
      aksi: "Buka antrean packing",
    },
  ];

  return (
    <StafLayout
      judul="Dashboard"
      peranDiizinkan={PERAN}
      lencanaCuci={status === "siap" ? unitCuci : null}
      lencanaPacking={status === "siap" ? unitPacking : null}
    >
      <section className="das" aria-labelledby="das-isi">
        <div className="das-kepala">
          <h2 id="das-isi">Ringkasan antrean</h2>
          <p className="das-ringkas">Pilih antrean yang mau dikerjakan.</p>
        </div>

        {status === "memuat" ? (
          <div className="das-grid" aria-busy="true" aria-label="Memuat ringkasan">
            {[0, 1].map((n) => (
              <div key={n} className="das-kartu das-skeleton" aria-hidden="true">
                <span />
                <span />
                <span />
              </div>
            ))}
          </div>
        ) : null}

        {status === "galat" ? (
          <div className="das-galat" role="alert">
            <p>{galat}</p>
            <button type="button" className="das-ulangi" onClick={ulangi}>
              Ulangi
            </button>
          </div>
        ) : null}

        {status === "siap" ? (
          <>
            <div className="das-grid">
              {kartu.map((k) => (
                <article key={k.kunci} className="das-kartu">
                  <h3>{k.judul}</h3>
                  <p className="das-angka" data-angka>
                    {k.unit} unit
                  </p>
                  <p className="das-catatan" data-angka>
                    {k.baris} baris antrean
                  </p>
                  <p className="das-keterangan">{k.keterangan}</p>
                  <Link to={k.ke} className="das-tautan">
                    {k.aksi}
                  </Link>
                </article>
              ))}
            </div>

            {kosong ? (
              <p className="das-kosong">
                Belum ada antrean yang menunggu. Kedua antrean kosong.
              </p>
            ) : null}
          </>
        ) : null}
      </section>
    </StafLayout>
  );
}
