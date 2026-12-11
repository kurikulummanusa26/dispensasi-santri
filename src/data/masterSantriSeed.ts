import { SantriRecord } from '../types/rtdb';

export const KELAS_LIST = [
  'VII A',
  'VII B',
  'VII C',
  'VIII A',
  'VIII B',
  'VIII C',
  'IX A',
  'IX B',
  'IX C',
  'X IPA',
  'X IPS',
  'XI IPA',
  'XI IPS',
  'XII IPA',
  'XII IPS',
  'Takhassus Kitab',
  'Tahfidz Putra',
  'Tahfidz Putri',
] as const;

const NAMA_DEPAN_PUTRA = [
  'Ahmad', 'Muhammad', 'Abdul', 'Mochammad', 'Fajar', 'Rizky', 'Ilham', 'Zaki',
  'Hafiz', 'Rayhan', 'Bagus', 'Dimas', 'Fauzan', 'Akbar', 'Luqman', 'Salman',
  'Ihsan', 'Thoriq', 'Wildan', 'Naufal', 'Farhan', 'Daffa', 'Rafi', 'Galih',
  'Haikal', 'Syafiq', 'Zaidan', 'Alvin', 'Yusuf', 'Ibrahim', 'Ismail', 'Haris',
];

const NAMA_BELAKANG_PUTRA = [
  'Fauzi', 'Ramadhan', 'Al-Ghazali', 'Hakim', 'Hidayat', 'Pratama', 'Nugroho', 'Saputra',
  'Mubarok', 'Muttaqin', 'Mansyur', 'Syihab', 'Qomaruddin', 'Abdurrahman', 'Kurniawan', 'Santoso',
  'Maulana', 'Firdaus', 'Zulkarnain', 'Baihaki', 'Syahputra', 'Anshori', 'Wijaya', 'Setiawan',
  'Al-Faruq', 'Nasution', 'Hasyim', 'Asyhari', 'Ridwan', 'Mustofa', 'Khairi', 'Ubaidillah',
];

const NAMA_DEPAN_PUTRI = [
  'Siti', 'Aisyah', 'Fatimah', 'Nurul', 'Zahra', 'Khairunnisa', 'Nabila', 'Salma',
  'Aulia', 'Hana', 'Safira', 'Lutfiah', 'Rizka', 'Amalia', 'Dewi', 'Putri',
  'Rahma', 'Fitria', 'Marwah', 'Salsabila', 'Yasmin', 'Nadia', 'Syifa', 'Ulya',
  'Azizah', 'Humaira', 'Karimah', 'Mawaddah', 'Najwa', 'Qonita', 'Raudhah', 'Zulfa',
];

const NAMA_BELAKANG_PUTRI = [
  'Azzahra', 'Hidayah', 'Rahmawati', 'Kusuma', 'Lestari', 'Anggraini', 'Puspita', 'Fauziah',
  'Mardhiyah', 'Kamilah', 'Nafisah', 'Maghfiroh', 'Sholihah', 'Khoiriyah', 'Aminah', 'Masruroh',
  'Munawaroh', 'Syarifah', 'Permata', 'Wulandari', 'Kartika', 'Hasanatul', 'Zakia', 'Fitriani',
  'Rosyidah', 'Mufidah', 'Latifah', 'Istiqomah', 'Barokah', 'Khotimah', 'Afifah', 'Ningsih',
];

const NAMA_TENGAH = [
  'Nur', 'Al', 'Dwi', 'Tri', 'Adi', 'Eka', 'Putra', 'Putri',
  'Wahyu', 'Budi', 'Arif', 'Rizqi', 'Iman', 'Cahya', 'Surya', 'Agung',
  'Hadi', 'Amin', 'Hasan', 'Husain', 'Kamil', 'Malik', 'Noor', 'Sari',
];

/**
 * Generates 324 unique master santri records distributed evenly across 18 classes
 * (18 santri per class) with strictly { nama, kelas } structure for /DATA_SISWA.
 */
export function buildMasterSantriSeed(): Record<string, SantriRecord> {
  const result: Record<string, SantriRecord> = {};
  const usedNames = new Set<string>();
  let index = 1;

  for (let cIdx = 0; cIdx < KELAS_LIST.length; cIdx++) {
    const kelas = KELAS_LIST[cIdx];
    const isPutriClass = kelas === 'Tahfidz Putri' || cIdx % 3 === 2;

    for (let s = 0; s < 18; s++) {
      const firstList = isPutriClass ? NAMA_DEPAN_PUTRI : NAMA_DEPAN_PUTRA;
      const lastList = isPutriClass ? NAMA_BELAKANG_PUTRI : NAMA_BELAKANG_PUTRA;

      const f = firstList[(cIdx * 7 + s * 3) % firstList.length];
      const m = NAMA_TENGAH[(cIdx * 5 + s * 11) % NAMA_TENGAH.length];
      const l = lastList[(cIdx * 13 + s * 5) % lastList.length];

      let fullName = s % 2 === 0 ? `${f} ${l}` : `${f} ${m} ${l}`;
      if (usedNames.has(fullName)) {
        const altLast = lastList[(cIdx * 17 + s * 7 + 1) % lastList.length];
        fullName = `${f} ${m} ${altLast}`;
      }
      if (usedNames.has(fullName)) {
        fullName = `${f} ${m} ${l} ${String.fromCharCode(65 + (index % 26))}.`;
      }
      usedNames.add(fullName);

      const id = `S_${String(index).padStart(3, '0')}`;
      result[id] = {
        nama: fullName,
        kelas,
      };
      index++;
    }
  }

  return result;
}
