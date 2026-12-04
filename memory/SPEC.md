# HildanDeswari.School — Living Spec

## What it does
Web pembelajaran Bahasa Indonesia untuk KKA Kelas 10 TKJ dengan materi Berpikir Komputasional, latihan kuis, progres siswa, riwayat chat, panel guru, dan panel Super Admin.

## Roles and login
- `student`: Dasbor Belajar (progres, latihan dikerjakan, nilai terbaik, daftar bagian dengan status + 'Lanjutkan membaca'), Materi (pembaca + kuis), Asisten AI, Riwayat Nilai (semua percobaan).
- `teacher`: Dasbor Guru (kartu per kelas: siswa, percobaan kuis, rata-rata nilai, progres baca; Aktivitas terbaru), Kelas X (tabel siswa), Kelola Materi (judul, isi, soal pilihan ganda + kunci + kategori C1-C6; tambah/hapus bagian = soft delete; 'Buat dengan bantuan AI' = Gemini menyusun 3 soal draft), Rekap Nilai (per kelas/keduanya, nilai terbaik per bagian atau semua percobaan, unduh .xlsx 2 lembar), Coba Asisten AI.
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

## Materi: bacaan panjang, PDF, AI otomatis
- 5 materi bawaan berisi bacaan ±340-390 kata (`lib/default_content.py`); seed hanya meng-upgrade bagian yang isinya masih persis teks pendek lama.
- Kelola Materi: "Unggah PDF" → POST /api/teacher/materials/pdf-text (pypdf, maks 10 MB, tolak PDF scan/terkunci, maks 40.000 karakter) mengisi Isi materi (+ judul dari nama file bila kosong). Guru menyunting lalu Simpan.
- AI otomatis: pada bagian BARU dengan isi kosong, setelah judul diisi lalu Enter/blur, POST /api/teacher/materials/ai-draft (SSE, Gemini, 600-900 kata, dibatasi topik BK TKJ) menulis isi bertahap ke editor. Tombol "Tulis dengan AI" (minta konfirmasi bila menimpa) dan "Hentikan". Belum tersimpan sampai klik Simpan.
- Ringkasan (summary) otomatis diambil dari kalimat pertama isi bila kosong.

## Sumber materi = Buku KKA Kelas X, BAB 1 Berpikir Komputasional (permintaan user)
- Materi aktif HANYA 4 sub-bab Bab 1 (id bab1-a..d): A. Penerapan BK dalam Penyelesaian Masalah Sehari-hari; B. Analisis Masalah; C. Simulasi Penyelesaian Masalah dengan BK; D. Integrasi Menggunakan Kecerdasan Artifisial dalam BK. Isi diambil dari PDF buku (lib/bab1_materials.json, 3 soal/sub-bab dibuat AI dari teks sub-bab + 3 soal pilihan ganda asli "Uji Kompetensi" buku (id uk1→bab1-c, uk2→bab1-a, uk3→bab1-d, 5 pilihan; seed menambahkannya sekali ke baris yang sudah ada). Sub-bab B punya soal ke-4 (q4, BK-K10-04 "mencari pola"), jadi A–D masing-masing 4 soal. Bagian ke-5 `bab1-uji-akhir` (field `final: true`, API `is_final`) = Uji Kompetensi Akhir Bab 1, 10 soal baru (ua1–ua10) dari teks Bab 1; terkunci sampai semua sub-bab non-final selesai (UI "Terkunci" + backend 403 di complete/submit); bagian baru dari guru disisipkan sebelum uji akhir. Rekap Nilai: kolom sub-bab + Rata-rata (hanya sub-bab) + kolom terpisah "Uji Akhir" (Recap.final, RecapRow.final_score; juga di Excel). Kunci jawaban uk1–uk3 dikonfirmasi guru secara manual di Kelola Materi. Seed melacak `seeded_question_ids` agar soal buku baru hanya ditambahkan sekali. SEMUA soal wajib berasal dari teks Bab 1; endpoint ai-questions guru dipaksa hanya memakai teks sumber Bab 1). Materi lama (konsep-bk, dekomposisi, ...) dan "Logika" di-soft-delete.
- `lib/bab1_source.txt` (±34 rb karakter, Bab 1 lengkap) disisipkan sebagai GROUNDING_RULES ke system prompt chat, ai-questions, dan ai-draft: AI hanya boleh memakai teks sumber; di luar Bab 1 → disebut "tidak dibahas di Bab 1".

## AI key
Semua panggilan Gemini (chat + 'Buat dengan bantuan AI') memakai key milik sekolah `GEMINI_API_KEY` (backend/.env, diatur lewat kartu secrets) melalui `lib/llm.py` (model gemini-3-flash-preview). Tidak ada fallback ke EMERGENT_LLM_KEY. Error kuota/key tidak valid ditampilkan sebagai pesan ramah (friendly_llm_error).

## AI boundary
Server hanya menerima konteks KKA Kelas 10 TKJ Berpikir Komputasional: dekomposisi, pengenalan pola, abstraksi, algoritma, dan penerapan problem solving TKJ. Prompt injection dan topik lain ditolak oleh scope check + system prompt. Pertanyaan lanjutan pendek (contoh/soal/jelaskan/lanjut...) diizinkan hanya jika jawaban asisten sebelumnya bukan penolakan.

## Startup seed
server.py lifespan menjalankan `seed_data()` (insert-only): akun demo, 5 materi, kelas X TKJ 1/2. Tidak menimpa suntingan dan tidak menghidupkan kembali data yang di-soft-delete. Semua peran (termasuk Super Admin) bisa Ganti password.

## Visual
Font Inter; palet blue/slate dikunci ke hex desain (#2563eb, #0f172a, dst.) di index.css.

## Seed facts
5 materi tersedia: Konsep BK, Dekomposisi, Pengenalan Pola, Abstraksi, Algoritma & Simulasi TKJ. Akun demo tercantum di `memory/test_credentials.md`.
## Scope rule (user directive)
Ikuti desain yang diunggah saja; JANGAN menambah fitur di luar desain. Fitur yang pernah dibuat lalu dihapus atas permintaan user: cetak kartu akun, ulasan jawaban + penjelasan, draf materi AI + status draf/terbit, gambar di materi, soal tersulit, urutkan bagian.
Pengecualian yang diminta user: ganti password (semua peran), info akun demo di tab Super Admin pada halaman login.

## Keamanan (audit Des 2026)
- Login hanya username + password + pilihan peran; tidak ada email, tidak ada pendaftaran mandiri (akun dibuat Super Admin). Halaman login TIDAK menampilkan akun demo lagi.
- Super Admin dibuat dari backend/.env `SUPERADMIN_USERNAME`/`SUPERADMIN_PASSWORD` (superman) hanya jika belum ada; `admin_sekolah` lama di-rename sekali. Akun demo lama yang masih ber-password bawaan `password123` diberi password acak saat startup (Super Admin dapat atur ulang). Akun demo guru/siswa tidak lagi di-seed.
- lib/security.py: batas login gagal 5/username & 20/IP per 15 menit (koleksi login_failures, TTL) → 429; kuota AI per user per jam (chat 30, guru 20; koleksi ai_usage, TTL) → 429; cookie `Secure` otomatis saat HTTPS; `xlsx_safe` mencegah formula injection di ekspor rekap.
- Ganti password = sesi di perangkat lain dicabut; reset oleh Super Admin = semua sesi akun dicabut.
- CORS: hanya origin di CORS_ORIGINS (bukan `*`); app sendiri same-origin lewat proxy /api.
- Format materi: isi Bab 1 dirapikan (tanpa mengubah kata) memakai format ringan yang dirender components/MaterialText.tsx: `## ` judul, `### ` subjudul, `> ` catatan aktivitas, `| a | b |` tabel, daftar bertingkat (indentasi 3 spasi; 1. / a. / 1) / a) / -), `_keterangan gambar_`, `**tebal**`. Seed mengganti isi lama sekali (content_format "tidy-v2", salah ketik buku juga diperbaiki) kecuali bagian sudah diedit guru (ada updated_at).
