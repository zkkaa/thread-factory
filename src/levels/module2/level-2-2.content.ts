import type { LevelDefinition } from '../types';

// Konten teks Level 2-2 (Papan Pengumuman).
// Kriteria bintang dan batas waktu tunggu ada di goal dan chip Misi.

type Level22Content = Pick<LevelDefinition, 'intro' | 'hints' | 'concepts'> & {
  explanation: NonNullable<LevelDefinition['explanation']>;
  resultTitle: NonNullable<LevelDefinition['resultTitle']>;
};

export const LEVEL_2_2_CONTENT: Level22Content = {
  intro: [
    {
      mood: 'netral',
      text:
        'Papan Pengumuman dipakai bersama: banyak Pembaca membaca, ' +
        'beberapa Penulis memperbarui isinya.',
    },
    {
      mood: 'berpikir',
      text:
        'Pembaca boleh bersamaan, tapi Penulis harus sendirian. Kalau ' +
        'tidak, Pembaca bisa membaca tulisan setengah jadi.',
    },
    {
      mood: 'netral',
      text:
        'Misi: tidak ada tulisan setengah jadi dan tidak ada yang ' +
        'menunggu terlalu lama. Coba keempat aturan giliran!',
    },
  ],

  hints: [
    'Jalankan dengan Tanpa Aturan terlebih dahulu. Perhatikan apa yang terjadi ketika Pembaca melihat papan saat Penulis sedang mengubah isinya.',
    'Beberapa Pembaca boleh membaca bersamaan, tetapi Penulis harus bekerja sendiri. Aturan giliran harus mengatur keduanya agar tidak saling mengganggu.',
    'Jika Pembaca selalu didahulukan dan terus berdatangan, Penulis bisa menunggu terlalu lama. Perhatikan apakah Penulis akhirnya mendapat giliran.',
    'Coba ketiga aturan giliran dengan seed yang sama. Bandingkan waktu tunggu Pembaca dan Penulis. Aturan mana yang membuat keduanya mendapat kesempatan?',
  ],

  concepts: ['Readers-Writers', 'Starvation', 'Aturan Giliran', 'FIFO'],

  explanation: {
    fail: 'Papan belum aman. Ada dua kemungkinan masalah. Pertama, Pembaca melihat papan saat Penulis belum selesai memperbarui isinya. Kedua, salah satu pihak menunggu terlalu lama karena pihak lain terus didahulukan. Kondisi ini disebut starvation. Periksa aturan giliran yang digunakan.',

    pass: 'Papan aman! Beberapa Pembaca boleh membaca bersamaan karena tidak mengubah isi papan, sedangkan Penulis harus mendapat akses eksklusif untuk memperbarui isinya. Pembaca Duluan (Reader Priority) mendahulukan Pembaca, tetapi Penulis bisa menunggu terlalu lama. Penulis Duluan (Writer Priority) mendahulukan Penulis, tetapi Pembaca bisa menunggu lama. Adil (FIFO) memberikan giliran sesuai urutan kedatangan agar keduanya mendapat kesempatan.',
  },

  resultTitle: {
    pass: 'Papan Pengumuman Aman!',
    fail: 'Waduh, Papan Bermasalah!',
  },
};
