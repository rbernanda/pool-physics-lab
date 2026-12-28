# Analisis video

[English guide](video.md)

Buka **Latihan bebas → Analisis video** untuk membandingkan lintasan bola putih dengan prediksi dan simulasi. Aplikasi memproses video di perangkatmu tanpa mengunggahnya. Pilih **Ekspor CSV** sebelum menutup analisis atau memilih **Ganti video**. Sesi berakhir saat video ditutup. Percobaan yang disimpan di jurnal tetap tersedia. File asli tetap utuh.

Untuk menyimpan posisi akhir dari rekaman sendiri ke jurnal, ikuti [panduan validasi dari video](video-validation.id.md). Pilih tujuan rekaman sebelum menetapkan awal pukulan.

## Coba video contoh

1. Pilih **Coba video contoh**. Meja sudah dikalibrasi. Video pukulan stop lurus (30 FPS) dibuka pada frame 15, saat simulasi pukulan dimulai.
2. Pilih **Tetapkan awal pukulan**. Gambar jalur dari pusat bola putih ke arah bola 1, lalu pilih **Kunci prediksi**.
3. Tandai pusat bola putih pada frame 15, 18 dan 24. Gunakan **Frame berikutnya** untuk maju. Pilih **Bandingkan** dan cocokkan hasilnya dengan tabel ini.

| Frame | Waktu video (detik) | X (cm) | Y (cm) |
| ---: | ---: | ---: | ---: |
| 15 | 0,500 | 42,00 | 169,00 |
| 18 | 0,600 | 56,17 | 183,17 |
| 24 | 0,800 | 67,49 | 194,49 |

[Video sintetis](../../e2e/fixtures/README.md) ini dibuat dengan model yang sama dengan simulasi pembanding. Gunakan contoh ini untuk memeriksa skala, waktu dan penandaan. Akurasi fisik perlu diuji dengan rekaman pukulan nyata.

## Ukur pukulan di meja

1. **Rekam satu pukulan.** Pasang kamera tetap di atas meja dengan keempat sudut terlihat. Hindari perubahan zoom. Di **Latihan bebas**, sesuaikan posisi bola, arah bidik, laju, titik pukul dan gesekan kain dengan rekaman. Buka **Analisis video → Pilih video**.
2. **Kalibrasi.** Jeda video dan ketuk perpotongan garis bantalan di setiap sudut. Ikuti urutan dari sisi pemain, **Dekat kiri → Dekat kanan → Jauh kanan → Jauh kiri**. Empat titik ini memetakan gambar ke bidang permainan 127 × 254 cm.
3. **Cek skala.** Ketuk dua titik di bidang kain yang jaraknya diketahui. Satu interval diamond sepanjang bantalan adalah 31,75 cm. Pilih **Ukur lagi** di beberapa bagian meja. Jika hasilnya meleset, gunakan **Kalibrasi ulang** dan periksa **Setup simulasi**. Distorsi lensa dan ketinggian pusat bola di atas kain bisa menggeser posisi terukur.
4. Samakan **FPS rekaman** dengan FPS file video. Cari frame saat ujung stik menyentuh bola putih, lalu pilih **Tetapkan awal pukulan**. Setiap langkah memakai interval nominal 1/FPS detik, terlepas dari **Kecepatan putar**. FPS yang berubah-ubah atau video yang sudah diperlambat bisa mengacaukan perbandingan waktu. Pada 30 FPS, bola dengan laju 2 m/s bergerak sekitar 6,7 cm per frame.
5. **Prediksi.** Pada gambar yang dibekukan, seret jari atau ketuk sedikitnya dua titik berbeda di sepanjang perkiraan lintasan. Pilih **Kunci prediksi** atau **Lanjut tanpa prediksi**.
6. **Tandai.** Jeda video dan ketuk pusat bola putih. Ketuk lagi pada frame yang sama untuk mengoreksi posisi. Pilih **Tertutup** atau **Frame hilang** untuk memutus garis saat posisi tidak diketahui. **Ganti sudut kamera** menghentikan perbandingan mulai frame itu. Mulai sesi baru untuk sudut kamera berikutnya.

Untuk [memperkirakan laju awal](speed.id.md), tandai pusat bola putih saat pukulan dan sekali lagi sebelum kontak pertama. Buka **Laju awal** sebelum membandingkan. Jika estimasi dipakai, statistik model melewati seluruh rentang tersebut. CSV video memberi tanda `speed_fit_interval=1` pada baris yang dilewati dan tetap memuat galat tiap titik. Statistik prediksi tetap memakai semua tanda yang bisa dibandingkan karena garis sudah dikunci sebelumnya.

Untuk mengukur satu [pantulan rail](rail.id.md), pilih frame kontak dan rail, lalu kunci dua tanda sebelum dan dua tanda setelah pantulan. **Coba pantulan rail** membuka video sintetis dengan pintasan ke lima frame. Jika kamu mengubah tanda sampai frame pengukuran terakhir, laju awal atau ketidakpastian posisi, periksa dan kunci ulang sudutnya.

## Baca hasil

Pilih **Bandingkan**. **Model** membandingkan posisi pada waktu yang sama sejak pukulan. **Prediksi** menghitung jarak terpendek ke garis yang kamu gambar tanpa memperhitungkan waktu. Galat prediksi bisa kecil meski laju bola berbeda jauh.

Tandai pusat bola yang diam pada beberapa frame untuk memperkirakan radius **Ketidakpastian posisi**. **Dalam batas** menghitung galat yang tidak melebihi radius itu. Periksa ketidakpastian waktu dan kalibrasi secara terpisah.

**Rata-rata** dan akar rata-rata kuadrat galat (RMSE) memakai jumlah frame yang bisa dibandingkan pada setiap baris. Kolom galat dikosongkan bila data tidak tersedia. Dalam CSV, posisi memakai meter dan galat memakai cm. Selisih bertanda dihitung dari posisi terukur dikurangi posisi pembanding. X positif ke kanan dan Y positif menjauh dari pemain.

Kolom `clip_source` berisi `synthetic_sample` untuk contoh bawaan dan `user_clip` untuk file yang kamu pilih sendiri. File pilihanmu juga bisa berupa simulasi. Kolom `model_status` menandai baris yang dapat dibandingkan dengan `paired`. Abaikan posisi berlabel `camera_cut` karena kalibrasi lama mungkin sudah tidak berlaku.

Untuk [uji independen](validation.id.md), sisihkan rekaman pukulan nyata sebelum menyetel parameter. Pertahankan parameter selama pengujian dan laporkan jumlah pukulan terpisah dari jumlah frame yang ditandai.
