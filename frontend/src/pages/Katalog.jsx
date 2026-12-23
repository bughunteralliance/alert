/* Halaman 01 Katalog.

   Data diambil dari /api/catalog/items. Pencarian disaring di sisi browser
   karena jumlah alat sedikit, sehingga mengetik terasa langsung. Penyaringan
   kategori memanggil server supaya angkanya selalu sama dengan isi database.

   Keadaan yang ditangani: memuat, galat, kosong, dan nol dipilih. */

import { useCallback, useEffect, useMemo, useState } from "react";
import { daftarAlat, daftarKategori } from "../api/catalog";
import ChipFilter from "../components/ChipFilter";
import ItemCard from "../components/ItemCard";
import { PesanGalat, PesanKosong, Skeleton } from "../components/CatalogStates";
import SelectionBar from "../components/SelectionBar";
import {
  kosongkanPilihan,
  toggleAlat,
  usePilihan,
} from "../components/pilihanAlat";
import PublicLayout from "../layouts/PublicLayout";
import "./Katalog.css";

export default function Katalog() {
  const [status, setStatus] = useState("memuat"); // memuat | siap | galat
  const [alat, setAlat] = useState([]);
  const [kategori, setKategori] = useState([]);
  const [kategoriAktif, setKategoriAktif] = useState("Semua");
  const [kataKunci, setKataKunci] = useState("");

  // Pilihan disimpan di luar komponen, bukan useState di sini: halaman 02
  // juga menampilkan alat yang sama, dan pilihan harus bertahan saat orang
  // membuka detail lalu kembali ke daftar.
  const terpilih = usePilihan();

  // Hanya mengubah state setelah data datang, supaya pemanggilan pertama
  // dari effect tidak memicu render tambahan. Status awal sudah "memuat".
  const ambilData = useCallback(async (kategoriDiminta) => {
    try {
      // Kategori diambil terpisah: kalau gagal, daftar alat tetap bisa tampil.
      const [daftar, kat] = await Promise.all([
        daftarAlat({ category: kategoriDiminta }),
        daftarKategori().catch(() => null),
      ]);
      setAlat(daftar);
      if (kat) setKategori(kat);
      setStatus("siap");
    } catch {
      setStatus("galat");
    }
  }, []);

  useEffect(() => {
    // Memuat data dari server saat halaman dibuka memang menyinkronkan dengan
    // sistem luar. ambilData async, jadi pembaruan state terjadi setelah await.
    // eslint-disable-next-line react/set-state-in-effect
    ambilData("Semua");
  }, [ambilData]);

  function pilihKategori(nama) {
    setKategoriAktif(nama);
    setStatus("memuat");
    ambilData(nama);
  }

  function hapusFilter() {
    setKataKunci("");
    pilihKategori("Semua");
  }

  // Pencarian menyaring hasil server, bukan menggantikannya, supaya chip
  // kategori tetap berlaku saat orang mengetik.
  const tampil = useMemo(() => {
    const q = kataKunci.trim().toLowerCase();
    if (!q) return alat;
    return alat.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        (a.spec || "").toLowerCase().includes(q)
    );
  }, [alat, kataKunci]);

  const idTerpilih = useMemo(
    () => new Set(terpilih.map((a) => a.id)),
    [terpilih]
  );

  return (
    <PublicLayout>
      <section className="hero">
        <div className="wadah hero-isi">
          <h1>Sewa alat outdoor</h1>
          <p>
            Pilih alat yang kamu butuhkan, lalu ajukan pesanan tanpa membuat
            akun. Admin mengonfirmasi ketersediaan sebelum barang diserahkan.
          </p>
        </div>
      </section>

      <main className="wadah isi-utama" id="katalog">
        <div className="alat-cari">
          <label className="sr-only" htmlFor="cari-alat">
            Cari alat
          </label>
          <input
            id="cari-alat"
            type="search"
            placeholder="Cari alat, misal: tenda 4 orang"
            autoComplete="off"
            value={kataKunci}
            onChange={(e) => setKataKunci(e.target.value)}
          />
        </div>

        <ChipFilter
          kategori={kategori}
          aktif={kategoriAktif}
          onPilih={pilihKategori}
        />

        {/* Dua keterbukaan yang harus jujur: di mana angka stok bisa dilihat,
            dan bahwa harga masih contoh. Ditaruh di atas grid, bukan
            disembunyikan di footer, karena klien mengeluh pelanggan
            menganggap angka online sebagai jaminan. */}
        <p className="catatan">
          Angka stok yang tampil adalah total ready semua toko. Rincian per toko
          hanya dilihat staf ALERT. Harga bertanda kurung siku masih contoh,
          menunggu data dari klien. Konfirmasi ketersediaan dilakukan admin
          setelah pesanan dikirim.
        </p>

        {status === "memuat" ? <Skeleton jumlah={6} /> : null}

        {status === "galat" ? (
          <PesanGalat
            onUlangi={() => {
              setStatus("memuat");
              ambilData(kategoriAktif);
            }}
          />
        ) : null}

        {status === "siap" && tampil.length === 0 ? (
          <PesanKosong kataKunci={kataKunci.trim()} onHapus={hapusFilter} />
        ) : null}

        {status === "siap" && tampil.length > 0 ? (
          <div className="grid-alat" aria-live="polite" aria-label="Daftar alat">
            {tampil.map((a) => (
              <ItemCard
                key={a.id}
                alat={a}
                dipilih={idTerpilih.has(a.id)}
                onToggle={toggleAlat}
              />
            ))}
          </div>
        ) : null}
      </main>

      <SelectionBar terpilih={terpilih} onKosongkan={kosongkanPilihan} />
    </PublicLayout>
  );
}