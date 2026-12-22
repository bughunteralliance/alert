/* Halaman 02 Detail alat.
   Susunan mengikuti wireframe 02-detail-item.html: remah roti, dua kolom
   (kiri foto + judul + spesifikasi + tabel ketersediaan, kanan panel
   "Masukkan ke pesanan" dan banner), dan halaman ini murni baca — tidak ada
   input jumlah, tanggal, atau toko di sini. Semua itu diisi sekali di halaman
   03 supaya penyewa tiga alat tidak mengulang isian tiga kali.

   Tiga keadaan yang ditangani: tidak ditemukan, habis di semua toko, dan stok
   belum terbaca. Ketiganya jawaban berbeda dan tidak boleh tampil sama. */

import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { satuAlat } from "../api/catalog";
import ItemIllustration from "../components/ItemIllustration";
import { toggleAlat, usePilihan } from "../components/pilihanAlat";
import PublicLayout from "../layouts/PublicLayout";
import "./DetailAlat.css";

// Data ini belum ada di wawancara, jadi ditulis apa adanya sebagai penanda,
// bukan dikarang. Sama seperti wireframe: [ISI DARI KLIEN].
const BELUM_ADA = "[isi dari klien]";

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
      // diberi jalan kembali ke katalog, bukan tombol "Coba lagi" yang akan
      // gagal lagi dengan cara yang sama.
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
  const habis = alat?.totalReady === 0;

  // "Dipakai untuk" diturunkan dari penanda yang memang ada di skema, bukan
  // ditulis tangan per alat: barang habis pakai tidak kembali ke gudang.
  const dipakaiUntuk = alat?.isConsumable
    ? "Habis pakai, tidak dikembalikan"
    : "Sewa harian, tidak dijual";

  return (
    <PublicLayout>
      <main className="wadah detail-utama">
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
            <p className="pesan-state-teks">Alat ini tidak tersedia.</p>
            <Link className="tombol-teks" to="/">
              Kembali ke katalog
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
            {/* Kategori dan nama tidak ditautkan: katalog belum membaca filter
                dari alamat, jadi tautan kategori hanya akan membuang orang ke
                daftar tanpa filter. */}
            <nav className="alat-remah" aria-label="Remah roti">
              <Link to="/">Katalog</Link>
              <span aria-hidden="true">/</span>
              <span>{alat.category}</span>
              <span aria-hidden="true">/</span>
              <span aria-current="page">{alat.name}</span>
            </nav>

            <div className="detail-kolom">
              <div className="alat-kepala">
                <div className="detail-galeri">
                  <div className="detail-foto">
                    <ItemIllustration
                      kategori={alat.category}
                      isPackage={alat.isPackage}
                      nama={alat.name}
                    />
                  </div>

                  {/* Satu foto utama + tiga slot opsional. Slot kosong tetap
                      ditampilkan sebagai kotak bergaris putus-putus: klien perlu
                      melihat bahwa fotonya memang belum diisi, bukan bahwa
                      halaman ini cuma punya satu gambar. */}
                  <div className="detail-rol">
                    {[2, 3, 4].map((n) => (
                      <div key={n} className="detail-foto-kosong">
                        <span>Foto {n}</span>
                        <small>opsional</small>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="detail-info">
                  <h1>{alat.name}</h1>

                  <p className="detail-harga" data-angka>
                    Rp {rupiah(alat.price)}
                    <small>{satuan}</small>
                  </p>
                  {/* Wireframe menandai harga dengan tanda kurung siku karena
                      angkanya masih contoh. Tanda itu dipisah jadi label supaya
                      pembaca tahu yang contoh adalah harganya, bukan satuannya. */}
                  <p className="detail-harga-contoh">harga masih contoh</p>

                  <div className="alat-label">
                    {alat.isConsumable ? (
                      <span className="tag">Habis pakai</span>
                    ) : null}
                    {alat.isPackage ? <span className="tag">Paket</span> : null}
                  </div>

                  <hr className="detail-garis" />

                  <dl className="detail-spek">
                    <dt>Kapasitas</dt>
                    <dd>{BELUM_ADA}</dd>
                    <dt>Berat</dt>
                    <dd>{BELUM_ADA}</dd>
                    <dt>Termasuk</dt>
                    <dd>{BELUM_ADA}</dd>
                    <dt>Dipakai untuk</dt>
                    <dd>{dipakaiUntuk}</dd>
                  </dl>

                  <p className="detail-petunjuk">
                    Galeri foto belum ada dari klien. Foto utama masih ilustrasi
                    penanda jenis alat, bukan foto barang sebenarnya; tiga slot
                    di bawahnya disiapkan untuk foto tambahan dan boleh kosong.
                  </p>
                </div>
              </div>

              <aside className="detail-sisi">
                <section className="detail-panel" aria-labelledby="judul-pilih">
                  <h2 id="judul-pilih" className="detail-panel-judul">
                    Masukkan ke pesanan
                  </h2>

                  <div className="detail-panel-isi">
                    {/* Satu kotak centang, bukan tombol: keadaan "dipilih" harus
                        terbaca tanpa warna, dan pembaca layar mengumumkannya
                        sebagai pilihan, bukan aksi. */}
                    <label className="detail-centang">
                      <input
                        type="checkbox"
                        checked={dipilih}
                        onChange={() => toggleAlat(alat)}
                      />
                      <span>{habis ? "Habis di semua toko" : "Alat ini dipilih"}</span>
                    </label>

                    {dipilih ? (
                      <button
                        type="button"
                        className="detail-batalkan"
                        onClick={() => toggleAlat(alat)}
                      >
                        Batalkan
                      </button>
                    ) : null}

                    <p className="detail-petunjuk">
                      Jumlah, tanggal, dan toko pengambilan diisi sekali di
                      halaman form pesanan bersama alat lain.
                    </p>

                    <button
                      type="button"
                      className="detail-lanjut"
                      disabled
                      aria-disabled="true"
                      title="Form pesanan belum tersedia"
                    >
                      Lanjut ke Form Pesanan
                      <small>segera hadir</small>
                    </button>

                    <Link className="detail-kembali" to="/">
                      Kembali ke katalog
                    </Link>
                  </div>
                </section>

                <p className="detail-banner">
                  Halaman ini hanya menampilkan informasi alat.{" "}
                  <b>Pengajuan pesanan dilakukan dari katalog</b> agar beberapa
                  alat bisa dipesan dalam satu form.
                </p>
              </aside>

              <section
                className="detail-panel detail-stok"
                aria-labelledby="judul-stok"
              >
                <h2 id="judul-stok" className="detail-panel-judul">
                  Ketersediaan per toko
                </h2>

                <div className="detail-panel-isi">
                  {/* Tiga jawaban berbeda, dan ketiganya harus terbaca
                      berbeda: belum terbaca (galat), nol (habis), ada angka. */}
                  {alat.stocks === null ? (
                    <p className="detail-petunjuk">
                      Stok belum bisa dibaca saat ini. Hubungi admin untuk
                      memastikan ketersediaan.
                    </p>
                  ) : (
                    <>
                      <table className="tabel-stok">
                        <caption className="sr-only">
                          Jumlah unit per status di tiap toko
                        </caption>
                        <thead>
                          <tr>
                            <th scope="col">Toko</th>
                            <th scope="col" className="num">
                              Ready
                            </th>
                            <th scope="col" className="num">
                              Sedang cuci
                            </th>
                            <th scope="col" className="num">
                              Sedang packing
                            </th>
                            <th scope="col">Estimasi ready berikutnya</th>
                          </tr>
                        </thead>
                        <tbody>
                          {alat.stocks.map((s) => (
                            <tr key={s.locationId}>
                              <th scope="row">{s.locationName}</th>
                              <td
                                className="num num-utama"
                                data-angka
                                data-label="Ready"
                              >
                                {s.qtyReady}
                              </td>
                              <td
                                className="num"
                                data-angka
                                data-label="Sedang cuci"
                              >
                                {s.qtyCuci}
                              </td>
                              <td
                                className="num"
                                data-angka
                                data-label="Sedang packing"
                              >
                                {s.qtyPacking}
                              </td>
                              {/* Kolom ini isinya kalimat, bukan angka: kalau
                                  ikut kelas num teksnya rata kanan sementara
                                  judul kolomnya rata kiri. */}
                              <td data-label="Estimasi ready">belum dihitung</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>

                      <p className="detail-petunjuk">
                        Angka <b>cuci</b> dan <b>packing</b> ditampilkan supaya
                        kelihatan kenapa ready belum bertambah, bukan hanya angka
                        ready yang kecil. Kolom estimasi masih{" "}
                        <b>belum dihitung</b> karena tanggal kembali belum
                        dicatat per unit.
                      </p>

                      {/* Klien mengeluh pelanggan membaca angka online sebagai
                          jaminan. Karena itu peringatannya menempel pada tabel,
                          bukan disembunyikan di kaki halaman. */}
                      <p className="detail-catatan">
                        Angka ini berubah setiap hari dan bukan jaminan. Admin
                        mengonfirmasi ketersediaan setelah pesanan dikirim.
                      </p>
                    </>
                  )}
                </div>
              </section>
            </div>
          </>
        ) : null}
      </main>
    </PublicLayout>
  );
}
