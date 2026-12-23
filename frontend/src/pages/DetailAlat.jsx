/* Halaman 02 Detail alat.
   Susunan mengikuti wireframe 02-detail-item.html: remah roti, dua kolom
   (kiri galeri foto + judul + deskripsi, kanan panel "Masukkan ke pesanan" dan
   banner), dan halaman ini murni baca — tidak ada input jumlah, tanggal, atau
   toko di sini. Semua itu diisi sekali di halaman 03 supaya penyewa tiga alat
   tidak mengulang isian tiga kali.

   Ketersediaan di sini cuma satu angka total ready semua toko, sama seperti
   badge di kartu katalog. Rincian per toko (ready/cuci/packing) milik staf dan
   sengaja tidak ditampilkan di halaman publik.

   Tiga keadaan yang ditangani: tidak ditemukan, habis di semua toko, dan stok
   belum terbaca. Ketiganya jawaban berbeda dan tidak boleh tampil sama. */

import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { satuAlat } from "../api/catalog";
import ItemIllustration from "../components/ItemIllustration";
import { toggleAlat, usePilihan } from "../components/pilihanAlat";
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

  // Deskripsi diambil dari kolom items.description (field `spec` di API).
  // Kalau masih kosong, jangan dikarang: tulis terus terang bahwa
  // keterangannya belum ada.
  const deskripsi =
    alat?.spec && alat.spec.trim() ? alat.spec : "Keterangan alat belum diisi.";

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
                    {/* Foto utama dari items.image_url. Selama staf belum
                        mengunggah foto, ilustrasi penanda jenis alat yang
                        tampil — bukan kotak kosong. */}
                    {alat.imageUrl ? (
                      <img
                        className="detail-foto-gambar"
                        src={alat.imageUrl}
                        alt={alat.name}
                      />
                    ) : (
                      <ItemIllustration
                        kategori={alat.category}
                        isPackage={alat.isPackage}
                        nama={alat.name}
                      />
                    )}
                  </div>

                  {/* Foto tambahan dari item_images (urut sort_order yang diatur
                      staf). Slot yang belum terisi tetap ditampilkan sebagai
                      kotak bergaris putus-putus: klien perlu melihat fotonya
                      memang belum dikirim, bukan mengira halamannya rusak.
                      Minimal tiga slot tetap ada walau gambarnya belum ada. */}
                  <div className="detail-rol">
                    {[
                      ...(alat.images ?? []),
                      ...Array(Math.max(0, 3 - (alat.images?.length ?? 0))).fill(
                        null
                      ),
                    ].map((src, i) =>
                      src ? (
                        <div key={src} className="detail-foto">
                          <img
                            className="detail-foto-gambar"
                            src={src}
                            alt={`${alat.name} foto ${i + 2}`}
                            loading="lazy"
                          />
                        </div>
                      ) : (
                        <div key={`kosong-${i}`} className="detail-foto-kosong">
                          <span>Foto {i + 2}</span>
                          <small>opsional</small>
                        </div>
                      )
                    )}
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
                    {/* Ketersediaan cukup satu angka total seperti kartu
                        katalog. Rincian per toko (ready/cuci/packing) milik
                        staf, bukan halaman publik. */}
                    {typeof alat.totalReady === "number" ? (
                      alat.totalReady > 0 ? (
                        <span className="lencana lencana-tersedia">
                          Tersedia {alat.totalReady}
                        </span>
                      ) : (
                        <span className="lencana lencana-habis">Habis</span>
                      )
                    ) : (
                      <span className="lencana">Stok belum terbaca</span>
                    )}

                    {alat.isConsumable ? (
                      <span className="lencana">Habis pakai</span>
                    ) : null}
                    {alat.isPackage ? <span className="lencana">Paket</span> : null}
                  </div>

                  <hr className="detail-garis" />

                  {/* Deskripsi menggantikan daftar spesifikasi. Kolom kapasitas,
                      berat, dan "termasuk" tidak pernah ada datanya — isinya
                      penanda [isi dari klien] di semua alat — jadi lebih jujur
                      menampilkan satu blok deskripsi yang bisa diisi bebas. */}
                  <section className="detail-deskripsi" aria-labelledby="judul-deskripsi">
                    <h2 id="judul-deskripsi">Deskripsi</h2>
                    <p>{deskripsi}</p>
                  </section>

                  <p className="detail-catatan">
                    Angka stok berubah setiap hari dan bukan jaminan. Admin
                    mengonfirmasi ketersediaan setelah pesanan dikirim.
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

            </div>
          </>
        ) : null}
      </main>
    </PublicLayout>
  );
}
