import React from 'react';
import { DispensasiRecord, UserRecord } from '../types/rtdb';
import {
  resolveJenisAlasan,
  resolvePendampingNama,
  STATUS_META,
} from '../utils/dispensasiHelpers';

interface ThermalReceiptLayoutProps {
  receiptRef: React.RefObject<HTMLDivElement | null>;
  id: string;
  item: DispensasiRecord;
  usersMap?: Record<string, UserRecord>;
}

/**
 * Layout struk kasir vertikal lebar presisi 384px (standar printer thermal 58mm).
 */
export const ThermalReceiptLayout: React.FC<ThermalReceiptLayoutProps> = ({
  receiptRef,
  id,
  item,
  usersMap,
}) => {
  const alasan = resolveJenisAlasan(item);
  const statusLabel = STATUS_META[item.status].label.toUpperCase();
  const catatanTambahan = item.keteranganManual || item.keperluan || '';
  const nomorSurat = item.nomorSurat || (/^\d+$/.test(id) ? id : String(item.createdAt || id));
  const pendampingNama = resolvePendampingNama(item, usersMap);

  return (
    <div
      ref={receiptRef}
      style={{
        width: '384px',
        backgroundColor: '#ffffff',
        color: '#000000',
        fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
        padding: '20px 18px',
        boxSizing: 'border-box',
        lineHeight: 1.45,
      }}
    >
      {/* KOP Pondok Pesantren */}
      <div
        style={{
          textAlign: 'center',
          borderBottom: '2px solid #000000',
          paddingBottom: '12px',
          marginBottom: '12px',
        }}
      >
        <div
          style={{
            fontSize: '18px',
            fontWeight: 700,
            letterSpacing: '0.06em',
            color: '#000000',
          }}
        >
          PP NURUS SALAM
        </div>
        <div
          style={{
            fontSize: '12px',
            fontWeight: 700,
            marginTop: '3px',
            color: '#000000',
          }}
        >
          SURAT DISPENSASI SANTRI
        </div>
        <div
          style={{
            fontSize: '10px',
            marginTop: '2px',
            color: '#000000',
          }}
        >
          Kesiswaan & Keamanan Pondok
        </div>
      </div>

      {/* Nomor Surat (Angka) & Waktu */}
      <div
        style={{
          borderBottom: '1px dashed #000000',
          paddingBottom: '10px',
          marginBottom: '10px',
          fontSize: '11px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
          <span style={{ fontWeight: 700 }}>NO. SURAT</span>
          <span style={{ fontWeight: 700, textAlign: 'right' }}>
            {nomorSurat}
          </span>
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: '8px',
            marginTop: '4px',
          }}
        >
          <span>WAKTU</span>
          <span style={{ textAlign: 'right' }}>{item.hariJam || item.tanggalKeluar}</span>
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: '8px',
            marginTop: '4px',
          }}
        >
          <span>STATUS</span>
          <span style={{ fontWeight: 700 }}>{statusLabel}</span>
        </div>
      </div>

      {/* Data Santri */}
      <div
        style={{
          borderBottom: '1px dashed #000000',
          paddingBottom: '10px',
          marginBottom: '10px',
          fontSize: '12px',
        }}
      >
        <div style={{ fontSize: '10px', fontWeight: 700, marginBottom: '4px' }}>
          DATA SANTRI
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
          <span>NAMA</span>
          <span style={{ fontWeight: 700, textAlign: 'right' }}>{item.namaSantri}</span>
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: '8px',
            marginTop: '3px',
          }}
        >
          <span>KELAS</span>
          <span style={{ fontWeight: 700, textAlign: 'right' }}>{item.kelas}</span>
        </div>
      </div>

      {/* Alasan Bertingkat */}
      <div
        style={{
          borderBottom: '1px dashed #000000',
          paddingBottom: '10px',
          marginBottom: '10px',
          fontSize: '12px',
        }}
      >
        <div style={{ fontSize: '10px', fontWeight: 700, marginBottom: '4px' }}>
          RINCIAN ALASAN
        </div>

        <div style={{ fontWeight: 700, fontSize: '13px' }}>
          1. {alasan}
        </div>

        {item.kondisiSeragam && (
          <div style={{ marginTop: '4px', paddingLeft: '12px', fontSize: '12px', fontWeight: 700 }}>
            Kondisi: {item.kondisiSeragam}
          </div>
        )}

        {catatanTambahan && (
          <div
            style={{
              marginTop: '6px',
              paddingLeft: '12px',
              fontSize: '11px',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            Ket: {catatanTambahan}
          </div>
        )}
      </div>

      {/* Nama Lengkap Pendamping (Tanpa DISETUJUI) */}
      <div style={{ fontSize: '11px', marginBottom: '12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
          <span>PENDAMPING</span>
          <span style={{ fontWeight: 700, textAlign: 'right' }}>
            {pendampingNama}
          </span>
        </div>
        {item.waktuKembaliAktual && (
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: '8px',
              marginTop: '3px',
            }}
          >
            <span>KEMBALI</span>
            <span style={{ textAlign: 'right' }}>{item.waktuKembaliAktual}</span>
          </div>
        )}
      </div>

      {/* Footer Takzir */}
      <div
        style={{
          borderTop: '2px solid #000000',
          paddingTop: '10px',
          textAlign: 'center',
          fontSize: '10px',
        }}
      >
        <div style={{ fontWeight: 700 }}>
          MOHON BAPAK IBU GURU MEMBERIKAN TAKZIR
        </div>
        <div style={{ marginTop: '6px', letterSpacing: '0.14em' }}>
          ================================
        </div>
      </div>
    </div>
  );
};
