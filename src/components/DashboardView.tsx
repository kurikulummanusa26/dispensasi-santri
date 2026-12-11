import React, { useMemo, useState } from 'react';
import { ArrowRight, Calendar, Filter, RotateCcw } from 'lucide-react';
import {
  DispensasiRecord,
  JENIS_ALASAN_LIST,
  JenisAlasan,
  SantriRecord,
} from '../types/rtdb';
import {
  extractDateOnly,
  isSakitAlasan,
  isSeragamAlasan,
  resolveJenisAlasan,
  STATUS_META,
} from '../utils/dispensasiHelpers';

interface DashboardViewProps {
  santriMap: Record<string, SantriRecord>;
  dispensasiMap: Record<string, DispensasiRecord>;
  onOpenRiwayat: () => void;
  onOpenNewForm: () => void;
  onPrintStruk: (target: { id: string; item: DispensasiRecord }) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  santriMap,
  dispensasiMap,
  onOpenRiwayat,
  onOpenNewForm,
  onPrintStruk,
}) => {
  const [dateFilter, setDateFilter] = useState<string>('');
  const [kelasFilter, setKelasFilter] = useState<string>('semua');
  const [alasanFilter, setAlasanFilter] = useState<'semua' | JenisAlasan>('semua');

  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    Object.values(santriMap).forEach((s) => {
      if (s.kelas) set.add(s.kelas);
    });
    Object.values(dispensasiMap).forEach((d) => {
      if (d.kelas) set.add(d.kelas);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [santriMap, dispensasiMap]);

  const allEntries = useMemo(() => {
    return Object.entries(dispensasiMap).sort(
      (a, b) => (b[1].createdAt || 0) - (a[1].createdAt || 0)
    );
  }, [dispensasiMap]);

  const filteredEntries = useMemo(() => {
    return allEntries.filter(([, item]) => {
      if (dateFilter && extractDateOnly(item.tanggalKeluar) !== dateFilter) {
        return false;
      }
      if (kelasFilter !== 'semua' && item.kelas !== kelasFilter) {
        return false;
      }
      if (alasanFilter !== 'semua' && resolveJenisAlasan(item) !== alasanFilter) {
        return false;
      }
      return true;
    });
  }, [allEntries, dateFilter, kelasFilter, alasanFilter]);

  const stats = useMemo(() => {
    const byReason: Record<JenisAlasan, number> = {
      Sakit: 0,
      'Sakit pulang': 0,
      'Baju putih': 0,
      'Celana biru': 0,
      'Baju + Celana biru': 0,
      'Baju hijau': 0,
      'Celana hijau': 0,
      'Baju + Celana hijau': 0,
      'Baju Pramuka': 0,
      'Celana Pramuka': 0,
      'Baju + Celana pramuka': 0,
      Lainnya: 0,
    };

    let totalSakit = 0;
    let totalSeragam = 0;
    let totalLainnya = 0;
    let menunggu = 0;
    let diizinkan = 0;
    let kembali = 0;

    for (const [, item] of filteredEntries) {
      const jenis = resolveJenisAlasan(item);
      byReason[jenis]++;

      if (isSakitAlasan(jenis)) totalSakit++;
      else if (isSeragamAlasan(jenis)) totalSeragam++;
      else totalLainnya++;

      if (item.status === 'menunggu') menunggu++;
      else if (item.status === 'diizinkan') diizinkan++;
      else if (item.status === 'kembali') kembali++;
    }

    return {
      total: filteredEntries.length,
      byReason,
      totalSakit,
      totalSeragam,
      totalLainnya,
      menunggu,
      diizinkan,
      kembali,
    };
  }, [filteredEntries]);

  const hasActiveFilter = Boolean(dateFilter || kelasFilter !== 'semua' || alasanFilter !== 'semua');

  const resetFilters = () => {
    setDateFilter('');
    setKelasFilter('semua');
    setAlasanFilter('semua');
  };

  return (
    <div className="space-y-5">
      {/* Filter Controls */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
            <Filter className="h-4 w-4 text-emerald-700" />
            Filter Statistik Dispensasi
          </div>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Filter
            </button>
          )}
        </div>

        <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="dash-date" className="block text-[11px] font-medium text-slate-500">
              Tanggal
            </label>
            <div className="relative mt-1">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="dash-date"
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 font-mono text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="dash-kelas" className="block text-[11px] font-medium text-slate-500">
              Kelas Santri
            </label>
            <select
              id="dash-kelas"
              value={kelasFilter}
              onChange={(e) => setKelasFilter(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
            >
              <option value="semua">Semua Kelas</option>
              {availableClasses.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="dash-alasan" className="block text-[11px] font-medium text-slate-500">
              Jenis Alasan
            </label>
            <select
              id="dash-alasan"
              value={alasanFilter}
              onChange={(e) => setAlasanFilter(e.target.value as 'semua' | JenisAlasan)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
            >
              <option value="semua">Semua Jenis Alasan</option>
              {JENIS_ALASAN_LIST.map((j) => (
                <option key={j} value={j}>
                  {j}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Top Stat Cards */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Total Pengajuan</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums sm:text-3xl">
            {stats.total}
          </p>
          <p className="mt-1.5 text-[11px] text-slate-500 tabular-nums">
            {stats.diizinkan} diizinkan · {stats.menunggu} menunggu
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Sakit & Sakit Pulang</p>
          <p className="mt-2 font-display text-2xl font-bold text-red-700 tabular-nums sm:text-3xl">
            {stats.totalSakit}
          </p>
          <p className="mt-1.5 text-[11px] text-slate-500 tabular-nums">
            {stats.total > 0 ? Math.round((stats.totalSakit / stats.total) * 100) : 0}% dari total
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Seragam (Baju / Celana)</p>
          <p className="mt-2 font-display text-2xl font-bold text-amber-700 tabular-nums sm:text-3xl">
            {stats.totalSeragam}
          </p>
          <p className="mt-1.5 text-[11px] text-slate-500 tabular-nums">
            {stats.total > 0 ? Math.round((stats.totalSeragam / stats.total) * 100) : 0}% dari total
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Lainnya & Selesai</p>
          <p className="mt-2 font-display text-2xl font-bold text-emerald-700 tabular-nums sm:text-3xl">
            {stats.totalLainnya}
          </p>
          <p className="mt-1.5 text-[11px] text-slate-500 tabular-nums">
            {stats.kembali} sudah kembali
          </p>
        </div>
      </section>

      {/* Two-Column Breakdown & Recent Activity */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Breakdown by 9 Reason Categories */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <h2 className="font-display text-sm font-bold text-slate-900">
            Rincian per Jenis Alasan
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Distribusi pengajuan dispensasi santri
          </p>

          <div className="mt-4 space-y-3">
            {JENIS_ALASAN_LIST.map((reason) => {
              const count = stats.byReason[reason];
              const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
              return (
                <div key={reason}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{reason}</span>
                    <span className="font-mono text-slate-900 tabular-nums">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-emerald-700 transition-all duration-200"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Recent Filtered Dispensasi */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">
                Pengajuan Terbaru
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                Menampilkan {Math.min(6, filteredEntries.length)} dari {filteredEntries.length} data
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenRiwayat}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl px-3 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
            >
              Lihat Riwayat
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {filteredEntries.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-200 px-4 py-10 text-center">
              <p className="text-xs font-medium text-slate-800">
                Belum ada pengajuan pada filter ini
              </p>
              <button
                type="button"
                onClick={onOpenNewForm}
                className="mt-3 min-h-[44px] rounded-xl bg-emerald-700 px-4 text-xs font-medium text-white hover:bg-emerald-800"
              >
                Ajukan Dispensasi Baru
              </button>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {filteredEntries.slice(0, 6).map(([id, item]) => {
                const meta = STATUS_META[item.status];
                const StatusIcon = meta.Icon;
                const reason = resolveJenisAlasan(item);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onPrintStruk({ id, item })}
                    className="flex min-h-[56px] w-full items-center justify-between gap-3 py-3 text-left hover:bg-slate-50/80 rounded-lg px-2 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900">
                        {item.namaSantri}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500">
                        {item.kelas} · {reason}
                        {item.kondisiSeragam ? ` (${item.kondisiSeragam})` : ''}
                        {item.keteranganManual ? ` · ${item.keteranganManual}` : ''}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className={`inline-flex items-center gap-1 text-[11px] font-medium ${meta.textClass}`}>
                        <StatusIcon className="h-3.5 w-3.5" />
                        {meta.label}
                      </span>
                      <p className="mt-0.5 font-mono text-[10px] text-slate-400 tabular-nums">
                        {item.hariJam || item.tanggalKeluar}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
