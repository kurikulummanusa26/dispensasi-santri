import React, { useEffect, useRef, useState } from 'react';
import { Download, Printer, Share2, X, AlertCircle, CheckCircle2 } from 'lucide-react';
import { DispensasiRecord, UserRecord } from '../types/rtdb';
import {
  downloadThermalReceiptPng,
  generateThermalReceiptPng,
  isWebShareFilesSupported,
  shareThermalReceipt,
} from '../utils/thermalReceiptGenerator';
import { ThermalReceiptLayout } from './ThermalReceiptLayout';

interface StrukPrintModalProps {
  target: { id: string; item: DispensasiRecord } | null;
  usersMap?: Record<string, UserRecord>;
  onClose: () => void;
}

export const StrukPrintModal: React.FC<StrukPrintModalProps> = ({
  target,
  usersMap,
  onClose,
}) => {
  const receiptRef = useRef<HTMLDivElement | null>(null);
  const [processing, setProcessing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'info' | 'error'; text: string } | null>(null);
  const [shareSupported, setShareSupported] = useState(true);

  useEffect(() => {
    setFeedback(null);
    setShareSupported(isWebShareFilesSupported());
  }, [target]);

  if (!target) return null;

  const { id, item } = target;

  const handleShareToThermer = async () => {
    if (!receiptRef.current) return;
    setProcessing(true);
    setFeedback(null);

    try {
      const generated = await generateThermalReceiptPng(
        receiptRef.current,
        item.nomorSurat || id
      );
      const res = await shareThermalReceipt(
        generated.file,
        `Struk Dispensasi - ${item.namaSantri}`,
        `Dispensasi Santri PP Nurus Salam (${item.namaSantri} - ${item.kelas})`
      );

      if (res.status === 'shared') {
        setFeedback({
          type: 'info',
          text: 'Sheet Bagikan berhasil dibuka. Pilih aplikasi Thermer untuk mencetak.',
        });
      } else if (res.status === 'unsupported') {
        setShareSupported(false);
        setFeedback({
          type: 'error',
          text:
            res.error ||
            'Perangkat tidak mendukung Web Share file PNG. Silakan gunakan Unduh Gambar PNG.',
        });
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal membuat gambar PNG struk.',
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleDownloadPng = async () => {
    if (!receiptRef.current) return;
    setProcessing(true);
    setFeedback(null);

    try {
      const generated = await generateThermalReceiptPng(
        receiptRef.current,
        item.nomorSurat || id
      );
      downloadThermalReceiptPng(generated.dataUrl, generated.filename);
      setFeedback({
        type: 'info',
        text: `Gambar PNG (${generated.width}×${generated.height}px) berhasil diunduh.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mengunduh gambar PNG.',
      });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/55 p-0 sm:items-center sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="struk-modal-title"
    >
      <div className="flex max-h-[94vh] w-full max-w-lg flex-col rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
        {/* Grab handle on mobile */}
        <div className="no-print pt-2.5 sm:hidden">
          <div className="mx-auto h-1.5 w-10 rounded-full bg-slate-300" />
        </div>

        <div className="no-print flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 id="struk-modal-title" className="font-display text-sm font-bold text-slate-900">
              Cetak Struk Thermal 58mm
            </h2>
            <p className="text-[11px] text-slate-500 tabular-nums">
              Lebar presisi 384px · Format PNG · Siap Thermer Android
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
            aria-label="Tutup modal struk"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable 384px Receipt Preview Stage */}
        <div className="flex-1 overflow-auto bg-slate-100 p-4 sm:p-6">
          <div className="mx-auto w-fit border border-slate-300 bg-white shadow-sm">
            <ThermalReceiptLayout receiptRef={receiptRef} id={id} item={item} usersMap={usersMap} />
          </div>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`no-print flex items-start gap-2 border-t px-5 py-2.5 text-xs ${
              feedback.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-700'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            {feedback.type === 'error' ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Action Footer: Web Share (Thermer) + Fallback Download PNG + Browser Print */}
        <div className="no-print space-y-2.5 border-t border-slate-200 bg-white p-4">
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              disabled={processing}
              onClick={handleShareToThermer}
              className="min-h-[48px] flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              <Share2 className="h-4 w-4 shrink-0" />
              {processing ? 'Memproses PNG...' : 'Cetak / Bagikan ke Thermer'}
            </button>

            <button
              type="button"
              disabled={processing}
              onClick={handleDownloadPng}
              className={`min-h-[48px] flex-1 inline-flex items-center justify-center gap-2 rounded-xl border px-4 text-xs font-semibold transition-colors disabled:opacity-50 ${
                !shareSupported
                  ? 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800'
                  : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
              }`}
            >
              <Download className="h-4 w-4 shrink-0" />
              Unduh Gambar PNG
            </button>
          </div>

          <div className="flex items-center justify-between pt-0.5">
            <span className="text-[11px] text-slate-500">
              {shareSupported
                ? 'Android: tekan Bagikan lalu pilih aplikasi Thermer.'
                : 'Share file PNG tidak didukung di browser ini — gunakan Unduh Gambar PNG.'}
            </span>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Browser
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
