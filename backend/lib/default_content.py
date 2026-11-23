"""Longer default reading texts for the 5 seeded sections (KKA Kelas X TKJ, Berpikir Komputasional)."""

RICH_CONTENT = {
    "konsep-bk": """Berpikir komputasional adalah cara berpikir untuk menyelesaikan masalah secara runtut, logis, dan sistematis, seperti cara seorang ahli komputer merancang solusi. Istilah ini tidak berarti kita harus selalu memakai komputer. Yang dipelajari adalah pola pikirnya: memahami masalah, memecahnya, mencari kesamaan, memilih informasi penting, lalu menyusun langkah penyelesaian yang jelas.

Bagi siswa TKJ, berpikir komputasional sangat dekat dengan pekerjaan sehari-hari. Seorang teknisi jaringan jarang langsung tahu penyebab gangguan. Ia harus mengumpulkan informasi, menguji dugaan, dan bekerja berurutan agar tidak membuang waktu atau merusak konfigurasi yang sebenarnya sudah benar.

Berpikir komputasional memiliki empat pilar utama:
1. Dekomposisi, yaitu memecah masalah besar menjadi bagian-bagian kecil yang lebih mudah ditangani.
2. Pengenalan pola, yaitu menemukan kesamaan atau kejadian yang berulang.
3. Abstraksi, yaitu memilih informasi yang penting dan mengabaikan detail yang tidak diperlukan.
4. Algoritma, yaitu menyusun langkah-langkah penyelesaian yang terurut dan dapat diulang.

Contoh di lab TKJ: pada pagi hari, sepuluh komputer di lab tidak bisa membuka internet. Siswa yang panik mungkin langsung mengganti kabel atau me-restart semua perangkat. Siswa yang berpikir komputasional akan memecah masalah terlebih dulu: apakah semua komputer terdampak atau hanya sebagian, apakah lampu indikator di switch menyala, apakah komputer mendapat alamat IP, dan apakah router dapat terhubung ke internet. Dari jawaban itu, ia mencari pola, misalnya semua komputer yang bermasalah terhubung ke switch yang sama. Ia lalu fokus pada informasi penting saja dan menyusun langkah pemeriksaan yang jelas.

Keempat pilar ini tidak selalu dipakai berurutan secara kaku. Dalam praktik, kita bisa bolak-balik di antara pilar-pilar tersebut. Misalnya, setelah menemukan pola, kita mungkin perlu memecah lagi bagian yang dicurigai menjadi pemeriksaan yang lebih kecil.

Kesalahan yang sering terjadi adalah menebak penyebab tanpa data, mengubah banyak pengaturan sekaligus sehingga sulit tahu mana yang berhasil, dan tidak mencatat langkah yang sudah dilakukan. Kebiasaan mencatat sangat penting karena catatan troubleshooting dapat dipakai lagi ketika masalah yang sama muncul.

Rangkuman: berpikir komputasional membantu kita menyelesaikan masalah dengan lebih cepat, tepat, dan dapat dipertanggungjawabkan. Empat pilarnya akan kita pelajari satu per satu pada bagian berikutnya.

Coba pikirkan: Masalah apa di lab atau di rumahmu yang pernah kamu selesaikan dengan menebak-nebak? Bagaimana hasilnya jika kamu menyelesaikannya dengan langkah yang runtut?""",

    "dekomposisi": """Dekomposisi adalah proses memecah masalah yang besar dan rumit menjadi bagian-bagian yang lebih kecil, sederhana, dan mudah dikelola. Setiap bagian kecil dapat dipahami, diperiksa, dan diselesaikan satu per satu. Setelah semua bagian selesai, masalah besarnya pun ikut terselesaikan.

Mengapa dekomposisi penting? Masalah besar sering terasa membingungkan karena terlalu banyak hal yang terlibat. Dengan memecahnya, kita bisa membagi pekerjaan, menentukan urutan pemeriksaan, dan mengetahui bagian mana yang sudah aman serta bagian mana yang masih bermasalah.

Contoh pertama: troubleshooting koneksi. Masalah "komputer tidak bisa terhubung ke internet" dapat dipecah menjadi beberapa bagian:
1. Perangkat fisik: apakah kabel LAN terpasang dengan benar dan konektor RJ-45 tidak longgar?
2. Indikator: apakah lampu link pada kartu jaringan dan port switch menyala?
3. Pengalamatan: apakah komputer mendapat alamat IP, subnet mask, gateway, dan DNS yang benar?
4. Jalur ke gateway: apakah perintah ping ke gateway berhasil?
5. Layanan luar: apakah ping ke alamat di internet berhasil, dan apakah nama situs dapat diterjemahkan oleh DNS?

Dengan urutan seperti ini, kita tidak lagi memeriksa secara acak. Jika ping ke gateway berhasil tetapi situs tidak terbuka, kita tahu bahwa masalahnya kemungkinan ada di DNS atau di sisi router, bukan pada kabel.

Contoh kedua: membangun jaringan lab baru. Proyek membuat jaringan untuk 30 komputer bisa dipecah menjadi perencanaan topologi, perhitungan kebutuhan kabel dan perangkat, pembuatan kabel straight, pemasangan switch dan router, pengaturan alamat IP, lalu pengujian koneksi. Setiap bagian bahkan bisa dibagi kepada kelompok yang berbeda, sehingga pekerjaan lebih cepat dan rapi.

Ciri dekomposisi yang baik adalah setiap bagian memiliki tujuan yang jelas, bagian-bagiannya tidak saling tumpang tindih, dan semua bagian jika digabungkan benar-benar menyelesaikan masalah awal.

Kesalahan yang sering terjadi adalah memecah terlalu kasar sehingga bagiannya masih terlalu besar, atau terlalu detail sehingga pekerjaan menjadi lambat. Kesalahan lain adalah melupakan satu bagian penting, misalnya lupa memeriksa konfigurasi DNS.

Rangkuman: dekomposisi membuat masalah besar menjadi daftar pekerjaan kecil yang jelas, terukur, dan dapat diselesaikan berurutan.

Coba pikirkan: Jika printer jaringan di ruang guru tidak bisa dipakai, bagian-bagian apa saja yang akan kamu periksa? Urutkan dari yang paling sederhana.""",

    "pengenalan-pola": """Pengenalan pola adalah kemampuan menemukan kesamaan, keteraturan, atau kejadian yang berulang di dalam suatu masalah atau di antara beberapa masalah. Pola membantu kita memperkirakan penyebab masalah dengan lebih cepat dan memakai kembali solusi yang pernah berhasil.

Dalam dunia TKJ, pola dapat muncul dari gejala gangguan, waktu terjadinya, lokasi perangkat, atau data log. Teknisi yang terbiasa memperhatikan pola tidak perlu memulai dari nol setiap kali ada gangguan.

Contoh pertama: lokasi gangguan. Di sebuah lab, komputer nomor 1 sampai 8 tidak dapat terhubung ke jaringan, sedangkan komputer nomor 9 sampai 30 normal. Setelah dicek, komputer 1 sampai 8 ternyata terhubung ke switch yang sama. Pola ini mengarahkan kita untuk memeriksa switch tersebut, misalnya adaptor dayanya, kabel uplink-nya, atau port yang rusak.

Contoh kedua: waktu gangguan. Koneksi internet sekolah selalu melambat setiap pukul 10.00 sampai 11.00. Jika dicocokkan dengan jadwal, pada jam tersebut banyak kelas memakai internet untuk menonton video pembelajaran. Pola ini menunjukkan bahwa masalahnya adalah beban jaringan yang tinggi, bukan kerusakan perangkat. Solusinya bisa berupa pengaturan bandwidth atau penjadwalan pemakaian.

Contoh ketiga: pesan kesalahan yang sama. Jika beberapa komputer menampilkan pesan "IP address conflict", polanya mengarah pada pemberian alamat IP statis yang sama di lebih dari satu komputer.

Langkah mengenali pola:
1. Kumpulkan data gejala: perangkat mana yang terdampak, kapan, dan pesan apa yang muncul.
2. Bandingkan data tersebut untuk mencari kesamaan.
3. Buat dugaan berdasarkan kesamaan yang ditemukan.
4. Uji dugaan itu dengan pemeriksaan atau percobaan.
5. Catat pola dan solusinya agar bisa dipakai kembali.

Hal yang perlu diingat: pola harus dibuktikan dengan data. Kesamaan bisa saja terjadi kebetulan. Karena itu, dugaan dari pola tetap perlu diuji sebelum kita mengambil tindakan besar seperti mengganti perangkat.

Kesalahan yang sering terjadi adalah terlalu cepat menyimpulkan dari satu atau dua kejadian saja, mengabaikan data yang tidak sesuai dugaan, dan tidak mencatat pola yang sudah ditemukan.

Rangkuman: pengenalan pola membantu kita menemukan penyebab lebih cepat dengan memanfaatkan kesamaan dan pengalaman sebelumnya, selama pola tersebut diuji dengan data.

Coba pikirkan: Pola apa yang pernah kamu temukan saat menggunakan Wi-Fi di rumah atau sekolah? Bagaimana cara membuktikan bahwa pola itu benar?""",

    "abstraksi": """Abstraksi adalah proses memilih informasi yang penting dan relevan untuk menyelesaikan masalah, lalu mengabaikan detail yang tidak diperlukan. Dengan abstraksi, kita membuat gambaran atau model yang lebih sederhana sehingga masalah lebih mudah dipahami. Pada bagian ini kita juga membahas algoritma, yaitu langkah penyelesaian yang dibangun dari hasil abstraksi tersebut.

Contoh abstraksi paling dekat bagi siswa TKJ adalah diagram topologi jaringan. Diagram topologi tidak menggambar warna casing komputer, merek meja, atau panjang kabel secara persis. Diagram hanya menampilkan informasi penting seperti perangkat (router, switch, komputer, access point), hubungan antarperangkat, dan bila perlu alamat IP. Karena itu, kita dapat memahami alur data dengan cepat.

Contoh lain: saat melapor gangguan kepada guru atau teknisi, kita tidak perlu menceritakan semua kejadian sejak pagi. Laporan yang baik cukup berisi informasi inti: perangkat mana yang bermasalah, gejala yang terlihat, sejak kapan, dan pemeriksaan apa yang sudah dilakukan.

Cara melakukan abstraksi:
1. Tentukan tujuan, misalnya mencari tahu mengapa komputer tidak terhubung ke server.
2. Daftar semua informasi yang tersedia.
3. Pilih informasi yang berhubungan langsung dengan tujuan.
4. Buang atau sisihkan detail yang tidak memengaruhi penyelesaian.
5. Susun informasi penting itu menjadi model, misalnya diagram atau daftar.

Setelah masalah disederhanakan, kita menyusun algoritma. Algoritma adalah urutan langkah yang jelas, logis, dan berakhir pada hasil tertentu. Algoritma dapat ditulis sebagai daftar langkah, pseudocode, atau flowchart. Contoh algoritma memeriksa koneksi komputer ke server:
1. Periksa apakah kabel LAN terpasang dan lampu link menyala.
2. Jika tidak menyala, ganti kabel atau port lalu ulangi langkah 1.
3. Periksa alamat IP komputer dengan perintah ipconfig.
4. Jika alamat IP tidak sesuai jaringan, perbaiki pengaturan IP.
5. Lakukan ping ke alamat server.
6. Jika ping berhasil, koneksi dinyatakan normal. Jika gagal, laporkan ke teknisi beserta hasil pemeriksaan.

Ciri algoritma yang baik adalah langkahnya jelas dan tidak ambigu, urutannya logis, memiliki titik akhir, dan memberikan hasil yang sama jika diulang oleh orang lain.

Kesalahan yang sering terjadi adalah membuang informasi yang ternyata penting, misalnya alamat gateway, atau menulis langkah algoritma yang terlalu umum seperti "perbaiki jaringan" tanpa rincian.

Rangkuman: abstraksi menyederhanakan masalah dengan memilih informasi penting, sedangkan algoritma mengubah pemahaman itu menjadi langkah penyelesaian yang terurut.

Coba pikirkan: Informasi apa saja yang wajib ada pada diagram jaringan lab sekolahmu? Detail apa yang boleh tidak digambar?""",

    "algoritma": """Pada bagian terakhir ini kita menerapkan seluruh pilar berpikir komputasional dalam simulasi problem solving di TKJ. Tujuannya agar kamu terbiasa menghadapi masalah nyata secara runtut: memahami kasus, memecah masalah, mencari pola, menyaring informasi, lalu menyusun dan menguji algoritma penyelesaian.

Kasus simulasi: Lab TKJ 2 memiliki 24 komputer yang terhubung ke dua switch, lalu ke satu router menuju internet. Pagi ini guru melaporkan bahwa siswa di baris belakang tidak bisa mengakses internet, tetapi siswa di baris depan normal.

Langkah 1, dekomposisi. Masalah dipecah menjadi beberapa pemeriksaan: komputer mana saja yang terdampak, kondisi switch, kabel penghubung antar-switch, pengaturan IP komputer, dan koneksi router ke internet.

Langkah 2, pengenalan pola. Setelah didata, semua komputer yang bermasalah ternyata terhubung ke switch kedua. Komputer di switch pertama normal. Polanya mengarah pada switch kedua atau kabel uplink dari switch kedua ke switch pertama.

Langkah 3, abstraksi. Kita mengabaikan detail yang tidak relevan, seperti aplikasi yang sedang dibuka atau merek komputer. Kita fokus pada jalur switch kedua, kabel uplink, switch pertama, lalu router. Gambarkan jalur ini sebagai diagram sederhana.

Langkah 4, algoritma. Susun langkah pemeriksaan:
1. Periksa lampu daya pada switch kedua.
2. Periksa lampu link pada port uplink di kedua switch.
3. Jika lampu uplink mati, uji kabel uplink dengan LAN tester.
4. Jika kabel rusak, ganti kabel lalu periksa kembali lampu link.
5. Dari salah satu komputer yang bermasalah, lakukan ping ke gateway.
6. Jika ping berhasil, uji akses internet. Jika masih gagal, periksa pengaturan IP komputer.
7. Catat penyebab, tindakan, dan hasil akhir dalam laporan.

Langkah 5, pengujian dan evaluasi. Setelah langkah dijalankan, pastikan semua komputer di switch kedua dapat mengakses internet. Evaluasi apakah algoritma bisa dibuat lebih efisien, misalnya dengan memeriksa lampu uplink lebih dulu karena paling cepat dilihat.

Dalam simulasi ini, penyebabnya adalah konektor RJ-45 pada kabel uplink yang longgar. Masalah selesai setelah kabel dibuat ulang dengan urutan warna yang benar dan diuji dengan LAN tester.

Hal penting dalam problem solving TKJ: lakukan satu perubahan dalam satu waktu, uji setiap perubahan, dan dokumentasikan hasilnya. Dengan cara ini, kamu selalu tahu tindakan mana yang benar-benar menyelesaikan masalah.

Rangkuman: dengan menggabungkan dekomposisi, pengenalan pola, abstraksi, dan algoritma, masalah jaringan yang awalnya membingungkan dapat diselesaikan dengan cepat, terukur, dan dapat dipertanggungjawabkan.

Coba pikirkan: Jika setelah kabel uplink diganti masalah tetap ada, langkah apa yang akan kamu tambahkan ke algoritma? Mengapa langkah itu kamu pilih?""",
}
