import * as XLSX from 'xlsx';
import { SantriRecord } from '../types/rtdb';

export interface ParsedSantriImport {
  rows: Array<{ id?: string; data: SantriRecord }>;
  skippedCount: number;
  sheetName: string;
}

function normalizeHeader(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function findFieldValue(row: Record<string, unknown>, aliases: string[]): string {
  for (const [rawKey, rawVal] of Object.entries(row)) {
    const norm = normalizeHeader(rawKey);
    if (aliases.some((alias) => norm === alias || norm.includes(alias))) {
      if (rawVal !== null && rawVal !== undefined) {
        return String(rawVal).trim();
      }
    }
  }
  return '';
}

export async function parseSantriExcelFile(file: File): Promise<ParsedSantriImport> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('File Excel tidak memiliki sheet yang dapat dibaca.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
  });

  if (jsonRows.length === 0) {
    throw new Error('Sheet Excel kosong. Pastikan ada baris header (nama, kelas) dan data santri.');
  }

  const rows: Array<{ id?: string; data: SantriRecord }> = [];
  let skippedCount = 0;

  for (const rawRow of jsonRows) {
    const nama = findFieldValue(rawRow, ['namalengkap', 'namasantri', 'namasiswa', 'nama', 'siswa', 'santri']);
    const kelas = findFieldValue(rawRow, ['kelas', 'rombel', 'marhalah', 'tingkat']);
    const customId = findFieldValue(rawRow, ['id', 'nis', 'kode', 'nosantri']);

    if (!nama || !kelas) {
      skippedCount++;
      continue;
    }

    const sanitizedId = customId
      ? customId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100)
      : undefined;

    rows.push({
      ...(sanitizedId ? { id: sanitizedId } : {}),
      data: {
        nama,
        kelas,
      },
    });
  }

  if (rows.length === 0) {
    throw new Error(
      'Tidak ditemukan baris valid. Pastikan kolom Excel memiliki header "nama" dan "kelas".'
    );
  }

  return {
    rows,
    skippedCount,
    sheetName: firstSheetName,
  };
}

export function downloadSantriExcelTemplate(): void {
  const sampleData = [
    { nama: 'Ahmad Fauzan Al-Ghazali', kelas: 'VII A' },
    { nama: 'Siti Aisyah Azzahra', kelas: 'VIII B' },
    { nama: 'Muhammad Rizky Ramadhan', kelas: 'X IPA' },
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleData);
  worksheet['!cols'] = [{ wch: 32 }, { wch: 16 }];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'DATA_SISWA');
  XLSX.writeFile(workbook, 'template_data_santri_ppns.xlsx');
}
