/* Satu kartu alat.

   Harga ditulis dalam kurung siku karena angkanya masih contoh, belum dari
   klien. Ini keputusan tampilan, bukan sekadar hiasan: angka contoh tidak
   boleh terbaca sebagai harga resmi.

   Stok di kartu hanya total ready semua toko, ditulis sebagai badge
   "Tersedia N" atau "Habis". Rincian per toko plus cuci/packing tetap hanya
   di halaman 02: angka total cukup untuk tahu perlu dibuka atau tidak, dan
   tidak terbaca sebagai janji per toko. Badge disembunyikan kalau pembacaan
   stok gagal (totalReady null), bukan ditulis "Habis". */

import { Link } from "react-router-dom";
import ItemIllustration from "./ItemIllustration";

function rupiah(nilai) {
  return new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(nilai);
}

export default function ItemCard({ alat, dipilih, onToggle }) {
  const satuan = alat.unit === "buah" ? "/buah" : "/hari";

  return (
    <article className="kartu" data-dipilih={dipilih ? "true" : "false"}>
      <div className="kartu-foto">
        {alat.imageUrl ? (
          <img
            className="kartu-gambar"
            src={alat.imageUrl}
            alt={alat.name}
            loading="lazy"
          />
        ) : (
          <ItemIllustration
            kategori={alat.category}
            isPackage={alat.isPackage}
            nama={alat.name}
          />
        )}
        {/* Teks, bukan hanya warna, supaya status terpilih tetap terbaca tanpa
            membedakan warna (DESIGN.md bagian 11). */}
        <span className="kartu-centang" aria-hidden="true">
          ✓ Dipilih
        </span>
      </div>

      <div className="kartu-isi">
        <h2 className="kartu-nama">{alat.name}</h2>

        {alat.spec ? <p className="kartu-spek">{alat.spec}</p> : null}

        <p className="kartu-harga" data-angka>
          Rp [{rupiah(alat.price)}]
          <small>{satuan}</small>
        </p>

        <div className="kartu-label">
          {/* Badge stok berisi total ready semua toko. Angka "tidak diketahui"
              (totalReady null saat pembacaan stok gagal) tidak ditampilkan sama
              sekali — lebih baik kartu tanpa badge daripada kartu berlabel
              "Habis" padahal stoknya cuma belum terbaca. */}
          {typeof alat.totalReady === "number" ? (
            alat.totalReady > 0 ? (
              <span className="lencana lencana-tersedia">
                Tersedia {alat.totalReady}
              </span>
            ) : (
              <span className="lencana lencana-habis">Habis</span>
            )
          ) : null}

          {alat.isConsumable ? (
            <span className="lencana">Habis pakai</span>
          ) : null}
          {alat.isPackage ? <span className="lencana">Paket</span> : null}
        </div>

        {/* Dua aksi dengan tujuan berbeda, jadi dua elemen terpisah: tautan
            untuk melihat, tombol untuk memilih. Satu elemen yang melakukan
            dua hal membuat orang tidak bisa menebak apa yang akan terjadi. */}
        <div className="kartu-aksi">
          <Link className="kartu-tautan" to={`/alat/${alat.slug}`}>
            Lihat detail
            <span className="sr-only"> {alat.name}</span>
          </Link>

          <button
            type="button"
            className="kartu-pilih"
            aria-pressed={dipilih ? "true" : "false"}
            onClick={() => onToggle(alat)}
          >
            {dipilih ? "Dipilih" : "Pilih"}
            <span className="sr-only"> {alat.name}</span>
          </button>
        </div>
      </div>
    </article>
  );
}