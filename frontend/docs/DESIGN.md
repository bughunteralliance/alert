# DESIGN.md · ALERT (Sistem Sewa Alat Outdoor)

Berlaku untuk **seluruh sistem**: 5 halaman publik, login staf, dan halaman kerja admin, tim cuci, tim packing, kepala gudang, dan pemilik (16 halaman + dialog 13b di wireframe).

Status tiap bagian:
- **Dibangun dan diuji:** halaman 01 (katalog). Semua token, komponen katalog, dan perilaku di dokumen ini berasal dari sana.
- **Turunan, belum dibangun:** halaman 02 sampai 16. Aturannya diambil dari wireframe dan token katalog. Ditandai *(usulan)* bila itu keputusan desain baru, bukan hasil wawancara.

Sumber gaya: warna dari logo, ilustrasi garis dan pola kontur (identitas ALERT), dan penafsiran dari deskripsi publik template Kerf di Foldline (halftone, satu oranye, run view gelap). Isi asli DESIGN.md Kerf adalah paket premium dan tidak dibaca. Nilai oranye dan ukuran titik adalah pilihan kita.

---

## 1. Prinsip

1. **Hijau hutan gelap dengan satu pengecualian.** Oranye hanya untuk hal yang butuh tindakan.
2. **Titik = unit fisik.** Halftone dipakai untuk menunjukkan jumlah unit, bukan menghias.
3. **Kontur = tempat.** Garis kontur peta gunung jadi latar publik.
4. **Antrean adalah run view.** Halaman staf berbentuk baris berurutan dengan satu aksi per baris.
5. **Setiap elemen punya tujuan.** Kalau tidak menunjukkan status, lokasi, atau aksi, dihapus.
6. **Jujur soal data.** Yang belum ada ditulis `[placeholder]` di elemennya, bukan dikarang.

---

## 2. Warna

| Token | Terang | Gelap | Dipakai untuk |
|---|---|---|---|
| `--brand` | `#2a3a30` | `#2a3a30` | Header, hero, footer, bar pilihan, panel run view |
| `--bg` | `#f2f5f0` | `#1a251e` | Latar halaman |
| `--surface` | `#ffffff` | `#263429` | Kartu, input, dialog |
| `--ink` | `#1c2921` | `#eef3ee` | Teks utama |
| `--muted` | `#56675c` | `#a6b8ab` | Teks sekunder |
| `--line` | `#d3dcd3` | `#3b4f42` | Garis batas |
| `--sage` | `#9fb8a5` | `#9fb8a5` | Fokus, kartu terpilih |
| `--sel` | `#e3ece4` | `#2f4436` | Chip, tag, skeleton, hover |
| `--btn` / `--bt` | `#2a3a30` / `#fff` | `#d6e5d9` / `#1c2921` | Tombol utama dan chip aktif |
| `--ok` | `#4f9d69` | `#4f9d69` | Stok cukup, selesai |
| `--alert` | `#f26a21` | `#f26a21` | **Satu-satunya oranye.** Menipis, terlambat, rusak, perlu tindakan |
| `--off` | `#8a968e` | `#8a968e` | Habis, nonaktif |
| `--warn` / `--wi` | `#f6efd9` / `#5c4a14` | `#3a3519` / `#eadfae` | Catatan peringatan stok |

Aturan oranye: maksimal satu kelompok per layar, selalu disertai teks, tidak pernah jadi warna teks. Oranye di atas putih berkontras 3,06:1, jadi hanya dipakai untuk titik dan penanda, bukan tulisan.

Kontras terukur di katalog: teks sekunder 5,47 sampai 7,58:1, teks di atas `--brand` 7,76 sampai 8,57:1, catatan peringatan 7,47 (terang) dan 9,2 (gelap). Tombol nonaktif di bar hanya 3,35:1 *(temuan terbuka)*.

Warna `--warn` adalah warna keenam di palet *(temuan terbuka: bisa diganti netral)*.

---

## 3. Tipografi

- **Judul:** Barlow Condensed 600–700. Nama merek `ALERT` huruf kapital dengan letter-spacing `.14em`.
- **Isi:** Source Sans 3 400/500/600, 16px, line-height 1.5.
- Skala: hero `clamp(44px, 8vw, 84px)`, judul seksi 28px, judul kartu 25px, judul dialog 26px.
- Angka stok, harga, dan kode pesanan memakai `font-variant-numeric: tabular-nums`.
- Fallback wajib: `"Arial Narrow", Arial, sans-serif` untuk judul, `system-ui` untuk isi. Font Google dimuat lewat stylesheet, dan halaman harus tetap terbaca bila gagal termuat.

---

## 4. Motif

**Kontur (publik).** Dipakai di hero dan latar foto alat.
```css
background-image: repeating-radial-gradient(
  ellipse at var(--ox) var(--oy),
  transparent 0 11px, rgba(255,255,255,.09) 11px 12px);
```
Titik asal berbeda per kartu.

**Halftone (data).** Satu titik 7px = satu unit ready di kartu katalog (maksimal 24 titik). Warna titik mengikuti status stok: `--ok`, `--alert`, atau `--off`. Titik bersifat `aria-hidden`; angka dan teks status selalu ada di sebelahnya.
Di halaman stok (11) dan detail alat (02) titik diperluas ke enam status dengan urutan tetap: ready, cuci, packing, tersewa, dialokasikan, rusak *(usulan)*.

**Ilustrasi garis.** Satu ikon per alat, stroke 2,4, ujung membulat, warna `#d6e5d9` di atas `--brand`. Pengganti sementara sampai ada foto asli; frame tetap 4:3.

---

## 5. Kerangka halaman

### 5.1 Kerangka publik (halaman 01 sampai 05)
- **Header menempel di atas** saat scroll (`position: sticky`): logo, ALERT, menu Katalog, Cek pesanan, Login staf. Menu untuk halaman yang belum ada ditampilkan sebagai teks berlabel "segera hadir", bukan tautan.
- **Hero hanya di katalog:** judul besar, satu kalimat. Tidak ada deret langkah bernomor.
- **Footer:** nama sistem, toko, dan keterangan prototipe. Isi diperluas (alamat, jam buka, WhatsApp) setelah datanya ada.
- **Bar pilihan** hanya di katalog dan muncul setelah ada alat dipilih.
- Lebar maksimum 1120px, padding sisi 20px.

### 5.2 Kerangka staf (halaman 07 sampai 16) *(usulan)*
- Sidebar kiri dengan tiga kelompok sesuai wireframe: **Operasional** (Pesanan masuk, Transaksi keluar, Pengembalian), **Data** (Stok per toko, Barang rusak, Data master), **Lain** (Keluar).
- Menu hanya menampilkan item sesuai peran. Penolakan tetap di server; menyembunyikan menu bukan pengamanan.
- Bagian atas: nama halaman, nama peran, nama staf.
- Tidak ada kartu statistik di atas tabel (wireframe 07).
- Halaman tim cuci dan packing tanpa sidebar admin, satu kolom, dioptimalkan untuk ponsel (wireframe 12).

### 5.3 Pengalihan setelah login
| Peran | Tujuan |
|---|---|
| admin | `/admin/pesanan` |
| tim_cuci | `/cuci` |
| tim_packing | `/packing` |
| pemilik | `/laporan` |
| kepala_gudang | `/admin/stok` |

---

## 6. Komponen (sudah dibangun di katalog)

**Kartu alat.** Foto 4:3, nama, spesifikasi satu baris, harga + satuan, indikator stok, tombol Pilih. Terpilih: border dan ring `--sage`, centang di pojok foto, tombol terisi.

**Indikator stok**
| Kondisi | Teks | Warna titik |
|---|---|---|
| 4 unit atau lebih | “Tersedia N” | `--ok` |
| 1–3 unit *(ambang usulan, belum dari klien)* | “Tersedia N · menipis” | `--alert` |
| 0 di kedua toko | “Habis di kedua toko”, tombol nonaktif | `--off` |
| Habis pakai | Tag “Habis pakai”, tanpa angka | netral |

**Tag.** Hanya untuk status nyata dari wireframe: “Paket” (kompor + gas tidak disewakan terpisah) dan “Habis pakai” (tidak kembali ke gudang).

**Chip filter.** Bentuk pil, terpilih terisi `--btn`.

**Bar pilihan.** Menempel di dasar layar, tersembunyi sampai ada pilihan, meluncur masuk 200ms. Berisi jumlah alat, daftar nama, Kosongkan, dan Lanjut ajukan pesanan. Dimatikan animasinya bila `prefers-reduced-motion`.

**Dialog.** `<dialog>` native: judul, isi, satu tombol Tutup, tertutup dengan Escape, latar belakang gelap 55%.

**Catatan peringatan.** Latar `--warn`, di atas grid, bukan di footer.

**Skeleton.** 8 kartu dengan foto dan tiga baris abu (`--sel`), `aria-busy="true"` pada grid.

**State galat.** Teks “Gagal memuat stok. Coba lagi.” dengan tombol Ulangi, filter tidak terhapus.

**Baris antrean (run view)** *(usulan, untuk 12, 13, 10)*: latar `--brand`, baris dipisah garis `--line`, kode di kiri, status sebagai titik + teks, satu tombol aksi di kanan. Hanya baris yang melewati batas (terlambat, perlu cek ulang) yang memakai titik `--alert`.

**Formulir** *(usulan, untuk 03, 08, 09, 10, 15)*: label di atas input, galat di bawah input yang bermasalah dengan teks spesifik, nilai yang sudah diisi tidak hilang saat gagal simpan, angka hasil hitungan (denda, total hari) tampil baca-saja.

**Dialog pisah rusak (13b)** *(usulan)*: stepper jumlah, satu blok per unit (uraian + ringan/berat), tombol “Catat N unit rusak” nonaktif sampai semua uraian terisi.

---

## 7. Peta halaman

| No | Halaman | Rute | Kerangka | Komponen utama | State wajib (ringkas dari wireframe) |
|---|---|---|---|---|---|
| 01 | Katalog | `/` | Publik | Kartu, chip, pencarian, bar pilihan | Kosong, memuat, galat, nol dipilih |
| 02 | Detail alat | `/alat/:slug` | Publik | Tabel stok per toko, penanda pilih | Tidak ditemukan, habis di kedua toko |
| 03 | Form pesanan | `/pesan` | Publik | Formulir, tabel alat, ringkasan | Validasi, tanpa alat dari katalog |
| 04 | Pesanan terkirim | `/pesan/terkirim` | Publik | Kode pesanan besar, ringkasan | Muncul sekali |
| 05 | Cek status | `/cek` | Publik | Input kode, garis waktu 5 langkah | Belum isi, memuat, kode salah, terlalu banyak percobaan |
| 06 | Login staf | `/login` | Mandiri | Dua input, pesan galat umum | Salah password, terkunci 5 menit, sesi habis |
| 07 | Daftar pesanan | `/admin/pesanan` | Staf | Tabel + tab status | Kosong, memuat (5 baris skeleton), galat, penyegaran 30 detik |
| 08 | Detail dan konfirmasi | `/admin/pesanan/:kode` | Staf | Tabel ketersediaan per toko, keputusan, DP | Sudah dikonfirmasi, stok tidak cukup, DP belum masuk |
| 09 | Serah terima | `/admin/keluar` | Staf | Checklist kelengkapan, pembayaran | Kode tidak ditemukan, sudah diserahkan |
| 10 | Pengembalian dan denda | `/admin/kembali` | Staf | Perbandingan kelengkapan, denda otomatis | Tepat waktu (denda Rp 0 tetap tampil), barang hilang |
| 11 | Stok per toko | `/admin/stok` | Staf | Tabel 6 status + halftone, pemindahan | Baris 0 tetap tampil, stok minus = peringatan |
| 12 | Antrean cuci | `/cuci` | Tim | Run view, satu tombol per baris | Kosong, gagal simpan, layar kecil jadi kartu |
| 13 | Antrean packing | `/packing` | Tim | Run view, screening, distribusi | Checklist belum lengkap, distribusi tidak balance |
| 13b | Dialog pisah rusak | overlay `/packing` | Dialog | Stepper, blok per unit | Jumlah 0, uraian kosong, gagal simpan |
| 14 | Laporan | `/laporan` | Staf | Empat angka, tabel rekap, perlu perhatian | Belum ada transaksi = 0, filter terbalik, gagal memuat |
| 15 | Data master | `/admin/master` | Staf | Tabel + formulir, nonaktifkan | Nama duplikat, tarif kosong, alat sudah dipesan |
| 16 | Barang rusak | `/admin/rusak` | Staf | Tabel + keputusan penanganan | Tidak ada rusak, simpan tanpa tindakan |

---

## 8. Gerak

- Kartu: transisi `box-shadow` dan `border-color` 150ms.
- Bar pilihan: geser dan visibilitas 200ms.
- Titik halftone boleh bergeser satu langkah saat status berubah *(usulan)*, 200ms.
- Tidak ada animasi berulang. Semua dimatikan pada `prefers-reduced-motion: reduce`.

---

## 9. Nada tulisan

- Bahasa Indonesia, sapaan **kamu**, kalimat pendek.
- Galat menyebut apa yang terjadi dan apa yang dilakukan.
- Tidak ada em dash, tanda seru, atau kata buzzword.
- CTA spesifik: “Lanjut ajukan pesanan”, “Selesaikan pengembalian”, “Catat 2 unit rusak”. Bukan “Mulai”, “Pelajari lebih lanjut”.
- Fitur yang belum dibangun diberi label “segera hadir”.

---

## 10. Kebijakan data dan placeholder

- Harga: `Rp [harga]`. Satu-satunya angka nyata saat ini adalah Kompor + Gas Rp 12.000 (dari wireframe).
- Spesifikasi yang belum ada dari klien: `[spesifikasi dari klien]`.
- Alamat dan jam buka toko: `[alamat toko ...]`, `[jam buka]`.
- Angka stok di prototipe adalah contoh dan dinyatakan di catatan atas grid.
- Pelacakan pesanan memakai kode acak `ALT-` + 6 karakter, bukan nomor urut.

---

## 11. Aksesibilitas

- Fokus terlihat: outline 3px `--sage`, offset 2px.
- Target sentuh minimal 44px.
- Status tidak hanya warna: selalu ada teks.
- Mode terang dan gelap otomatis mengikuti perangkat, bisa dipaksa dengan `data-theme`.
- Tombol memakai `<button>`, grid daftar `aria-live="polite"`, dialog memakai `<dialog>` native.
- Urutan heading: h1 satu per halaman, seksi di bawahnya h2.
- Safe area iOS: `env(safe-area-inset-*)` pada `:root`, header sticky, dan bar.

---

## 12. Pola yang dilarang (hasil audit antislop v4.1.1)

- Deret “cara kerja” tiga langkah dengan lingkaran bernomor (R-05).
- Menu atau tombol tanpa tujuan, termasuk tombol yang hanya memunculkan toast (R-24, R-26).
- Halaman data tanpa state kosong, memuat, dan galat (R-27).
- Harga, statistik, atau spesifikasi rekaan yang tampil seperti data asli (R-38).
- Gradien, glassmorphism, glow, bayangan besar, em dash.
- Badge kapsul tanpa fungsi (R-09).

---

## 13. Keputusan dan alasannya

| Keputusan | Alasan |
|---|---|
| Header menempel | Menu tetap terjangkau di daftar alat yang panjang |
| Bar pilihan tersembunyi sampai ada pilihan | Menghemat layar, terutama di ponsel |
| Titik = unit ready | Stok terbaca sekilas tanpa membandingkan angka |
| Satu oranye | Satu hal yang butuh perhatian terlihat di antara yang lain |
| Ilustrasi garis sementara | Foto asli belum ada, kotak kosong terlihat tidak selesai |
| “Segera hadir” pada menu | Tidak ada tautan ke halaman yang belum ada |
| Tidak ada hero langkah bernomor | Pola templat; satu kalimat sudah menjelaskan alur |

---

## 14. Belum diputuskan

1. **Logo.** Gambar yang ada bertuliskan ALBACK, nama sistem ALERT. Perlu logo ALERT.
2. **Foto alat asli** untuk menggantikan ilustrasi.
3. **Data toko:** alamat, jam buka, kontak WhatsApp.
4. **Harga dan spesifikasi** dari klien.
5. **Ambang “menipis”** (sekarang 3 unit, usulan).
6. **Warna `--warn`:** pertahankan atau ganti dengan netral.
7. **Halftone enam status** di halaman stok: dipakai penuh atau hanya di detail alat.
8. **Kerangka staf** (sidebar, run view) masih usulan sampai halaman pertamanya dibangun.
