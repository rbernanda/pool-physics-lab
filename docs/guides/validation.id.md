# Validasi di meja biliar

[English field guide](validation.md)

Buka **Latihan bebas → Validasi meja → Catat percobaan**. Mulai dengan **Stop lurus** karena kamu cukup mengukur posisi akhir bola putih. Hasil pengukuran disimpan terpisah dari skor prediksi pemain.

Kamu juga bisa [mencatat percobaan dari video](video-validation.id.md). Satu pukulan menghasilkan satu catatan posisi akhir. **Ulangi secara manual** menyalin setelan untuk pukulan baru dan mengosongkan pengukuran serta data frame.

## Siapkan meja

- Gunakan meja dengan bidang permainan 127 × 254 cm. Ukur **pusat bola** dari sudut kiri bawah bidang permainan, di perpotongan garis kedua bantalan. X bertambah ke kanan dan Y menjauh dari pemain. Arah 0° sejajar sumbu Y dan bertambah searah jarum jam.
- Catat meja, bola, stik, jenis kain dan kondisinya. Gunakan keterangan yang sama untuk percobaan dalam kondisi yang sama.
- Ukur posisi satu bola diam beberapa kali. Perkirakan radius ketidakpastian dalam cm dari sebaran hasil dan ketelitian alat ukur. Jika memakai kamera, pasang tegak di atas meja. Periksa skala di beberapa lokasi pada ketinggian pusat bola.
- Tentukan jumlah pengulangan dan pilih **Kalibrasi** atau **Uji independen** sebelum mengukur. Gunakan data kalibrasi untuk menyelidiki perubahan parameter. Sisihkan data uji sampai nilai parameter ditetapkan.

## Pilih protokol

Koordinat di bawah dalam cm. Aplikasi menampilkan susunan awal setiap protokol. Radius bola R = 2,8575 cm. Dari sisi pemain, tip X positif ke kanan dan tip Y positif ke atas. Keenam protokol memakai koefisien gesek geser 0,20.

| Protokol | Putih (X, Y) | Bola 1 (X, Y) | Arah | Laju awal | Tip (X, Y) dalam R |
| --- | --- | --- | --- | --- | --- |
| Stop lurus | 42 · 169 | 71,50 · 198,50 | 45° | 2,1 m/s | 0 · −0,1962 |
| Draw lurus | 42 · 169 | 71,50 · 198,50 | 45° | 2,1 m/s | 0 · −0,40 |
| Follow lurus | 42 · 169 | 71,50 · 198,50 | 45° | 2,1 m/s | 0 · +0,08 |
| Throw saat cut | 64 · 130 | 61,14 · 172 | 0° | 1 m/s | 0 · 0 |
| Rail · Spin kiri | 80 · 145 | 32 · 40 | 60° | 1 m/s | −0,20 · 0 |
| Rail · Spin kanan | 80 · 145 | 32 · 40 | 60° | 1 m/s | +0,20 · 0 |

Pilih **Setup saat ini** untuk menggunakan susunan dari latihan bebas. Sesuaikan laju awal pusat bola putih dan titik pukul dengan pukulan nyata. Beri catatan terpisah jika nilainya hanya perkiraan. Perbedaan laju, cara mengukur laju atau titik pukul membuat kelompok pengukuran baru. Jika kamu mengulangi pukulan dengan [estimasi laju dari video](speed.id.md) secara manual, nilai estimasi menjadi masukan yang bisa diedit dan percobaan baru masuk kelompok manual.

## Catat satu pukulan

1. Untuk stop, draw dan follow, ukur posisi akhir bola putih. Tandai **Masuk** bila bola masuk lubang. Kosongkan nilai yang tidak diketahui. Angka nol berarti hasil pengukuran memang nol.
2. Pilih **Tambah kontak** untuk mencatat tumbukan atau pantulan. Hitung semua kejadian pada kedua bola sejak pukulan, termasuk bola masuk lubang. Jika kejadian kedua tidak diukur, tetap beri nomor 3 pada kejadian ketiga. Saat kedua bola bertumbukan, gunakan pusat dan gerak masuk bola putih.
3. Untuk kontak di lubang, pilih sisi yang garis kontaknya dilintasi lebih dahulu oleh pusat bola, satu radius dari bantalan. Bila sulit membedakan dua sisi di sudut, cukup tandai **Masuk** pada posisi akhir.
4. Buka **Gerak saat kontak** bila ada rekaman yang cukup jelas. Bagi perpindahan dalam meter dengan waktu dalam detik pada cuplikan pendek menjelang kontak. Ukur sudut datang dan pantul dari garis tegak lurus rail. Sudut 0° berarti tegak lurus dan 90° sejajar rail. Spin Z positif berlawanan arah jarum jam dari atas.
5. Untuk cut, tarik garis dari pusat putih ke pusat bola 1 saat kontak. Ukur sudut awal gerak bola 1 yang tadinya diam dari garis itu. Throw positif jika menyimpang ke kiri. Bila bola 1 sudah bergerak, gunakan arah perubahan vektornya, yaitu kecepatan sesudah dikurangi kecepatan sebelum kontak.

## Baca hasil

Tekan **Simpan & bandingkan**. Pilih titik pengukuran. Tanda tambah biru menunjukkan hasil ukur dan cincin hijau menunjukkan prediksi. Diagram detail memperbesar area di sekitar hasil ukur. Ukuran lingkaran biru menunjukkan batas ketidakpastian posisi. Lihat angka dalam cm untuk membandingkan dua diagram dengan perbesaran berbeda.

**Selisih = terukur − model.** Kontak yang berpasangan memiliki urutan dan jenis yang sesuai. Periksa juga selisih sudut, laju dan spin. Jika urutan berbeda, selisih kontak berikutnya dikosongkan. Posisi akhir diperiksa terpisah setelah simulasi tuntas.

Pilih **Ulangi pengukuran** untuk pukulan baru dengan pengaturan yang sama. Periksa jumlah sampel, galat jarak rata-rata, akar rata-rata kuadrat galat jarak (RMSE) dan bias per sumbu. Untuk laju, sudut dan spin, MAE adalah rata-rata nilai absolut selisih. Ketidakpastian posisi hanya mencakup pengukuran pusat bola. Variasi pukulan ikut memengaruhi hasil.

**Ekspor CSV** menyimpan semua percobaan yang valid, termasuk keterangan meja dan kain. Posisi dalam meter, selisih posisi dalam cm, arah bidik dalam radian dan sudut kontak dalam derajat. Percobaan tersimpan di browser ini saja. Ekspor sebelum pindah perangkat. Hasil dari versi model lain tetap bisa diekspor tanpa dihitung ulang.

Model planar belum memperhitungkan squirt, swerve, deformasi bantalan atau bentuk rinci mulut lubang. Akurasi di meja nyata masih perlu diuji dengan data independen.
