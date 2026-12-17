/* Chip kategori.

   Daftarnya diambil dari data yang benar-benar ada, bukan ditulis mati.
   Alasannya: kalau klien menghapus semua barang kategori Carrier, chip
   Carrier tidak boleh tetap muncul lalu menampilkan halaman kosong.

   Diberi aria-pressed karena ini tombol yang menyala/mati, bukan tab. */

export default function ChipFilter({ kategori, aktif, onPilih }) {
  return (
    <div className="chip-baris" role="group" aria-label="Saring menurut kategori">
      <button
        type="button"
        className="chip"
        aria-pressed={aktif === "Semua"}
        onClick={() => onPilih("Semua")}
      >
        Semua
      </button>

      {kategori.map((k) => (
        <button
          key={k.name}
          type="button"
          className="chip"
          aria-pressed={aktif === k.name}
          onClick={() => onPilih(k.name)}
        >
          {k.name}
        </button>
      ))}
    </div>
  );
}