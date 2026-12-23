/* Bar pilihan yang menempel di dasar layar.

   Tersembunyi sampai ada alat dipilih. Tombol "Lanjut ajukan pesanan"
   sengaja nonaktif dan berlabel "segera hadir", karena halaman 03 Form
   Pesanan belum dibuat. Tombol yang tidak melakukan apa-apa tidak boleh
   tampil seolah berfungsi.

   Tinggi bar diukur dan dilaporkan ke halaman, karena tingginya berubah
   menurut lebar layar: teks yang muat satu baris di desktop jadi tiga baris
   di ponsel sempit. Tanpa ukur, teks di dasar halaman akan tertutup bar.
   Menebak dengan padding tetap selalu salah di salah satu ukuran. */

import { useEffect, useRef } from "react";

export default function SelectionBar({ terpilih, onKosongkan }) {
  const jumlah = terpilih.length;
  const tampil = jumlah > 0;
  const ref = useRef(null);

  useEffect(() => {
    const bar = ref.current;
    if (!bar) return;

    const akar = document.documentElement;

    // Saat bar tersembunyi, ruang yang dibutuhkan nol. Tanpa ini, halaman
    // menyisakan ruang kosong di dasar padahal tidak ada bar.
    if (!tampil) {
      akar.style.setProperty("--tinggi-bar", "0px");
      return;
    }

    const ukur = () => {
      akar.style.setProperty("--tinggi-bar", `${bar.offsetHeight}px`);
    };

    ukur();

    // Tinggi berubah saat layar diputar, jendela diubah ukurannya, atau
    // daftar nama alat menjadi lebih panjang sehingga teks membungkus.
    const pengamat = new ResizeObserver(ukur);
    pengamat.observe(bar);

    return () => {
      pengamat.disconnect();
      akar.style.setProperty("--tinggi-bar", "0px");
    };
  }, [tampil, jumlah]);

  return (
    <div
      ref={ref}
      className="bar-pilihan"
      data-tampil={tampil ? "true" : "false"}
      aria-hidden={tampil ? undefined : "true"}
    >
      <div className="wadah bar-isi">
        <div className="bar-ringkas">
          <b>{tampil ? `${jumlah} alat dipilih` : "Belum ada alat dipilih"}</b>
          <span>
            {tampil
              ? terpilih.map((a) => a.name).join(" · ")
              : "Pilih alat dari daftar di atas."}
          </span>
        </div>

        {tampil ? (
          <button type="button" className="bar-kosongkan" onClick={onKosongkan}>
            Kosongkan
          </button>
        ) : null}

        <button
          type="button"
          className="bar-lanjut"
          disabled
          aria-disabled="true"
          title="Form pesanan belum tersedia"
        >
          Lanjut ajukan pesanan
          <small>segera hadir</small>
        </button>
      </div>
    </div>
  );
}