# Folder Aset PDD LDKS Repair To Rise

Letakkan file aset resmi dari divisi PDD di path berikut agar langsung aktif tanpa perlu mengubah kode:

1. Logo acara di header:
   - `public/logo.png`

2. Frame Twibbon PNG transparan resmi divisi PDD (rasio 4:5 `1080x1350`, pastikan penamaan file dan ekstensi `.PNG` persis sama dengan konfigurasi di `src/lib/twibbon.ts` untuk server Linux yang case-sensitive):
   - `public/frames/frame-peserta.PNG`
   - `public/frames/frame-panitia.PNG`

Selama file-file di atas belum tersedia, aplikasi otomatis menampilkan monogram logo `R2R` dan frame sementara berasio 4:5 (`1080x1350`) yang transparan di bagian tengah agar fitur editor dan export HD tetap bisa diuji langsung.
