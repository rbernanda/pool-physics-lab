# Ukur sudut rail dari video

[English guide](rail.md)

## Coba pantulan di rail kanan

1. Buka **Latihan bebas → Analisis video → Coba pantulan rail**. Pada frame 15, pilih **Tetapkan awal pukulan**. Kunci prediksi atau pilih **Lanjut tanpa prediksi**.
2. Buka **Sudut rail**. Pada **Rail terukur**, pilih **Rail kanan**. Jeda di frame 36, yang paling dekat dengan saat kontak, lalu pilih **Tandai pantulan**.
3. Ketuk pusat bola putih pada frame **30 dan 35** saat mendekati rail, lalu **38 dan 43** setelah memantul. Jika ada tanda lain, pilih keempat frame itu sesuai urutan. Frame pantulan memisahkan kedua pasangan tanda.
4. Pastikan bola terlihat jelas dan hanya memantul sekali di antara keempat tanda. Konfirmasikan urutan kontak, pilih **Kunci sudut**, lalu **Bandingkan**.

## Mengapa sudut pantul berubah?

Garis normal tegak lurus terhadap rail. Sudut 0° berarti bola bergerak tepat sepanjang garis normal. Makin besar sudutnya, makin sejajar gerak bola dengan rail. Lihat keterangan arah untuk mengetahui ke mana bola bergerak.

Pada [video contoh](../../e2e/fixtures/README.md#right-cushion-with-left-sidespin), bola putih mendekati rail dengan sudut **30°**. Menurut model, sudutnya **36°** sesaat setelah kontak. Gesekan kain kemudian membelokkan lintasan. Garis yang menghubungkan pusat bola pada frame 38 dan 43 membentuk sudut sekitar **56°**.

Model mengambil posisi bola dua dan tujuh interval frame setelah saat kontak yang dihitung simulasi. Hasilnya sekitar **58°**. Kontak pada video sintetis ini terjadi di antara frame 36 dan 37. Pembulatan ke frame 36 saja sudah menjelaskan selisih sekitar **−2°** (terukur dikurangi model). Contoh ini menguji alur pengukuran. Akurasi fisika perlu diuji dengan rekaman nyata yang independen.

## Ukur pukulanmu

- [Kalibrasikan meja](video.id.md) dengan kamera tetap dan FPS rekaman yang konstan. Pilih satu pantulan di bagian rail yang utuh. Jarak waktu tiap tanda dari kontak maksimal 0,35 detik. Hindari pergantian kamera, bola tertutup, frame hilang, mulut lubang dan tumbukan tambahan.
- Di **Kontak bola putih lainnya**, catat semua kontak bola putih sebelum pantulan itu sesuai urutan. Lewati pantulan bola 1 yang tidak melibatkan bola putih. Jika memakai [estimasi laju awal](speed.id.md), pilih keempat tanda setelah rentang estimasi dan pastikan catatan kontak pertama cocok.
- Perkirakan **Ketidakpastian posisi** dengan menandai pusat bola diam beberapa kali. Makin jauh jarak antartanda, makin kecil pengaruh galat posisi pada sudut, tetapi lintasannya bisa makin melengkung. Rentang sudut hanya mencakup galat penandaan. Periksa galat waktu, kalibrasi dan model secara terpisah.

## Simpan dan periksa hasil

Untuk [jurnal validasi](video-validation.id.md), pilih **Kalibrasi** atau **Uji independen** sebelum menandai. Kunci sudut, lalu tandai bola putih yang sudah diam pada tiga frame setelah tanda terakhir dengan rentang minimal 0,20 detik. Pilih **Tinjau percobaan**, pastikan bola sudah berhenti dan pilih **Simpan & bandingkan**. Pantulan dan posisi akhir masuk satu percobaan. Video contoh hanya untuk latihan.

Pilih **Ekspor CSV** di analisis video atau jurnal. Keduanya memuat keempat posisi pusat bola, nomor frame, rail dan urutan kontak. Jika `rail_status=match`, bandingkan `rail_exit_deg` dengan `rail_model_exit_deg`. Selisihnya tercatat di `rail_delta_exit_deg`. Sudut pantul sesaat dari model ada di `rail_model_instant_exit_deg`. Untuk pantulan yang cocok, tabel dan CSV juga menampilkan sensitivitas waktu kontak `−0,5` dan `+0,5` frame pada kolom `rail_timing_minus_half_*` dan `rail_timing_plus_half_*` sambil mempertahankan hasil nominal `0` sebagai nilai utama. Jika urutan, arah atau rentang waktu menghalangi perbandingan, kolom selisih sudut yang tidak tersedia tetap kosong.
