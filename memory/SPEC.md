# HildanDeswari.School — Living Spec

## What it does
Web pembelajaran Bahasa Indonesia untuk KKA Kelas 10 TKJ dengan materi Berpikir Komputasional, latihan kuis, progres siswa, riwayat chat, panel guru, dan panel Super Admin.

## Roles and login
- `student`: Dasbor Belajar (progres, latihan dikerjakan, nilai terbaik, daftar bagian dengan status + 'Lanjutkan membaca'), Materi (pembaca + kuis), Asisten AI, Riwayat Nilai (semua percobaan).
- `teacher`: Dasbor Guru (kartu per kelas: siswa, percobaan kuis, rata-rata nilai, progres baca; Aktivitas terbaru), Kelas X (tabel siswa), Kelola Materi (sunting/tambah/hapus bagian = soft delete, soal pilihan ganda + kunci + kategori C1-C6, 'Buat dengan bantuan AI' = Gemini menyusun 3 soal draft), Rekap Nilai (per kelas/keduanya, nilai terbaik per bagian atau semua percobaan, unduh .xlsx 2 lembar), Coba Asisten AI.
- `superadmin`: Dasbor (statistik + kartu kelas), Kelola Pengguna (tab Siswa/Guru, filter kelas, tambah satuan, atur ulang password, hapus = soft delete + cabut sesi), Kelola Kelas (tambah; hapus ditolak 409 bila masih ada siswa), Impor dari Excel (templat .xlsx, pratinjau validasi per baris: kelas belum terdaftar / username dipakai / kolom kosong, lalu impor baris valid). Akun tidak dapat mendaftar sendiri.
- Login menggunakan username + password melalui sesi httpOnly cookie. Semua pengguna dapat mengganti password dari profil; Super Admin dapat mengatur akun awal.

## Data model
- `users`: username unik, password hash PBKDF2, role, nama, kelas, status aktif.
- `sessions`: token sesi berumur 7 hari.
- `materials`: 5 modul seed Berpikir Komputasional dengan pertanyaan kuis.
- `progress`: modul selesai, nilai per modul, nilai terbaik per siswa.
- `chat_messages`: riwayat pesan per pengguna.
- `quiz_attempts`: setiap percobaan kuis (user, bagian, nilai, waktu). `progress.quiz_scores` menyimpan nilai TERBAIK per bagian.
- `activities`: feed aktivitas siswa (kuis, tandai selesai, tanya AI) untuk Dasbor Guru.
- `materials.active`: soft delete; urutan dinomori ulang saat dihapus. seed.py hanya insert (tidak menimpa suntingan guru).
- `classes`: nama kelas, tahun ajaran, active (soft delete). Seed: X TKJ 1, X TKJ 2 (2026/2027). Siswa hanya boleh di kelas aktif.

## Key flows
1. Login → dashboard sesuai role.
2. Siswa membuka modul → membaca → menjawab kuis → progres dan nilai tersimpan.
3. Siswa/Guru bertanya → server memeriksa scope → pertanyaan di luar scope ditolak tanpa memanggil AI; pertanyaan dalam scope dijawab Gemini 3 Flash melalui stream SSE dan disimpan.
4. Guru melihat progres siswa dan ekspor rekap CSV.
5. Super Admin membuat akun siswa/guru.

## AI boundary
Server hanya menerima konteks KKA Kelas 10 TKJ Berpikir Komputasional: dekomposisi, pengenalan pola, abstraksi, algoritma, dan penerapan problem solving TKJ. Prompt injection dan topik lain ditolak oleh scope check + system prompt. Pertanyaan lanjutan pendek (contoh/soal/jelaskan/lanjut...) diizinkan hanya jika jawaban asisten sebelumnya bukan penolakan.

## Ulasan jawaban & draf materi
- Setelah kirim kuis, `QuizResult.review` berisi per soal: pilihan siswa, kunci, benar/salah, penjelasan. Opsi terkunci; tombol "Coba lagi" mereset. Penjelasan (`explanation`) disunting guru per soal; soal bawaan sudah diisi (flag `explanations_seeded`).
- `materials.published`: Draf tidak terlihat siswa dan tidak dihitung di progres/rekap. Bagian baru default Draf. Tombol: Simpan draf / Jadikan draf / Terbitkan.
- "Tulis draf dengan AI" (POST /api/teacher/materials/ai-draft) mengisi ringkasan + isi dari judul (Gemini 3 Flash, dibatasi topik BK TKJ); belum tersimpan sampai guru klik simpan.

## Gambar, urutan, soal tersulit
- Gambar materi: POST /api/teacher/images (PNG/JPG/WEBP/GIF, maks 2 MB; foto >2 MB diperkecil di browser ke 1600px JPEG) disimpan di koleksi `material_images` (bytes). GET /api/learning/images/{id} butuh login. Di `content`, satu baris `[gambar:<32hex>|keterangan]` dirender sebagai gambar + caption oleh `components/MaterialContent.tsx` (dipakai pembaca siswa dan Pratinjau guru). Disisipkan di posisi kursor.
- Urutan: PUT /api/teacher/materials-order {ids} (harus persis daftar bagian aktif, 409 bila basi) menomori ulang `order` + `eyebrow`. UI: seret-lepas HTML5 + tombol panah naik/turun.
- Soal tersulit: `quiz_attempts` kini menyimpan `class_name`, `answers`, `results` per soal (percobaan lama tanpa data ini diabaikan). GET /api/teacher/hardest?class_name= → top 10 berdasarkan % salah, beserta jawaban salah terbanyak. Tampilan "Soal tersulit" di Rekap Nilai + lembar ke-3 di .xlsx.

## Startup seed
server.py lifespan menjalankan `seed_data()` (insert-only): akun demo, 5 materi, kelas X TKJ 1/2. Tidak menimpa suntingan dan tidak menghidupkan kembali data yang di-soft-delete. Semua peran (termasuk Super Admin) bisa Ganti password.

## Visual
Font Inter; palet blue/slate dikunci ke hex desain (#2563eb, #0f172a, dst.) di index.css.

## Cetak kartu akun
Setelah impor Excel (atau tambah satuan), Super Admin dapat mencetak kartu login (username + password awal) di jendela cetak. Password hanya ada di sisi klien saat itu, tidak dapat diambil ulang dari server.

## Seed facts
5 materi tersedia: Konsep BK, Dekomposisi, Pengenalan Pola, Abstraksi, Algoritma & Simulasi TKJ. Akun demo tercantum di `memory/test_credentials.md`.