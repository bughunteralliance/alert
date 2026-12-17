/* Ilustrasi garis per kategori alat, sesuai DESIGN.md bagian 4.
   Pengganti sementara sampai foto asli dari klien ada. Frame tetap 4:3,
   garis stroke 2.4, ujung membulat, warna mengikuti --ilustrasi. */

// Setiap gambar digambar pada kanvas 120x90 dengan viewBox yang sama,
// supaya proporsi tetap saat kartu melebar atau menyempit.
const GAMBAR = {
  tenda: (
    <>
      <path d="M8 74 60 16l52 58z" />
      <path d="M60 16v58" />
      <path d="M60 74H36L60 38" />
      <path d="M4 74h112" />
    </>
  ),
  matras: (
    <>
      <circle cx="32" cy="51" r="11" />
      <circle cx="32" cy="51" r="4" />
      <path d="M32 40h58a11 11 0 0 1 0 22H32" />
    </>
  ),
  "sleeping-bag": (
    <path d="M26 20h68q10 0 10 25t-10 25H26q-10 0-10-25t10-25zM42 20q10 25 0 50M62 45h30" />
  ),
  carrier: (
    <>
      <rect x="38" y="14" width="44" height="62" rx="14" />
      <rect x="46" y="46" width="28" height="22" rx="5" />
      <path d="M38 30q-16 12-8 34M82 30q16 12 8 34M52 14V8h16v6" />
    </>
  ),
  nesting: (
    <>
      <ellipse cx="60" cy="32" rx="32" ry="8" />
      <path d="M28 32v28a32 8 0 0 0 64 0V32M28 46a32 8 0 0 0 64 0M92 40h14" />
    </>
  ),
  kompor: (
    <>
      <rect x="68" y="26" width="24" height="44" rx="6" />
      <path d="M68 42h24M18 70h44M28 70l8-16h14l8 16M24 48h40" />
    </>
  ),
  "jas-hujan": (
    <>
      <path d="M40 18l20 8 20-8 20 16-12 12-4-6v36H36V40l-4 6-12-12z" />
      <path d="M60 26v50" />
    </>
  ),
  // Kalau klien menambah kategori baru, kartu tetap tampil rapi.
  lain: (
    <>
      <rect x="24" y="24" width="72" height="44" rx="8" />
      <path d="M40 50h40M48 38h24" />
    </>
  ),
  // Baki/talam, dipakai air tray. Kalau memakai gambar jas hujan, dua barang
  // berbeda akan bergambar sama dan itu menyesatkan.
  "air-tray": (
    <>
      <ellipse cx="60" cy="52" rx="40" ry="14" />
      <path d="M20 52v8a40 14 0 0 0 80 0v-8" />
      <path d="M46 34l8-8 8 8M54 26v10" />
    </>
  ),
};

/**
 * Memilih gambar dari kategori dan nama.
 *
 * Kategori saja tidak cukup: "Habis Pakai" berisi jas hujan dan air tray,
 * dua benda yang bentuknya sangat berbeda. Kalau hanya memakai kategori,
 * air tray akan bergambar jas hujan dan itu salah.
 *
 * Urutan pemeriksaan: nama dulu (paling spesifik), lalu kategori.
 */
function kunciGambar(kategori, isPackage, nama) {
  if (isPackage) return "kompor";

  const n = (nama || "").toLowerCase();
  const k = (kategori || "").toLowerCase();

  // Nama lebih spesifik daripada kategori, jadi diperiksa lebih dulu.
  if (n.includes("kompor")) return "kompor";
  if (n.includes("jas hujan")) return "jas-hujan";
  if (n.includes("air tray")) return "air-tray";
  if (n.includes("cook set")) return "nesting";
  if (n.includes("tenda")) return "tenda";
  if (n.includes("matras")) return "matras";
  if (n.includes("sleeping")) return "sleeping-bag";
  if (n.includes("carrier")) return "carrier";

  // Kalau nama tidak dikenali, baru pakai kategori.
  if (k.includes("tenda")) return "tenda";
  if (k.includes("matras")) return "matras";
  if (k.includes("sleeping")) return "sleeping-bag";
  if (k.includes("carrier")) return "carrier";
  if (k.includes("nesting")) return "nesting";

  return "lain";
}

export default function ItemIllustration({ kategori, isPackage, nama }) {
  const kunci = kunciGambar(kategori, isPackage, nama);

  return (
    <svg
      className="ilustrasi"
      viewBox="0 0 120 90"
      aria-hidden="true"
      focusable="false"
    >
      {GAMBAR[kunci]}
    </svg>
  );
}