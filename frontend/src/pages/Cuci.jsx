/* Halaman 12 Antrean cuci.

   Tata letak staf dua kolom: sidebar dari StafLayout, isi di kanan.
   Tiap baris menampilkan data yang benar-benar ada di
   GET /api/operasional/cuci: alat, toko, jumlah unit per status stok.

   Tombol aksi sengaja nonaktif: backend baru punya endpoint baca, belum ada
   endpoint yang memindahkan unit dari cuci ke packing. Tombol mati tanpa
   tujuan dilarang DESIGN.md 12, jadi diberi label "segera hadir". */

import { useEffect, useState } from "react";
import { antreanCuci } from "../api/operasional";
import StafLayout from "../layouts/StafLayout";
import "./Cuci.css";

const PERAN = ["tim_cuci", "admin"];
const BATAS_AWAL = 20;

const jumlahUnit = (daftar) => daftar.reduce((n, b) => n + Number(b.qty || 0), 0);

export default function Cuci() {
  const [status, setStatus] = useState("memuat"); // memuat | siap | galat
  const [baris, setBaris] = useState([]);
  const [galat, setGalat] = useState("");
  const [versi, setVersi] = useState(0);
  const [cari, setCari] = useState("");
  const [batas, setBatas] = useState(BATAS_AWAL);

  useEffect(() => {
    let batal = false;

    (async () => {
      try {
        const data = await antreanCuci();
        if (batal) return;
        setBaris(Array.isArray(data) ? data : []);
        setGalat("");
        setStatus("siap");
      } catch (err) {
        if (batal) return;
        setGalat(err.message || "Gagal memuat antrean cuci.");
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

  const kueri = cari.trim().toLowerCase();
  const tersaring = kueri
    ? baris.filter((b) =>
        `${b.itemName} ${b.locationName}`.toLowerCase().includes(kueri)
      )
    : baris;
  const tampil = tersaring.slice(0, batas);

  const unitTotal = jumlahUnit(baris);
  const unitTersaring = jumlahUnit(tersaring);
  const unitTampil = jumlahUnit(tampil);
  const adaLebih = tampil.length < tersaring.length;

  return (
    <StafLayout
      judul="Antrean cuci"
      peranDiizinkan={PERAN}
      lencanaCuci={status === "siap" ? baris.length : null}
    >
      <section className="cuci" aria-labelledby="cuci-isi">
        <div className="cuci-kepala">
          <h2 id="cuci-isi">Barang menunggu dicuci</h2>
          {status === "siap" ? (
            <p className="cuci-ringkas" data-angka>
              {unitTotal} unit dari {baris.length} baris antrean
            </p>
          ) : null}
        </div>

        <div className="cuci-banner">
          <p>
            Barang belum boleh disebut ready sebelum dicuci dan dipacking.
            Tidak ada pemeriksaan di halaman ini. Menandai selesai berarti
            menyerahkan barang ke Tim Packing, dan screening dilakukan di sana.
          </p>
        </div>

        <div className="cuci-filter">
          <span className="cuci-pil" data-angka>
            Menunggu dicuci ({unitTotal})
          </span>

          <div className="cuci-cari">
            <label htmlFor="cuci-cari" className="sr-only">
              Cari alat atau toko
            </label>
            <input
              id="cuci-cari"
              type="search"
              placeholder="Cari alat atau toko"
              value={cari}
              onChange={(e) => {
                setCari(e.target.value);
                setBatas(BATAS_AWAL);
              }}
            />
          </div>
        </div>

        {status === "memuat" ? (
          <div className="cuci-tabel-bungkus" aria-busy="true" aria-label="Memuat antrean">
            <div className="cuci-skeleton" aria-hidden="true">
              {[0, 1, 2].map((n) => (
                <span key={n} />
              ))}
            </div>
          </div>
        ) : null}

        {status === "galat" ? (
          <div className="cuci-galat" role="alert">
            <p>{galat}</p>
            <button type="button" className="cuci-ulangi" onClick={ulangi}>
              Ulangi
            </button>
          </div>
        ) : null}

        {status === "siap" && baris.length === 0 ? (
          <div className="cuci-kosong">
            <h3>Belum ada alat yang menunggu dicuci</h3>
            <p>
              Antrean kosong. Unit yang dikembalikan pelanggan dan perlu dicuci
              akan muncul di sini.
            </p>
          </div>
        ) : null}

        {status === "siap" && baris.length > 0 ? (
          <>
            <div className="cuci-tabel-bungkus">
              <table className="cuci-tabel">
                <caption className="sr-only">
                  Antrean unit yang menunggu dicuci per alat dan toko
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Alat</th>
                    <th scope="col">Toko</th>
                    <th scope="col">Jumlah</th>
                    <th scope="col">Status</th>
                    <th scope="col">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {tampil.map((b) => (
                    <tr key={b.stockId}>
                      <td>{b.itemName}</td>
                      <td>{b.locationName}</td>
                      <td data-angka>{b.qty}</td>
                      <td>
                        <span className="cuci-status">
                          <span className="cuci-titik" aria-hidden="true" />
                          Dalam cuci
                        </span>
                      </td>
                      <td>
                        <button type="button" className="cuci-aksi" disabled>
                          Selesai cuci (segera hadir)
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {tersaring.length === 0 ? (
                <p className="cuci-catatan">
                  Tidak ada baris yang cocok dengan pencarian "{cari.trim()}".
                </p>
              ) : null}
            </div>

            <div className="cuci-tabel-kaki">
              <p className="cuci-catatan" data-angka>
                Menampilkan {unitTampil} dari {unitTersaring} unit
              </p>
              {adaLebih ? (
                <button
                  type="button"
                  className="cuci-muat"
                  onClick={() => setBatas((n) => n + BATAS_AWAL)}
                >
                  Muat lagi
                </button>
              ) : null}
            </div>
          </>
        ) : null}

        <div className="cuci-banner cuci-banner-bawah">
          <p>
            Temuan kerusakan saat mencuci belum punya kanal di versi ini.
            Penilaian kondisi dilakukan tim packing saat screening (halaman 13).
            Butir ini menunggu keputusan kepala gudang, jadi dicatat terbuka,
            bukan disembunyikan.
          </p>
        </div>
      </section>
    </StafLayout>
  );
}
