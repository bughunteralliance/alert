// Komponen keadaan wajib: memuat, galat, kosong (DESIGN.md 5.3).

export function Skeleton({ baris = 5, kolom = 4, label = "Memuat data" }) {
  return (
    <div className="adm-skeleton" aria-busy="true" aria-label={label}>
      {Array.from({ length: baris }).map((_, i) => (
        <div className="adm-sk-row" key={i}>
          <span className="adm-sk adm-sk-sm" />
          {Array.from({ length: kolom - 1 }).map((_, j) => (
            <span className="adm-sk" key={j} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function Galat({ pesan, onUlang }) {
  return (
    <div className="adm-state" role="alert">
      <p>{pesan}</p>
      {onUlang && (
        <button type="button" className="adm-btn adm-btn-ghost" onClick={onUlang}>
          Ulangi
        </button>
      )}
    </div>
  );
}

export function Kosong({ pesan, aksi }) {
  return (
    <div className="adm-state">
      <p>{pesan}</p>
      {aksi}
    </div>
  );
}
