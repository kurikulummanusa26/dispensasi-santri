import React, { useMemo, useState } from 'react';
import { Printer, Search } from 'lucide-react';
import {
  DispensasiRecord,
  JENIS_ALASAN_LIST,
  JenisAlasan,
  UserRecord,
} from '../types/rtdb';
import {
  resolveJenisAlasan,
  resolvePendampingNama,
  STATUS_META,
} from '../utils/dispensasiHelpers';

interface ThumbnailFeedViewProps {
  usersMap?: Record<string, UserRecord>;
  dispensasiMap: Record<string, DispensasiRecord>;
  onPrintStruk: (target: { id: string; item: DispensasiRecord }) => void;
  onOpenNewForm: () => void;
}

export const ThumbnailFeedView: React.FC<ThumbnailFeedViewProps> = ({
  usersMap,
  dispensasiMap,
  onPrintStruk,
  onOpenNewForm,
}) => {
  const [search, setSearch] = useState('');
  const [alasanFilter, setAlasanFilter] = useState<'semua' | JenisAlasan>('semua');

  const entries = useMemo(() => {
    return Object.entries(dispensasiMap).sort(
      (a, b) => (b[1].createdAt || 0) - (a[1].createdAt || 0)
    );
  }, [dispensasiMap]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter(([id, item]) => {
      const reason = resolveJenisAlasan(item);
      if (alasanFilter !== 'semua' && reason !== alasanFilter) return false;
      if (!q) return true;
      return (
        item.namaSantri.toLowerCase().includes(q) ||
        item.kelas.toLowerCase().includes(q) ||
        reason.toLowerCase().includes(q) ||
        (item.kondisiSeragam || '').toLowerCase().includes(q) ||
        (item.keteranganManual || '').toLowerCase().includes(q) ||
        (item.nomorSurat || '').toLowerCase().includes(q) ||
        id.toLowerCase().includes(q)
      );
    });
  }, [entries, search, alasanFilter]);

  return (
    <div className="space-y-4">
      {/* Search & Reason Filter */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kartu struk (nama santri, kelas, jenis alasan, ID)..."
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setAlasanFilter('semua')}
            className={`min-h-[38px] rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              alasanFilter === 'semua'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Semua
          </button>
          {JENIS_ALASAN_LIST.map((reason) => (
            <button
              key={reason}
              type="button"
              onClick={() => setAlasanFilter(reason)}
              className={`min-h-[38px] rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                alasanFilter === reason
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {reason}
            </button>
          ))}
        </div>
      </div>

      {/* Visual Receipt Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center">
          <p className="text-sm font-semibold text-slate-900">
            Belum ada kartu struk dispensasi
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Pengajuan yang tersimpan akan tampil sebagai kartu struk di sini.
          </p>
          <button
            type="button"
            onClick={onOpenNewForm}
            className="mt-4 min-h-[44px] rounded-xl bg-emerald-700 px-5 text-xs font-medium text-white hover:bg-emerald-800"
          >
            Ajukan Dispensasi Baru
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map(([id, item]) => {
            const meta = STATUS_META[item.status];
            const StatusIcon = meta.Icon;
            const reason = resolveJenisAlasan(item);

            return (
              <article
                key={id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300"
              >
                <div>
                  {/* Receipt Header */}
                  <div className="flex items-start justify-between gap-2 border-b border-dashed border-slate-300 pb-3.5">
                    <div>
                      <p className="font-display text-xs font-bold uppercase tracking-wide text-slate-900">
                        PP Nurus Salam
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] text-slate-500 tabular-nums">
                        No. {item.nomorSurat || id}
                      </p>
                    </div>
                    <span className={`inline-flex items-center gap-1 text-xs font-semibold ${meta.textClass}`}>
                      <StatusIcon className="h-3.5 w-3.5" />
                      {meta.label}
                    </span>
                  </div>

                  {/* Santri Name & Class */}
                  <div className="mt-3.5">
                    <h3 className="text-sm font-bold text-slate-900 leading-snug">
                      {item.namaSantri}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {item.kelas}
                    </p>
                  </div>

                  {/* Receipt Key-Value Lines */}
                  <dl className="mt-3.5 space-y-2 border-t border-dashed border-slate-200 pt-3.5 text-xs">
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-500 shrink-0">Jenis Alasan</dt>
                      <dd className="text-right font-semibold text-slate-900">{reason}</dd>
                    </div>
                    {item.kondisiSeragam && (
                      <div className="flex justify-between gap-3">
                        <dt className="text-slate-500 shrink-0">Kondisi Seragam</dt>
                        <dd className="text-right font-medium text-amber-700">
                          {item.kondisiSeragam}
                        </dd>
                      </div>
                    )}
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-500 shrink-0">Hari & Jam</dt>
                      <dd className="text-right font-mono text-[11px] text-slate-700 tabular-nums">
                        {item.hariJam || item.tanggalKeluar}
                      </dd>
                    </div>
                    {(item.keteranganManual || item.keperluan) && (
                      <div className="flex justify-between gap-3">
                        <dt className="text-slate-500 shrink-0">Keterangan</dt>
                        <dd className="text-right text-slate-700 line-clamp-2">
                          {item.keteranganManual || item.keperluan}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>

                {/* Receipt Footer Action */}
                <div className="mt-4 flex items-center justify-between gap-3 border-t border-dashed border-slate-300 pt-3.5">
                  <span className="truncate text-[11px] text-slate-500">
                    Oleh: {resolvePendampingNama(item, usersMap)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onPrintStruk({ id, item })}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap shrink-0"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Buka Struk
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
