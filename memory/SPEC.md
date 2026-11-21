# HildanDeswari.School — Living Spec

## What it does
Web pembelajaran Bahasa Indonesia untuk KKA Kelas 10 TKJ dengan materi Berpikir Komputasional, latihan kuis, progres siswa, riwayat chat, panel guru, dan panel Super Admin.

## Roles and login
- `student`: melihat 5 modul, membaca materi, mengerjakan kuis, melihat progres, dan memakai Asisten AI.
- `teacher`: melihat ringkasan kelas, progres/nilai siswa, mengunduh rekap CSV, dan memakai Asisten AI.
- `superadmin`: Dasbor (statistik + kartu kelas), Kelola Pengguna (tab Siswa/Guru, filter kelas, tambah satuan, atur ulang password, hapus = soft delete + cabut sesi), Kelola Kelas (tambah; hapus ditolak 409 bila masih ada siswa), Impor dari Excel (templat .xlsx, pratinjau validasi per baris: kelas belum terdaftar / username dipakai / kolom kosong, lalu impor baris valid). Akun tidak dapat mendaftar sendiri.
- Login menggunakan username + password melalui sesi httpOnly cookie. Semua pengguna dapat mengganti password dari profil; Super Admin dapat mengatur akun awal.

## Data model
- `users`: username unik, password hash PBKDF2, role, nama, kelas, status aktif.
- `sessions`: token sesi berumur 7 hari.
- `materials`: 5 modul seed Berpikir Komputasional dengan pertanyaan kuis.
- `progress`: modul selesai, nilai per modul, nilai terbaik per siswa.
- `chat_messages`: riwayat pesan per pengguna.
- `classes`: nama kelas, tahun ajaran, active (soft delete). Seed: X TKJ 1, X TKJ 2 (2026/2027). Siswa hanya boleh di kelas aktif.

## Key flows
1. Login → dashboard sesuai role.
2. Siswa membuka modul → membaca → menjawab kuis → progres dan nilai tersimpan.
3. Siswa/Guru bertanya → server memeriksa scope → pertanyaan di luar scope ditolak tanpa memanggil AI; pertanyaan dalam scope dijawab Gemini 3 Flash melalui stream SSE dan disimpan.
4. Guru melihat progres siswa dan ekspor rekap CSV.
5. Super Admin membuat akun siswa/guru.

## AI boundary
Server hanya menerima konteks KKA Kelas 10 TKJ Berpikir Komputasional: dekomposisi, pengenalan pola, abstraksi, algoritma, dan penerapan problem solving TKJ. Prompt injection dan topik lain ditolak oleh scope check + system prompt.

## Seed facts
5 materi tersedia: Konsep BK, Dekomposisi, Pengenalan Pola, Abstraksi, Algoritma & Simulasi TKJ. Akun demo tercantum di `memory/test_credentials.md`.