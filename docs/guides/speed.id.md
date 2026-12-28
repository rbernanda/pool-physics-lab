# Perkirakan laju awal dari video

[English guide](speed.md)

## Coba pukulan stop lurus

1. Buka **Latihan bebas → Analisis video → Coba video contoh**. Pada frame 15, pilih **Tetapkan awal pukulan**. Gambar dan kunci prediksi atau pilih **Lanjut tanpa prediksi**.
2. Di tahap **Tandai**, ketuk pusat bola putih pada frame 15. Maju ke frame 18 dan tandai lagi. Buka **Laju awal** dan pilih 18 sebagai **Frame akhir**. Pengukuran selalu dimulai pada frame awal pukulan.
3. Periksa tiap frame dalam rentang itu. Pastikan bola putih bergerak lurus dan terlihat jelas sepanjang pengukuran, tanpa pergantian kamera, frame hilang atau tumbukan. Untuk membatasi pengukuran, buka frame saat bola putih pertama kali menyentuh bola lain atau rail, atau masuk lubang. Pilih **Kontak pertama**. Frame akhir harus mendahului kontak itu.
4. Setelah memeriksa rekaman, pilih **Pakai estimasi** bila ingin memakai hasilnya. Jika dibiarkan, laju semula tetap berlaku. **Pulihkan laju** mengembalikan nilai semula.

## Baca hasilnya

Pada 30 FPS, tiga interval frame berlangsung 0,10 detik. Jarak antara [dua posisi contoh](../../e2e/fixtures/README.md) sekitar 20 cm, sehingga **laju rata-rata** sekitar 2,0 m/s. Untuk memperkirakan **laju awal**, aplikasi mencari laju saat pukulan yang menghasilkan jarak tersebut dalam model `planar-1` dengan titik pukul dan gesekan kain yang dipilih. Video contoh dibuat dengan laju awal 2,1 m/s dan hanya menguji alur pengukuran.

## Gunakan rekaman nyata

Ikuti [panduan kalibrasi](video.id.md). Gunakan kamera tetap dan FPS konstan. Pilih rentang minimal dua interval frame dan maksimal 0,25 detik. Jika radius ketidakpastian tiap titik adalah r, jarak bisa meleset ±2r. Ketidakpastian setengah frame di tiap ujung memberi batas waktu ±1/FPS detik. Rentang laju rata-rata ini tidak mencakup bias kalibrasi atau galat model dan tidak memiliki tingkat kepercayaan statistik.

Untuk [jurnal validasi](video-validation.id.md), pilih **Kalibrasi** atau **Uji independen** sebelum menandai. Utamakan pengukuran laju dari alat terpisah. Jika memakai estimasi video, keluarkan frame yang dipakai untuk estimasi dari uji akurasi independen.

## Periksa sumber galat

Misalnya kedua tanda berjarak 20 cm pada 30 FPS dengan ketidakpastian posisi 1 cm per tanda. Untuk tiga interval frame, laju rata-ratanya 2,0 m/s. Jika hanya posisi yang meleset, rentangnya 1,8–2,2 m/s. Jika hanya waktu yang meleset, rentangnya 1,5–3,0 m/s. Coba geser tanda akhir satu frame lebih jauh selama masih sebelum kontak. Rentang yang lebih panjang mengurangi pengaruh kesalahan satu frame. Mengubah FPS atau waktu pukulan agar hasil lebih cocok akan membuat perbandingan bias.

Mengedit tanda dalam rentang estimasi atau mengubah ketidakpastian posisi memulihkan laju semula. Menambahkan tanda setelah rentang itu tidak mengubah estimasi yang sudah dipakai. Pada contoh, tandai frame 24 lalu pilih **Bandingkan**. Hanya frame 24 yang masuk statistik model. Tanda sebelumnya tetap terlihat di catatan frame dan ikut menilai garis prediksi yang sudah dikunci.

## Ulangi perhitungan

CSV video menandai rentang estimasi dengan `speed_fit_interval=1`. CSV video dan jurnal mencantumkan metode `speed_method` (`manual` atau `cloth-1`) dan laju yang dipakai `start_speed_m_s`. Jika kamu memakai estimasi, keduanya juga menyimpan laju semula `original_speed_m_s`, dua posisi dalam meter, `speed_end_frame`, `average_speed_m_s` dan `first_contact_frame` jika diisi. Untuk mencari frame awal di CSV video, bulatkan `start_s × fps` ke bilangan bulat terdekat. Di jurnal, gunakan `strike_frame`. Lihat [rumus dan asumsi](../physics.md#launch-speed-from-video).
