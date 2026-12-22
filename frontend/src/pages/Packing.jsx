/* Halaman 13 Antrean packing.

   Tata letak staf dua kolom: sidebar dari StafLayout, isi di kanan.
   Data nyata dari GET /api/operasional/packing: pesanan berstatus
   Terkonfirmasi beserta alat yang dipesan. API belum mengirim toko asal,
   status per unit, atau hasil screening, jadi kolom TOKO ASAL tidak
   ditampilkan dan tab "Selesai hari ini" tidak ada (tombol mati dilarang
   DESIGN.md 12).

   Screening dan distribusi berjalan di layar sebagai tampilan penuh.
   Tombol yang menulis ke database nonaktif berlabel "segera hadir":
   stocks dan damaged_items milik modul persediaan, dan belum ada
   endpoint-nya (AGENTS.md bagian 6). */

import { useEffect, useState } from "react";
import { antreanPacking } from "../api/operasional";
import StafLayout from "../layouts/StafLayout";
import DialogPisahRusak from "./DialogPisahRusak";
import "./Packing.css";

const PERAN = ["tim_packing", "admin"];
const BATAS_AWAL = 20;

const BUTIR_SCREENING = [
  { kunci: "kering", label: "Kering sempurna, siap simpan" },
  { kunci: "lengkap", label: "Lengkap sesuai komponen" },
  { kunci: "tidakRusak", label: "Tidak ada kerusakan terlewat" },
  { kunci: "rapi", label: "Terlipat dan terkemas rapi" },
];

const jumlahUnit = (daftar) => daftar.reduce((n, b) => n + b.qty, 0);

// Satu baris tabel = satu alat di satu pesanan.
function ratakan(pesanan) {
  return pesanan.flatMap((p) =>
    (p.items || []).map((it) => ({
      key: `${p.id}-${it.itemId}`,
      kode: p.code,
      itemId: it.itemId,
      nama: it.itemName,
      unit: it.unit,
      qty: Number(it.qty),
    }))
  );
}

export default function Packing() {
  const [status, setStatus] = useState("memuat"); // memuat | siap | galat
  const [pesanan, setPesanan] = useState([]);
  const [galat, setGalat] = useState("");
  const [versi, setVersi] = useState(0);
  const [cari, setCari] = useState("");
  const [batas, setBatas] = useState(BATAS_AWAL);
  const [terpilih, setTerpilih] = useState(null);
  const [checklist, setChecklist] = useState({});
  const [dialog, setDialog] = useState(null);

  useEffect(() => {
    let batal = false;

    (async () => {
      try {
        const data = await antreanPacking();
        if (batal) return;
        setPesanan(Array.isArray(data) ? data : []);
        setGalat("");
        setStatus("siap");
      } catch (err) {
        if (batal) return;
        setGalat(err.message || "Gagal memuat antrean packing.");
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

  const baris = ratakan(pesanan);
  const kueri = cari.trim().toLowerCase();
  const tersaring = kueri
    ? baris.filter((b) => b.kode.toLowerCase().includes(kueri))
    : baris;
  const tampil = tersaring.slice(0, batas);

  // Baris pertama jadi pilihan awal tanpa efek samping, dan pilihan lama
  // diabaikan saat pencarian menyembunyikannya.
  const aktif = tersaring.find((b) => b.key === terpilih) || tersaring[0] || null;
  const cekAktif = (aktif && checklist[aktif.key]) || {};
  const aktifLengkap = BUTIR_SCREENING.every((b) => cekAktif[b.kunci]);

  const unitTotal = jumlahUnit(baris);
  const unitTersaring = jumlahUnit(tersaring);
  const unitTampil = jumlahUnit(tampil);
  const adaLebih = tampil.length < tersaring.length;

  function toggleButir(key, kunci) {
    setChecklist((lama) => {
      const isi = lama[key] || {};
      return { ...lama, [key]: { ...isi, [kunci]: !isi[kunci] } };
    });
  }

  return (
    <StafLayout
      judul="Antrean packing"
      peranDiizinkan={PERAN}
      lencanaPacking={status === "siap" ? baris.length : null}
    >
      <section className="pack" aria-labelledby="pack-isi">
        <div className="pack-kepala">
          <h2 id="pack-isi">Hasil cuci menunggu dipacking</h2>
          {status === "siap" ? (
            <p className="pack-ringkas" data-angka>
              {unitTotal} unit dari {baris.length} baris antrean packing
            </p>
          ) : null}
        </div>

        <div className="pack-banner">
          <p>
            Screening dilakukan di sini. Barang hanya boleh disebut ready
            setelah lolos pemeriksaan saat packing. Tidak ada pemeriksaan di
            tahap cuci.
          </p>
        </div>

        <div className="pack-filter">
          <span className="pack-pil" data-angka>
            Belum dipacking ({unitTotal})
          </span>

          <div className="pack-cari">
            <label htmlFor="pack-cari" className="sr-only">
              Cari kode pesanan
            </label>
            <input
              id="pack-cari"
              type="search"
              placeholder="Cari kode pesanan"
              value={cari}
              onChange={(e) => {
                setCari(e.target.value);
                setBatas(BATAS_AWAL);
              }}
            />
          </div>
        </div>

        {status === "memuat" ? (
          <div
            className="pack-tabel-bungkus"
            aria-busy="true"
            aria-label="Memuat antrean packing"
          >
            <div className="pack-skeleton" aria-hidden="true">
              {[0, 1, 2].map((n) => (
                <span key={n} />
              ))}
            </div>
          </div>
        ) : null}

        {status === "galat" ? (
          <div className="pack-galat" role="alert">
            <p>{galat}</p>
            <button type="button" className="pack-ulangi" onClick={ulangi}>
              Ulangi
            </button>
          </div>
        ) : null}

        {status === "siap" && baris.length === 0 ? (
          <div className="pack-kosong">
            <h3>Belum ada barang siap dipacking</h3>
            <p>
              Pesanan yang sudah dikonfirmasi dan menunggu dipacking akan
              muncul di sini, datang dari antrean cuci.
            </p>
          </div>
        ) : null}

        {status === "siap" && baris.length > 0 ? (
          <>
            <div className="pack-tabel-bungkus">
              <table className="pack-tabel">
                <caption className="sr-only">
                  Antrean alat yang menunggu dipacking per pesanan
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Kode</th>
                    <th scope="col">Alat</th>
                    <th scope="col">Jumlah</th>
                    <th scope="col">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {tampil.map((b) => {
                    const lengkap = BUTIR_SCREENING.every(
                      (butir) => checklist[b.key]?.[butir.kunci]
                    );
                    const dipilih = aktif?.key === b.key;

                    return (
                      <tr
                        key={b.key}
                        className={dipilih ? "pack-baris-aktif" : undefined}
                      >
                        <td className="pack-kode">{b.kode}</td>
                        <td>
                          <div className="pack-alat">
                            <button
                              type="button"
                              className="pack-pilih"
                              aria-pressed={dipilih}
                              onClick={() => setTerpilih(b.key)}
                            >
                              {b.nama}
                            </button>
                            {!lengkap ? (
                              <span className="pack-perlu">
                                <span className="pack-titik" aria-hidden="true" />
                                perlu cek ulang
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td data-angka>{b.qty}</td>
                        <td>
                          <div className="pack-aksi">
                            <button
                              type="button"
                              className="pack-selesai"
                              disabled
                            >
                              Selesai packing (segera hadir)
                            </button>
                            <button
                              type="button"
                              className="pack-rusak"
                              onClick={() => setDialog(b)}
                            >
                              Pisahkan rusak
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {tersaring.length === 0 ? (
                <p className="pack-catatan">
                  Tidak ada baris yang cocok dengan pencarian "{cari.trim()}".
                </p>
              ) : null}
            </div>

            <div className="pack-tabel-kaki">
              <p className="pack-catatan" data-angka>
                Menampilkan {unitTampil} dari {unitTersaring} unit
              </p>
              {adaLebih ? (
                <button
                  type="button"
                  className="pack-muat"
                  onClick={() => setBatas((n) => n + BATAS_AWAL)}
                >
                  Muat lagi
                </button>
              ) : null}
            </div>

            <div className="pack-panel">
              <section className="pack-kartu" aria-labelledby="pack-screening">
                <h3 id="pack-screening">Screening: pemeriksaan saat packing</h3>

                {aktif ? (
                  <>
                    <p className="pack-kartu-meta" data-angka>
                      {aktif.kode} · {aktif.nama} ×{aktif.qty}
                    </p>

                    <ul className="pack-checklist">
                      {BUTIR_SCREENING.map((butir) => {
                        const id = `screening-${aktif.key}-${butir.kunci}`;
                        return (
                          <li key={butir.kunci}>
                            <input
                              id={id}
                              type="checkbox"
                              checked={Boolean(cekAktif[butir.kunci])}
                              onChange={() =>
                                toggleButir(aktif.key, butir.kunci)
                              }
                            />
                            <label htmlFor={id}>{butir.label}</label>
                          </li>
                        );
                      })}
                    </ul>

                    <p className="pack-status" data-status={aktifLengkap ? "lengkap" : "belum"}>
                      {aktifLengkap
                        ? "Checklist lengkap. Tombol Selesai packing tetap nonaktif karena penyimpanan belum tersedia."
                        : "Checklist belum lengkap."}
                    </p>

                    <p className="pack-bantuan">
                      Checklist milik baris yang sedang dibuka. Baris bertanda
                      perlu cek ulang karena checklistnya belum lengkap,
                      sehingga tombol Selesai packing nonaktif sampai
                      diperiksa. Centang belum tersimpan ke database. Barang
                      gagal di sini dipisahkan sebagai rusak, tidak
                      dikembalikan ke cuci.
                    </p>
                  </>
                ) : (
                  <p className="pack-bantuan">
                    Pilih baris di tabel untuk memeriksa unitnya.
                  </p>
                )}
              </section>

              <section className="pack-kartu" aria-labelledby="pack-distribusi">
                <h3 id="pack-distribusi">Distribusi per toko</h3>
                <p className="pack-bantuan">
                  Setelah dipacking, tentukan berapa unit dikembalikan ke tiap
                  toko. Total tidak boleh melebihi jumlah yang lolos.
                </p>

                <div className="pack-dist">
                  <div>
                    <span className="pack-dist-label">Alat</span>
                    <p className="pack-dist-nilai">
                      {aktif ? aktif.nama : "Belum ada baris dipilih"}
                    </p>
                  </div>
                  <div>
                    <span className="pack-dist-label">Lolos</span>
                    <p className="pack-dist-nilai pack-redup">
                      [belum tersedia]
                    </p>
                  </div>
                </div>

                <div className="pack-dist">
                  <div>
                    <label
                      className="pack-dist-label"
                      htmlFor="pack-ke-toko-1"
                    >
                      Ke toko 1
                    </label>
                    <input
                      id="pack-ke-toko-1"
                      type="number"
                      min="0"
                      disabled
                      placeholder="[belum tersedia]"
                    />
                  </div>
                  <div>
                    <label
                      className="pack-dist-label"
                      htmlFor="pack-ke-toko-2"
                    >
                      Ke toko 2
                    </label>
                    <input
                      id="pack-ke-toko-2"
                      type="number"
                      min="0"
                      disabled
                      placeholder="[belum tersedia]"
                    />
                  </div>
                </div>

                <p className="pack-dist-sisa">
                  <span>Sisa belum dialokasikan</span>
                  <b className="pack-redup">[belum tersedia]</b>
                </p>

                <button type="button" className="pack-simpan" disabled>
                  Simpan &amp; Tambah ke Ready (segera hadir)
                </button>

                <p className="pack-bantuan">
                  Setelah ini unit muncul sebagai ready di halaman stok dan di
                  katalog publik.
                </p>
              </section>
            </div>
          </>
        ) : null}
      </section>

      {dialog ? (
        <DialogPisahRusak baris={dialog} onTutup={() => setDialog(null)} />
      ) : null}
    </StafLayout>
  );
}
