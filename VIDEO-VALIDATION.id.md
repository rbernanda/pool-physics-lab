# Validasi pukulan dari video

[English guide](VIDEO-VALIDATION.md)

Rekam satu pukulan nyata per file. Pasang kamera tetap di atas meja. Pastikan keempat sudut terlihat dan terus rekam sampai bola putih benar-benar berhenti. Video contoh bawaan tidak bisa masuk jurnal.

## Siapkan percobaan

Buka **Latihan bebas → Analisis video → Pilih video**. Saat kalibrasi, pilih **Tujuan rekaman**. Pilihan awal **Analisis saja** tidak menambah catatan di jurnal. Gunakan **Kalibrasi** untuk meninjau parameter model. Sisihkan rekaman lain untuk **Uji independen** dan gunakan setelah parameter ditetapkan.

Konfirmasikan bahwa rekaman berisi pukulan nyata. Catat peralatan dan kondisi kain. Ikuti [panduan video](VIDEO.id.md) untuk memeriksa skala, FPS dan pengaturan pukulan. Saat tip menyentuh bola putih, pilih **Tetapkan awal pukulan** untuk mengunci pengaturan. Gambar dan kunci prediksi atau lewati langkah ini.

Utamakan laju dari alat ukur terpisah bila tersedia. Kamu juga bisa [memperkirakan laju awal](SPEED.id.md) sebelum memeriksa posisi akhir. Jika dipakai, jurnal menyimpan dua posisi tambahan, laju rata-rata, laju semula, frame akhir pengukuran dan batas kontak pertama jika ada. Ketiga tanda saat diam harus berada setelah rentang estimasi. Batas kontak pertama paling lambat pada tanda diam pertama. Tujuan rekaman tetap sama. Kedua CSV mencatat asal laju dengan `speed_method=manual` atau `speed_method=cloth-1`.

Untuk menambahkan [pengukuran sudut rail](RAIL.id.md), kunci sudut setelah menerapkan estimasi laju jika dipakai. Ketiga tanda saat diam harus sesudah empat tanda sudut. Jurnal menyimpan empat posisi dan urutan kontak bola putih sebelumnya dalam percobaan yang sama. Kolom `rail_` dalam CSV memuat data sudut dan status perbandingan. Kedua video contoh tidak bisa masuk jurnal.

## Periksa posisi akhir

Perkirakan **Ketidakpastian posisi** dengan menandai bola diam beberapa kali. Setelah bola putih berhenti, jeda video dan ketuk pusat bola pada tiga frame. Misalnya, pada 30 FPS, rentang frame 90, 93 dan 96 adalah 0,20 detik.

- Ketiga tanda terakhir harus berada setelah awal pukulan dan sebelum perubahan sudut kamera pertama. Jika bola tertutup atau ada frame hilang, tandai tiga posisi baru setelahnya.
- Rentang waktu ketiganya minimal 0,20 detik. Jarak tiap pasangan titik tidak boleh melebihi radius ketidakpastian.
- Pilih **Tinjau percobaan**. Gunakan tombol nomor frame untuk meninjau ketiganya. Pastikan bola sudah berhenti. Gerakan pelan bisa luput dari pemeriksaan. Jurnal memakai tanda terakhir.

## Simpan dan baca hasil

**Simpan & bandingkan** mencatat satu percobaan di browser sebelum menampilkan galat model. Jurnal menyimpan posisi akhir bola putih dan data frame pendukung. Data kontak sesaat dan posisi akhir bola 1 tetap kosong. Kamu menandai pusat bola sendiri. Koefisien fisika tetap sama.

**Bandingkan tanpa menyimpan** menampilkan galat dan menutup opsi pencatatan untuk sesi ini. Jangan gunakan pukulan yang hasilnya sudah kamu lihat untuk uji independen.

Analisis video membandingkan posisi pada waktu yang sama. **Buka jurnal** atau **Validasi meja → Hasil** membandingkan posisi saat bola berhenti. Pilih **Ekspor CSV** di sana untuk mengunduh jurnal.

CSV jurnal menandai percobaan dari video dengan `source=user_clip` dan isian langsung dengan `source=manual`. Satu pukulan dari video mendapat satu baris `cueRest`. Baris ini memuat posisi ketiga tanda dalam meter, nomor frame, FPS, waktu awal dan akhir dalam detik serta ketidakpastian dalam cm. Jika setelan cocok persis dengan salah satu dari enam protokol, namanya terisi otomatis. Selebihnya masuk **Setup saat ini**. Gunakan CSV analisis video untuk seluruh lintasan yang ditandai.

Jurnal tidak menyimpan video atau nama file. Gunakan HTTPS atau localhost. Aplikasi mengecek duplikat dengan ID lokal yang berasal dari isi file. ID tetap sama jika nama file berubah dan tidak masuk CSV. Pemeriksaan hanya berlaku untuk file yang sama di jurnal browser ini. Hitung setiap pukulan sekali meski video disunting atau perangkat berganti. Lihat [panduan validasi meja](VALIDATION.id.md) untuk pengukuran berulang.
