export interface Preset {
  id: string;
  label: string;
  description: string;
  text: string;
}

export const PRESETS: Preset[] = [
  {
    id: "casual",
    label: "Casual request",
    description: "Casual Indonesian Request",
    text: "Halo, tolong bantu saya bikin caption Instagram yang menarik untuk promo kopi susu kami. Jangan terlalu panjang, maksimal 2 kalimat, dan sertakan 3 pilihan hashtag. Terima kasih banyak!",
  },
  {
    id: "coding",
    label: "Coding task",
    description: "Long Coding Instruction",
    text: "Tolong buatkan fungsi TypeScript untuk memvalidasi alamat email. Fungsi harus mengembalikan true jika valid dan false jika tidak valid. Jangan gunakan library eksternal, cukup regex. Tulis juga unit test untuk kasus email valid, tidak valid, dan input kosong. Pastikan kode dapat berjalan di Node.js 20.",
  },
  {
    id: "email",
    label: "Verbose email",
    description: "Verbose Email Draft",
    text: "Selamat pagi Bapak Budi, saya harap Anda baik-baik saja. Saya menulis email ini untuk menanyakan: apakah Anda bisa menghadiri rapat tim pada hari Jumat pukul 10.00 pagi? Mohon konfirmasi kehadiran Anda sebelum hari Kamis. Terima kasih banyak atas perhatian dan kerja samanya.",
  },
];
