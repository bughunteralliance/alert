/* Halaman 02 Detail alat.

   Tujuan halaman ini bukan mengulang kartu katalog, melainkan menjawab satu
   pertanyaan yang tidak muat di kartu: alat ini siap berapa di toko mana.
   Karena itu tabel stok per toko jadi isi utama, bukan pelengkap di bawah.

   Keadaan yang ditangani, sesuai DESIGN.md bagian 7: tidak ditemukan, dan
   habis di kedua toko. Ditambah memuat dan galat, karena keduanya pasti
   terjadi dan halaman yang hanya dirancang untuk kondisi ideal belum siap
   dipakai. */

import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { satuAlat } from "../api/catalog";
import ItemIllustration from "../components/ItemIllustration";
import SelectionBar from "../components/SelectionBar";
import {
  kosongkanPilihan,
  toggleAlat,
  usePilihan,
} from "../components/pilihanAlat";
import PublicLayout from "../layouts/PublicLayout";
import "./DetailAlat.css";

function rupiah(nilai) {
  return new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(nilai);
}

export default function DetailAlat() {
  const { slug } = useParams();
  const [status, setStatus] = useState("memuat"); // memuat | siap | galat | tidak-ada
  const [alat, setAlat] = useState(null);
  const terpilih = usePilihan();

  const ambilData = useCallback(async () => {
    try {
      const data = await satuAlat(slug);
      setAlat(data);
      setStatus("siap");
    } catch (err) {
      // 404 bukan kegagalan sistem: slug-nya memang tidak ada. Orang perlu
      // diberi jalan kembali ke katalog, bukan tombol "Coba lagi" yang
      // akan gagal lagi dengan cara yang sama.
      setStatus(err.status === 404 ? "tidak-ada" : "galat");
    }
  }, [slug]);

  useEffect(() => {
    // Memuat satu alat dari server saat halaman dibuka. Status awal sudah
    // "memuat", jadi tidak perlu di-set ulang di sini.
    // eslint-disable-next-line react/set-state-in-effect
    ambilData();
  }, [ambilData]);

  const dipilih = alat ? terpilih.some((a) => a.id === alat.id) : false;
  const satuan = alat?.unit === "buah" ? "/buah" : "/hari";

  return (
    <PublicLayout>
      <main className="wadah detail-utama">
        <Link className="detail-kembali" to="/">
          Kembali ke katalog
        </Link>

        {status === "memuat" ? (
          <div className="detail-memuat" aria-busy="true">
            <div className="detail-foto detail-foto-mati" />
            <div>
              <span className="garis-mati garis-judul" />
              <span className="garis-mati" />
              <span className="garis-mati garis-pendek" />
            </div>
          </div>
        ) : null}

        {status === "tidak-ada" ? (
          <div className="pesan-state" role="alert">
            <p className="pesan-state-teks">
              Alat tidak ditemukan. Mungkin sudah tidak tersedia lagi.
            </p>
            <Link className="tombol-teks" to="/">
              Lihat katalog
            </Link>
          </div>
        ) : null}

        {status === "galat" ? (
          <div className="pesan-state" role="alert">
            <p className="pesan-state-teks">Gagal memuat alat. Coba lagi.</p>
            <button
              type="button"
              className="tombol-teks"
              onClick={() => {
                setStatus("memuat");
                ambilData();
              }}
            >
              Ulangi
            </button>
          </div>
        ) : null}

        {status === "siap" && alat ? (
          <>
            <div className="detail-kepala">
              <div className="detail-foto">
                <ItemIllustration
                  kategori={alat.category}
                  isPackage={alat.isPackage}
                  nama={alat.name}
                />
              </div>

              <div className="detail-info">
                <p className="detail-kategori">{alat.category}</p>
                <h1>{alat.name}</h1>

                {alat.spec ? <p className="detail-spek">{alat.spec}</p> : null}

                <p className="detail-harga" data-angka>
                  Rp [{rupiah(alat.price)}]
                  <small>{satuan}</small>
                </p>

                <div className="detail-label">
                  {alat.isConsumable ? (
                    <span className="tag">Habis pakai</span>
                  ) : null}
                  {alat.isPackage ? <span className="tag">Paket</span> : null}
                </div>

                <button
                  type="button"
                  className="detail-pilih"
                  aria-pressed={dipilih ? "true" : "false"}
                  onClick={() => toggleAlat(alat)}
                >
                  {dipilih ? "Sudah dipilih" : "Pilih alat ini"}
                </button>
              </div>
            </div>

            <section className="detail-stok" aria-labelledby="judul-stok">
              <h2 id="judul-stok">Stok siap di tiap toko</h2>

              {/* Tiga jawaban berbeda, dan ketiganya harus terbaca berbeda:
                  belum terbaca (galat), nol (habis), dan ada angkanya. */}
              {alat.stocks === null ? (
                <p className="catatan">
                  Stok belum bisa dibaca saat ini. Hubungi admin untuk
                  memastikan ketersediaan.
                </p>
              ) : (
                <>
                  {alat.totalReady === 0 ? (
                    <p className="catatan">
                      Habis di semua toko. Pesanan tetap bisa dikirim, tapi
                      kemungkinan besar ditolak admin.
                    </p>
                  ) : null}

                  <table className="tabel-stok">
                    <caption className="sr-only">
                      Jumlah unit siap diambil per toko
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Toko</th>
                        <th scope="col">Siap diambil</th>
                      </tr>
                    </thead>
                    <tbody>
                      {alat.stocks.map((s) => (
                        <tr key={s.locationId} data-habis={s.qtyReady === 0}>
                          <th scope="row">{s.locationName}</th>
                          <td data-angka>
                            {s.qtyReady === 0 ? "0 (habis)" : `${s.qtyReady} unit`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <p className="detail-total">
                    Total siap diambil: <b data-angka>{alat.totalReady} unit</b>
                  </p>
                </>
              )}

              {/* Angka stok bergerak setiap hari. Klien sudah mengeluh bahwa
                  pelanggan membaca angka online sebagai jaminan, jadi
                  peringatannya ditaruh langsung di bawah tabel, bukan di
                  kaki halaman. */}
              <p className="catatan">
                Angka ini berubah setiap hari dan bukan jaminan. Admin
                mengonfirmasi ketersediaan setelah pesanan dikirim.
              </p>
            </section>
          </>
        ) : null}
      </main>

      <SelectionBar terpilih={terpilih} onKosongkan={kosongkanPilihan} />
    </PublicLayout>
  );
}
