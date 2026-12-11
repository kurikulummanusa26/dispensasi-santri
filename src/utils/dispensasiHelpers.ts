import {
  ArrowUpRight,
  CheckCircle2,
  Clock,
  XCircle,
} from 'lucide-react';
import React from 'react';
import {
  DispensasiRecord,
  DispensasiStatus,
  JENIS_ALASAN_LIST,
  JenisAlasan,
  SERAGAM_ALASAN_LIST,
  UserRecord,
} from '../types/rtdb';

export function isSeragamAlasan(alasan: JenisAlasan | string): boolean {
  return SERAGAM_ALASAN_LIST.includes(alasan as JenisAlasan);
}

export function isSakitAlasan(alasan: JenisAlasan | string): boolean {
  return alasan === 'Sakit' || alasan === 'Sakit pulang';
}

export function resolveJenisAlasan(item: DispensasiRecord): JenisAlasan {
  if (item.jenisAlasan && JENIS_ALASAN_LIST.includes(item.jenisAlasan)) {
    return item.jenisAlasan;
  }
  const text = `${item.keperluan || ''} ${item.keteranganManual || ''}`.toLowerCase();
  if (text.includes('pulang')) return 'Sakit pulang';
  if (text.includes('sakit')) return 'Sakit';
  if (text.includes('baju + celana biru')) return 'Baju + Celana biru';
  if (text.includes('baju + celana hijau')) return 'Baju + Celana hijau';
  if (text.includes('baju + celana pramuka')) return 'Baju + Celana pramuka';
  if (text.includes('baju putih')) return 'Baju putih';
  if (text.includes('celana biru')) return 'Celana biru';
  if (text.includes('baju hijau')) return 'Baju hijau';
  if (text.includes('celana hijau')) return 'Celana hijau';
  if (text.includes('baju pramuka')) return 'Baju Pramuka';
  if (text.includes('celana pramuka')) return 'Celana Pramuka';
  return 'Lainnya';
}

/**
 * Menghasilkan format Hari & Jam otomatis dalam zona waktu lokal Indonesia (tanpa label GMT+7)
 */
export function getNowGmt7Display(date: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return formatter.format(date).replace(/\./g, ':');
}

/**
 * Menghasilkan string YYYY-MM-DDTHH:mm dalam zona waktu Asia/Jakarta
 */
export function getNowGmt7DateTimeLocal(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const map: Record<string, string> = {};
  parts.forEach((p) => {
    map[p.type] = p.value;
  });
  const hour = map.hour === '24' ? '00' : map.hour;
  return `${map.year}-${map.month}-${map.day}T${hour}:${map.minute}`;
}

/**
 * Menghasilkan Nomor Surat berupa angka murni (contoh: 20261117001, 20261117002)
 */
export function generateNumericSuratNumber(
  existingMap: Record<string, DispensasiRecord>,
  date: Date = new Date()
): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const map: Record<string, string> = {};
  parts.forEach((p) => {
    map[p.type] = p.value;
  });
  const datePrefix = `${map.year}${map.month}${map.day}`;

  let maxSeq = 0;
  for (const [key, item] of Object.entries(existingMap)) {
    const candidate = item.nomorSurat || key;
    if (/^\d+$/.test(candidate) && candidate.startsWith(datePrefix)) {
      const suffix = parseInt(candidate.slice(datePrefix.length), 10);
      if (!Number.isNaN(suffix) && suffix > maxSeq) {
        maxSeq = suffix;
      }
    }
  }

  return `${datePrefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

/**
 * Mengambil nama lengkap pendamping (prioritas: item.pendampingNama -> lookup /users -> fallback)
 */
export function resolvePendampingNama(
  item: DispensasiRecord,
  usersMap?: Record<string, UserRecord>
): string {
  if (item.pendampingNama && item.pendampingNama.trim()) {
    return item.pendampingNama.trim();
  }
  if (usersMap && item.pendampingUid && usersMap[item.pendampingUid]?.namaLengkap) {
    return usersMap[item.pendampingUid].namaLengkap.trim();
  }
  return item.pendampingUsername || '-';
}

export function extractDateOnly(dateTimeStr: string): string {
  if (!dateTimeStr) return '';
  return dateTimeStr.slice(0, 10);
}

export function formatReadableDate(isoOrLocal: string): string {
  if (!isoOrLocal) return '-';
  const d = new Date(isoOrLocal);
  if (Number.isNaN(d.getTime())) return isoOrLocal;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

export const STATUS_META: Record<
  DispensasiStatus,
  { label: string; textClass: string; Icon: React.FC<{ className?: string }> }
> = {
  menunggu: {
    label: 'Menunggu',
    textClass: 'text-amber-700',
    Icon: Clock,
  },
  diizinkan: {
    label: 'Diizinkan',
    textClass: 'text-emerald-700',
    Icon: ArrowUpRight,
  },
  kembali: {
    label: 'Kembali',
    textClass: 'text-slate-600',
    Icon: CheckCircle2,
  },
  ditolak: {
    label: 'Ditolak',
    textClass: 'text-red-700',
    Icon: XCircle,
  },
};
