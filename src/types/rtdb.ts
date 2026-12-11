export type UserRole = 'admin' | 'pendamping';

export type UserApprovalStatus = 'pending' | 'active' | 'rejected';

export interface UserRecord {
  uid: string;
  email?: string;
  namaLengkap: string;
  role: UserRole;
  status: UserApprovalStatus;
  inviteId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface RegistrationRequestRecord {
  uid: string;
  email: string;
  namaLengkap: string;
  createdAt: number;
}

export interface StaffInviteRecord {
  email: string;
  namaLengkap: string;
  role: UserRole;
  createdByUid: string;
  createdAt: number;
}

export interface SantriRecord {
  nama: string;
  kelas: string;
  createdByUid?: string;
  createdAt?: number;
  updatedAt?: number;
}

export type DispensasiStatus = 'menunggu' | 'diizinkan' | 'kembali' | 'ditolak';

export type JenisAlasan =
  | 'Sakit'
  | 'Sakit pulang'
  | 'Baju putih'
  | 'Celana biru'
  | 'Baju + Celana biru'
  | 'Baju hijau'
  | 'Celana hijau'
  | 'Baju + Celana hijau'
  | 'Baju Pramuka'
  | 'Celana Pramuka'
  | 'Baju + Celana pramuka'
  | 'Lainnya';

export const JENIS_ALASAN_LIST: JenisAlasan[] = [
  'Sakit',
  'Sakit pulang',
  'Baju putih',
  'Celana biru',
  'Baju + Celana biru',
  'Baju hijau',
  'Celana hijau',
  'Baju + Celana hijau',
  'Baju Pramuka',
  'Celana Pramuka',
  'Baju + Celana pramuka',
  'Lainnya',
];

export const SERAGAM_ALASAN_LIST: JenisAlasan[] = [
  'Baju putih',
  'Celana biru',
  'Baju + Celana biru',
  'Baju hijau',
  'Celana hijau',
  'Baju + Celana hijau',
  'Baju Pramuka',
  'Celana Pramuka',
  'Baju + Celana pramuka',
];

export type KondisiSeragam =
  | 'Rusak'
  | 'Sedang proses jahit'
  | 'Basah'
  | 'Hilang';

export const KONDISI_SERAGAM_LIST: KondisiSeragam[] = [
  'Rusak',
  'Sedang proses jahit',
  'Basah',
  'Hilang',
];

export interface DispensasiRecord {
  nomorSurat?: string;
  santriId: string;
  namaSantri: string;
  kelas: string;
  hariJam: string;
  tanggalKeluar: string;
  jenisAlasan: JenisAlasan;
  kondisiSeragam?: KondisiSeragam;
  keteranganManual?: string;
  // Optional legacy fields
  keperluan?: string;
  tujuan?: string;
  estimasiKembali?: string;
  waktuKembaliAktual?: string;
  status: DispensasiStatus;
  pendampingUid?: string;
  pendampingUsername?: string;
  pendampingNama: string;
  disetujuiOleh?: string;
  catatan?: string;
  createdAt: number;
  updatedAt: number;
}

export interface AuthSession {
  uid: string;
  email: string;
  namaLengkap: string;
  role: UserRole;
  loggedInAt: number;
}
