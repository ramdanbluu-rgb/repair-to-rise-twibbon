Buatkan aplikasi web pembuat Twibbon 100% client-side menggunakan Next.js (App Router), TypeScript, Tailwind CSS, dan Lucide React untuk acara LDKS bertema "Repair To Rise" (18–20 Desember).

### 1. Design System & Visual
- Tema: Warm Light Mode yang bersih, modern, dan mobile-first (single column layout).
- Palet warna (mengikuti logo):
  - Background: #FAFAFA, Card: #FFFFFF
  - Primary Brand (Marun): #6B0000
  - Accent (Oranye Api): #F26500
  - Tombol CTA Utama: gradient linear-gradient(135deg, #F26500 0%, #7A0000 100%)
- Tipografi (next/font/google):
  - Heading: Playfair Display (serif, elegan)
  - Body & UI: Plus Jakarta Sans
- Aset Logo: Gunakan `/logo.png` di header (sediakan fallback jika file belum ada).

### 2. Fitur Utama (`TwibbonEditor.tsx` - 'use client')
- **Role Switcher (2 Frame):** Tab untuk memilih frame "Peserta" (`/frames/peserta.png`) dan "Panitia" (`/frames/panitia.png`). Mengganti tab tidak boleh menghapus foto yang sudah di-upload user.
- **Placeholder Frame Otomatis:** Jika file PNG di `/public/frames/` belum tersedia, render fallback frame SVG/Canvas sementara bertuliskan "LDKS Repair To Rise - [Peserta/Panitia]" dengan bagian tengah transparan agar aplikasi langsung bisa dites.
- **Upload & Manipulasi Foto:**
  - Input file gambar (`accept="image/*"`).
  - Drag/pan untuk menggeser foto (mendukung mouse dan touch/jari di HP dengan `touch-action: none`).
  - Slider Zoom (`0.5x` sampai `3x`) + dukungan pinch-to-zoom di layar sentuh.
  - Tombol Putar (Rotate 90°) dan Reset Posisi.
- **Skala & Export HD (Instagram Feed Ready):**
  - Deteksi dimensi asli gambar frame PNG (default 1080x1080 px untuk 1:1, atau otomatis mengikuti 1080x1350 px jika frame PDD berasio 4:5).
  - Saat tombol "Download Twibbon" diklik, render gabungan layer (Foto user di bawah, Frame PNG di atas) menggunakan offscreen HTML5 Canvas pada resolusi penuh (minimal lebar 1080px, rasio sesuai frame).
  - Pastikan koordinat posisi (x, y) dan skala zoom dari preview canvas dikonversi secara proporsional ke resolusi export HD agar hasil download 100% persis dengan preview dan tidak pecah.
  - Download otomatis dengan nama file `Twibbon-LDKS-Peserta.png` atau `Twibbon-LDKS-Panitia.png`.

### 3. Smart Caption Generator (`CaptionBox.tsx`)
- Input opsional: "Nama Lengkap" dan "Kelas / Kelompok" (berubah jadi "Divisi" saat tab Panitia aktif).
- Preview kotak teks caption LDKS "Repair To Rise" yang otomatis meng-update Nama & Kelas/Divisi secara real-time.
- Tombol "Salin Caption" lengkap dengan feedback visual ("Berhasil disalin!").

### 4. Struktur & Kualitas Kode
- Pisahkan komponen dengan rapi: `Header.tsx`, `TwibbonEditor.tsx`, `CaptionBox.tsx`.
- Pastikan tidak ada error hydration dan tampilan sangat nyaman digunakan dengan satu tangan di smartphone.