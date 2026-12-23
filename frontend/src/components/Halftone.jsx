const MAKS_TITIK = 24;

// Satu titik = satu unit. Titik hanya penanda visual; angka selalu ada di sebelahnya.
export default function Halftone({ status, jumlah }) {
  const n = Number(jumlah) || 0;
  if (n <= 0) return null;
  const tampil = Math.min(n, MAKS_TITIK);
  return (
    <span className="halftone" aria-hidden="true">
      {Array.from({ length: tampil }).map((_, i) => (
        <span key={i} className={`dot dot-${status}`} />
      ))}
      {n > MAKS_TITIK && <span className="dot-more">+{n - MAKS_TITIK}</span>}
    </span>
  );
}
