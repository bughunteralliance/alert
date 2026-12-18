/* Keadaan memuat, galat, dan kosong.

   DESIGN.md dan wireframe sama-sama menuntut tiga keadaan ini ada. Halaman
   yang hanya dirancang untuk kondisi ideal belum siap dipakai.

   Satu komponen untuk tiga keadaan supaya jarak, ukuran teks, dan posisi
   tombol tidak berbeda-beda. */

export function Skeleton({ jumlah = 6 }) {
  return (
    <div className="grid-alat" aria-busy="true" aria-label="Sedang memuat daftar alat">
      {Array.from({ length: jumlah }, (_, i) => (
        <article className="kartu kartu-mati" key={i}>
          <div className="kartu-foto kartu-foto-mati" />
          <div className="kartu-isi">
            <span className="garis-mati garis-judul" />
            <span className="garis-mati" />
            <span className="garis-mati garis-pendek" />
          </div>
        </article>
      ))}
    </div>
  );
}

export function PesanGalat({ onUlangi }) {
  return (
    <div className="pesan-state" role="alert">
      <p className="pesan-state-teks">Gagal memuat katalog. Coba lagi.</p>
      <button type="button" className="tombol-teks" onClick={onUlangi}>
        Ulangi
      </button>
    </div>
  );
}

export function PesanKosong({ kataKunci, onHapus }) {
  return (
    <div className="pesan-state">
      <p className="pesan-state-teks">
        {kataKunci
          ? `Tidak ada alat yang cocok dengan "${kataKunci}".`
          : "Belum ada alat pada kategori ini."}
      </p>
      <button type="button" className="tombol-teks" onClick={onHapus}>
        Hapus filter
      </button>
    </div>
  );
}