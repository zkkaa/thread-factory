import type { LevelDefinition } from '../types';

/**
 * Teks Pak Mandor untuk Level 2-4 (Lini Produksi Penuh).
 * Tiga area: Jalur Barang, Papan Pengumuman, dan Meja Teknisi.
 * Angka anggaran (4 koin) harus sama dengan LEVEL_2_4_TOOL_BUDGET.
 * Kriteria bintang tampil di chip Misi, jadi tidak ditulis di dialog.
 */
export const LEVEL_2_4_CONTENT: Required<
  Pick<
    LevelDefinition,
    'intro' | 'hints' | 'concepts' | 'explanation' | 'resultTitle'
  >
> = {
  intro: [
    {
      mood: 'netral',
      text:
        'Pabrik sekarang besar! Tiga area jalan bersamaan: Jalur Barang, ' +
        'Papan Pengumuman, dan Meja Teknisi.',
    },
    {
      mood: 'sedih',
      text:
        'Tiap area punya masalah sendiri: barang meluap atau kosong, ' +
        'tulisan setengah jadi, dan teknisi saling menunggu.',
    },
    {
      mood: 'berpikir',
      text:
        'Anggaran hanya 4 koin untuk semua pengaman. Bagi dengan cermat ' +
        'agar ketiga area aman!',
    },
  ],
  hints: [
    'Jalankan dulu tanpa pengaman. Perhatikan area mana yang bermasalah dan ' +
      'apa bentuk masalahnya: barang meluap atau kosong, tulisan setengah ' +
      'jadi, atau teknisi saling menunggu.',
    'Jalur Barang butuh dua penjaga: satu agar perakit menunggu slot kosong, ' +
      'satu agar pengemas menunggu barang tersedia.',
    'Papan butuh pengaman baca-tulis. Jika pembaca selalu didahulukan, ' +
      'penulis bisa menunggu terlalu lama dan tidak kebagian giliran. ' +
      'Bandingkan tiga aturan giliran dan pilih yang membuat keduanya ' +
      'mendapat kesempatan.',
    'Meja teknisi macet kalau semua teknisi memegang satu kunci dan menunggu ' +
      'tetangganya. Kartu Akses membatasi berapa teknisi yang boleh mulai. ' +
      'Pasang gerbang masuk sebelum kunci pertama diambil dan gerbang keluar ' +
      'setelah kunci terakhir dilepas.',
    'Semua pengaman memakai koin dan anggarannya pas. Setelah ketiga area ' +
      'aman, coba ubah kebijakan papan dan nilai Kartu Akses, lalu ' +
      'bandingkan waktu tunggunya.',
  ],
  concepts: [
    'Kombinasi masalah klasik konkurensi',
    'Producer-Consumer (bounded buffer)',
    'Readers-Writers dan starvation',
    'Dining Philosophers dan deadlock',
    'Anggaran sumber daya terbatas',
    'Prioritas dan trade-off dalam desain sistem',
  ],
  explanation: {
    pass:
      'Ketiga area berjalan tuntas dalam anggaran terbatas. Di Jalur Barang, dua ' +
      'penjaga membuat perakit menunggu saat jalur penuh dan pengemas menunggu ' +
      'saat jalur kosong. Di papan, aturan giliran yang adil membuat pembaca ' +
      'tidak melihat tulisan setengah jadi dan semua penulis kebagian ' +
      'giliran. Di meja, Kartu Akses membatasi jumlah teknisi sehingga ' +
      'lingkaran saling menunggu putus. Tiap area punya masalah dan ' +
      'pengaman yang berbeda, dan anggaran terbatas memaksamu memilih ' +
      'dengan cermat. Itulah trade-off dalam sistem nyata.',
    fail:
      'Masih ada area yang bermasalah. Pesan hasil menyebut area pertama ' +
      'yang gagal: Jalur Barang, Papan Pengumuman, atau Meja Teknisi. ' +
      'Periksa log kejadian untuk area itu, lalu coba konfigurasi pengaman ' +
      'yang berbeda.',
  },
  resultTitle: {
    pass: 'Luar Biasa! Pabrik Beroperasi Optimal!',
    fail: 'Ada Area yang Masih Bermasalah!',
  },
};
