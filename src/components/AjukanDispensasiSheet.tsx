import React, { useMemo, useState } from 'react';
import { Clock, RefreshCw, X } from 'lucide-react';
import { supabaseService } from '../services/supabaseService';
import {
  AuthSession,
  DispensasiRecord,
  JENIS_ALASAN_LIST,
  JenisAlasan,
  KONDISI_SERAGAM_LIST,
  KondisiSeragam,
  SantriRecord,
} from '../types/rtdb';
import {
  generateNumericSuratNumber,
  getNowGmt7DateTimeLocal,
  getNowGmt7Display,
  isSeragamAlasan,
} from '../utils/dispensasiHelpers';

interface AjukanDispensasiSheetProps {
  isOpen: boolean;
  onClose: () => void;
  session: AuthSession;
  santriMap: Record<string, SantriRecord>;
  dispensasiMap: Record<string, DispensasiRecord>;
  preselectedSantriId?: string | null;
}

export const AjukanDispensasiSheet: React.FC<AjukanDispensasiSheetProps> = ({
  isOpen,
  onClose,
  session,
  santriMap,
  dispensasiMap,
  preselectedSantriId,
}) => {
  const [selectedKelas, setSelectedKelas] = useState<string>('');
  const [selectedSantriId, setSelectedSantriId] = useState<string>('');
  const [hariJam, setHariJam] = useState<string>(() => getNowGmt7Display());
  const [tanggalKeluar, setTanggalKeluar] = useState<string>(() => getNowGmt7DateTimeLocal());
  const [jenisAlasan, setJenisAlasan] = useState<JenisAlasan>('Sakit');
  const [kondisiSeragam, setKondisiSeragam] = useState<KondisiSeragam>('Rusak');
  const [keteranganManual, setKeteranganManual] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Extract unique classes dynamically from Supabase /santri
  const uniqueKelasList = useMemo(() => {
    const set = new Set<string>();
    Object.values(santriMap).forEach((s) => {
      if (s.kelas && s.kelas.trim()) {
        set.add(s.kelas.trim());
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [santriMap]);

  // Dynamic student list filtered by selectedKelas
  const santriInSelectedKelas = useMemo(() => {
    if (!selectedKelas) return [];
    return Object.entries(santriMap)
      .filter(([, s]) => s.kelas === selectedKelas)
      .sort((a, b) => a[1].nama.localeCompare(b[1].nama, 'id'));
  }, [santriMap, selectedKelas]);

  React.useEffect(() => {
    if (!isOpen) return;
    const now = new Date();
    setHariJam(getNowGmt7Display(now));
    setTanggalKeluar(getNowGmt7DateTimeLocal(now));
    setError(null);

    if (preselectedSantriId && santriMap[preselectedSantriId]) {
      setSelectedKelas(santriMap[preselectedSantriId].kelas);
      setSelectedSantriId(preselectedSantriId);
    }
  }, [isOpen, preselectedSantriId, santriMap]);

  if (!isOpen) return null;

  const showKondisiSeragam = isSeragamAlasan(jenisAlasan);
  const selectedSantri = selectedSantriId ? santriMap[selectedSantriId] : null;

  const handleKelasChange = (kelasValue: string) => {
    setSelectedKelas(kelasValue);
    setSelectedSantriId('');
    setError(null);
  };

  const handleRefreshClock = () => {
    const now = new Date();
    setHariJam(getNowGmt7Display(now));
    setTanggalKeluar(getNowGmt7DateTimeLocal(now));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedKelas) {
      setError('Silakan pilih kelas terlebih dahulu.');
      return;
    }
    if (!selectedSantriId || !selectedSantri) {
      setError('Silakan pilih nama santri sesuai kelas.');
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const nomorSurat = generateNumericSuratNumber(dispensasiMap);
      const pendampingNama = session.namaLengkap.trim() || session.email;

      await supabaseService.createDispensasi({
        nomorSurat,
        santriId: selectedSantriId,
        namaSantri: selectedSantri.nama,
        kelas: selectedSantri.kelas,
        hariJam,
        tanggalKeluar,
        jenisAlasan,
        ...(showKondisiSeragam ? { kondisiSeragam } : {}),
        ...(keteranganManual.trim() ? { keteranganManual: keteranganManual.trim() } : {}),
        status: session.role === 'admin' ? 'diizinkan' : 'menunggu',
        pendampingUid: session.uid,
        pendampingNama,
      });

      setSelectedSantriId('');
      setKeteranganManual('');
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menyimpan data dispensasi ke Supabase.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ajukan-sheet-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
        <div className="pt-2.5 sm:hidden">
          <div className="mx-auto h-1.5 w-10 rounded-full bg-slate-300" />
        </div>

        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 id="ajukan-sheet-title" className="font-display text-base font-bold text-slate-900">
              Form Pengajuan Dispensasi Santri
            </h2>
            <p className="text-[11px] text-slate-500">
              Pendamping: {session.namaLengkap}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
            aria-label="Tutup form"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* 1. Pilih Kelas */}
          <div>
            <label htmlFor="disp-select-kelas" className="block text-xs font-medium text-slate-700">
              1. Pilih Kelas <span className="text-red-600">*</span>
            </label>
            <select
              id="disp-select-kelas"
              required
              value={selectedKelas}
              onChange={(e) => handleKelasChange(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
            >
              <option value="">
                {uniqueKelasList.length === 0
                  ? '-- Data siswa masih kosong (import Excel di menu Admin) --'
                  : `-- Pilih Kelas (${uniqueKelasList.length} kelas tersedia) --`}
              </option>
              {uniqueKelasList.map((kelas) => (
                <option key={kelas} value={kelas}>
                  {kelas}
                </option>
              ))}
            </select>
          </div>

          {/* 2. Pilih Nama Siswa */}
          <div>
            <label htmlFor="disp-select-siswa" className="block text-xs font-medium text-slate-700">
              2. Pilih Nama Siswa <span className="text-red-600">*</span>
            </label>
            <select
              id="disp-select-siswa"
              required
              disabled={!selectedKelas}
              value={selectedSantriId}
              onChange={(e) => setSelectedSantriId(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 disabled:bg-slate-100 disabled:text-slate-400 focus:border-emerald-700 focus:outline-none"
            >
              <option value="">
                {!selectedKelas
                  ? '-- Pilih kelas terlebih dahulu --'
                  : `-- Pilih Nama Siswa (${santriInSelectedKelas.length} santri di ${selectedKelas}) --`}
              </option>
              {santriInSelectedKelas.map(([id, s]) => (
                <option key={id} value={id}>
                  {s.nama}
                </option>
              ))}
            </select>
          </div>

          {/* 3. Hari & Jam (tanpa label GMT+7) */}
          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="disp-hari-jam" className="block text-xs font-medium text-slate-700">
                3. Hari & Jam
              </label>
              <button
                type="button"
                onClick={handleRefreshClock}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 hover:underline"
              >
                <RefreshCw className="h-3 w-3" />
                Perbarui Waktu
              </button>
            </div>
            <div className="relative mt-1.5">
              <Clock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="disp-hari-jam"
                type="text"
                readOnly
                value={hariJam}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 font-mono text-xs text-slate-800 focus:outline-none"
              />
            </div>
          </div>

          {/* 4. Pilihan Jenis Alasan */}
          <div>
            <label htmlFor="disp-jenis-alasan" className="block text-xs font-medium text-slate-700">
              4. Pilihan Jenis Alasan <span className="text-red-600">*</span>
            </label>
            <select
              id="disp-jenis-alasan"
              required
              value={jenisAlasan}
              onChange={(e) => setJenisAlasan(e.target.value as JenisAlasan)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
            >
              {JENIS_ALASAN_LIST.map((reason) => (
                <option key={reason} value={reason}>
                  {reason}
                </option>
              ))}
            </select>
          </div>

          {/* 5. Kondisi Seragam (Kondisional) */}
          {showKondisiSeragam && (
            <div>
              <label htmlFor="disp-kondisi-seragam" className="block text-xs font-medium text-slate-700">
                5. Kondisi Seragam ({jenisAlasan}) <span className="text-red-600">*</span>
              </label>
              <select
                id="disp-kondisi-seragam"
                required
                value={kondisiSeragam}
                onChange={(e) => setKondisiSeragam(e.target.value as KondisiSeragam)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-emerald-200 bg-emerald-50/40 px-3 text-xs font-medium text-slate-900 focus:border-emerald-700 focus:outline-none"
              >
                {KONDISI_SERAGAM_LIST.map((kondisi) => (
                  <option key={kondisi} value={kondisi}>
                    {kondisi}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* 6. Keterangan Manual */}
          <div>
            <label htmlFor="disp-keterangan" className="block text-xs font-medium text-slate-700">
              {showKondisiSeragam ? '6.' : '5.'} Keterangan Manual (Catatan Tambahan)
            </label>
            <textarea
              id="disp-keterangan"
              rows={3}
              value={keteranganManual}
              onChange={(e) => setKeteranganManual(e.target.value)}
              placeholder="Tuliskan catatan tambahan atau informasi lainnya..."
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </p>
          )}

          <div className="flex items-center gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] flex-1 rounded-xl border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[48px] flex-[2] rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan Pengajuan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
