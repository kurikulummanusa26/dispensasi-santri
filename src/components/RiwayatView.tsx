import React, { useMemo, useState } from 'react';
import { Check, Printer, RotateCcw, Search, Trash2, X } from 'lucide-react';
import { supabaseService } from '../services/supabaseService';
import {
  AuthSession,
  DispensasiRecord,
  DispensasiStatus,
  UserRecord,
} from '../types/rtdb';
import {
  getNowGmt7Display,
  resolveJenisAlasan,
  resolvePendampingNama,
  STATUS_META,
} from '../utils/dispensasiHelpers';

interface RiwayatViewProps {
  session: AuthSession;
  usersMap?: Record<string, UserRecord>;
  dispensasiMap: Record<string, DispensasiRecord>;
  onPrintStruk: (target: { id: string; item: DispensasiRecord }) => void;
  onOpenNewForm: () => void;
}

type StatusFilter = 'semua' | DispensasiStatus;

export const RiwayatView: React.FC<RiwayatViewProps> = ({
  session,
  usersMap,
  dispensasiMap,
  onPrintStruk,
  onOpenNewForm,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('semua');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const entries = useMemo(() => {
    return Object.entries(dispensasiMap).sort(
      (a, b) => (b[1].createdAt || 0) - (a[1].createdAt || 0)
    );
  }, [dispensasiMap]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter(([id, item]) => {
      if (statusFilter !== 'semua' && item.status !== statusFilter) return false;
      if (!q) return true;
      const reason = resolveJenisAlasan(item).toLowerCase();
      return (
        item.namaSantri.toLowerCase().includes(q) ||
        item.kelas.toLowerCase().includes(q) ||
        reason.includes(q) ||
        (item.kondisiSeragam || '').toLowerCase().includes(q) ||
        (item.keteranganManual || '').toLowerCase().includes(q) ||
        (item.keperluan || '').toLowerCase().includes(q) ||
        (item.nomorSurat || '').toLowerCase().includes(q) ||
        id.toLowerCase().includes(q)
      );
    });
  }, [entries, search, statusFilter]);

  const handleUpdateStatus = async (id: string, nextStatus: DispensasiStatus) => {
    await supabaseService.updateDispensasiStatus(id, {
      status: nextStatus,
      ...(nextStatus === 'diizinkan' || nextStatus === 'ditolak'
        ? { disetujuiOleh: session.namaLengkap }
        : {}),
      ...(nextStatus === 'kembali' ? { waktuKembaliAktual: getNowGmt7Display() } : {}),
    });
  };

  const handleDeleteRiwayat = async (id: string) => {
    await supabaseService.deleteDispensasi(id);
    setConfirmDeleteId(null);
  };

  return (
    <div className="space-y-4">
      {/* Search + Segmented Filter */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari riwayat (nama santri, kelas, jenis alasan, kondisi, catatan)..."
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
          {(
            [
              { id: 'semua', label: 'Semua' },
              { id: 'menunggu', label: 'Menunggu' },
              { id: 'diizinkan', label: 'Diizinkan' },
              { id: 'kembali', label: 'Kembali' },
              { id: 'ditolak', label: 'Ditolak' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[38px] flex-1 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center">
          <p className="text-sm font-semibold text-slate-900">
            {entries.length === 0
              ? 'Belum ada log surat dispensasi'
              : 'Riwayat surat tidak ditemukan'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {entries.length === 0
              ? 'Gunakan tombol (+) untuk mengajukan dispensasi santri baru.'
              : 'Coba kata kunci atau status filter lainnya.'}
          </p>
          {entries.length === 0 && (
            <button
              type="button"
              onClick={onOpenNewForm}
              className="mt-4 min-h-[44px] rounded-xl bg-emerald-700 px-5 text-xs font-medium text-white hover:bg-emerald-800"
            >
              Ajukan Dispensasi Baru
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Mobile Touch Cards (< md) */}
          <div className="space-y-3 md:hidden">
            {filtered.map(([id, item]) => {
              const meta = STATUS_META[item.status];
              const StatusIcon = meta.Icon;
              const alasan = resolveJenisAlasan(item);
              const isConfirming = confirmDeleteId === id;

              return (
                <article
                  key={id}
                  className="rounded-2xl border border-slate-200 bg-white p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-bold text-slate-900">
                        {item.namaSantri}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                        {item.kelas} · No. <span className="font-mono">{item.nomorSurat || id}</span>
                      </p>
                    </div>
                    <span className={`inline-flex shrink-0 items-center gap-1 text-xs font-semibold ${meta.textClass}`}>
                      <StatusIcon className="h-3.5 w-3.5" />
                      {meta.label}
                    </span>
                  </div>

                  <div className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-700">
                    <p>
                      <span className="text-slate-500">Alasan:</span>{' '}
                      <span className="font-semibold text-slate-900">{alasan}</span>
                      {item.kondisiSeragam && ` · Kondisi: ${item.kondisiSeragam}`}
                    </p>
                    {(item.keteranganManual || item.keperluan) && (
                      <p>
                        <span className="text-slate-500">Catatan:</span>{' '}
                        {item.keteranganManual || item.keperluan}
                      </p>
                    )}
                    <p className="text-[11px] text-slate-500">
                      Pendamping: <span className="font-medium text-slate-700">{resolvePendampingNama(item, usersMap)}</span>
                    </p>
                    <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                      {item.hariJam || item.tanggalKeluar}
                    </p>
                  </div>

                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <div className="flex items-center gap-2">
                      {session.role === 'admin' && item.status === 'menunggu' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(id, 'diizinkan')}
                            className="min-h-[40px] rounded-xl bg-emerald-700 px-3 text-xs font-medium text-white"
                          >
                            Setujui
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(id, 'ditolak')}
                            className="min-h-[40px] rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-medium text-red-700"
                          >
                            Tolak
                          </button>
                        </>
                      )}
                      {item.status === 'diizinkan' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateStatus(id, 'kembali')}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Kembali
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onPrintStruk({ id, item })}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Printer className="h-4 w-4" />
                        Cetak Struk
                      </button>

                      {(session.role === 'admin' || item.pendampingUid === session.uid) &&
                        (isConfirming ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDeleteRiwayat(id)}
                              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-red-600 text-white"
                              aria-label="Konfirmasi hapus riwayat"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600"
                              aria-label="Batal hapus"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(id)}
                            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                            aria-label={`Hapus riwayat ${item.namaSantri}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        ))}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Desktop Table (>= md) */}
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white md:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="px-4 py-3 font-semibold">Santri & Kelas</th>
                    <th className="px-4 py-3 font-semibold">Alasan & Kondisi</th>
                    <th className="px-4 py-3 font-semibold">Hari & Jam</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filtered.map(([id, item]) => {
                    const meta = STATUS_META[item.status];
                    const StatusIcon = meta.Icon;
                    const alasan = resolveJenisAlasan(item);
                    const isConfirming = confirmDeleteId === id;

                    return (
                      <tr key={id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3.5 align-top">
                          <p className="font-semibold text-slate-900">{item.namaSantri}</p>
                          <p className="mt-0.5 text-slate-500 tabular-nums">
                            {item.kelas} · No. <span className="font-mono">{item.nomorSurat || id}</span>
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {resolvePendampingNama(item, usersMap)}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <p className="font-medium text-slate-900">
                            {alasan}
                            {item.kondisiSeragam ? ` (${item.kondisiSeragam})` : ''}
                          </p>
                          {(item.keteranganManual || item.keperluan) && (
                            <p className="mt-0.5 text-slate-500">
                              {item.keteranganManual || item.keperluan}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 align-top font-mono text-[11px] text-slate-600 tabular-nums">
                          <div>{item.hariJam || item.tanggalKeluar}</div>
                          {item.waktuKembaliAktual && (
                            <div className="mt-0.5 text-emerald-700">
                              Kembali: {item.waktuKembaliAktual}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <span className={`inline-flex items-center gap-1 font-medium ${meta.textClass}`}>
                            <StatusIcon className="h-3.5 w-3.5" />
                            {meta.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 align-top text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {session.role === 'admin' && item.status === 'menunggu' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleUpdateStatus(id, 'diizinkan')}
                                  className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100"
                                >
                                  Setujui
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleUpdateStatus(id, 'ditolak')}
                                  className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-medium text-red-700 hover:bg-red-100"
                                >
                                  Tolak
                                </button>
                              </>
                            )}
                            {item.status === 'diizinkan' && (
                              <button
                                type="button"
                                onClick={() => handleUpdateStatus(id, 'kembali')}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                              >
                                <RotateCcw className="h-3 w-3" />
                                Kembali
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onPrintStruk({ id, item })}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                            >
                              <Printer className="h-3.5 w-3.5" />
                              Cetak
                            </button>

                            {(session.role === 'admin' || item.pendampingUid === session.uid) &&
                              (isConfirming ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteRiwayat(id)}
                                    className="rounded-lg bg-red-600 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-red-700"
                                  >
                                    Hapus?
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] text-slate-600 hover:bg-slate-50"
                                  >
                                    Batal
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(id)}
                                  className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                                  title="Hapus Data Riwayat"
                                  aria-label="Hapus Data Riwayat"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              ))}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
