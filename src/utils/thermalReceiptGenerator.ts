import html2canvas from 'html2canvas';

export interface GeneratedThermalReceipt {
  blob: Blob;
  dataUrl: string;
  file: File;
  filename: string;
  width: number;
  height: number;
}

/**
 * Mengonversi elemen struk 384px menjadi gambar PNG monokrom tajam
 * menggunakan html2canvas dengan pembersihan warna aman untuk Tailwind v4.
 */
export async function generateThermalReceiptPng(
  element: HTMLElement,
  receiptId: string
): Promise<GeneratedThermalReceipt> {
  const safeId = receiptId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `struk-dispensasi-${safeId}.png`;

  const canvas = await html2canvas(element, {
    backgroundColor: '#ffffff',
    scale: 1,
    width: 384,
    windowWidth: 384,
    useCORS: true,
    logging: false,
    onclone: (clonedDoc, clonedEl) => {
      // Ensure Tailwind v4 root CSS variables using oklch() don't break html2canvas color parser
      clonedDoc.documentElement.style.color = '#000000';
      clonedDoc.documentElement.style.backgroundColor = '#ffffff';
      clonedDoc.body.style.color = '#000000';
      clonedDoc.body.style.backgroundColor = '#ffffff';

      clonedEl.style.width = '384px';
      clonedEl.style.maxWidth = '384px';
      clonedEl.style.backgroundColor = '#ffffff';
      clonedEl.style.color = '#000000';
    },
  });

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Gagal mengonversi canvas struk ke PNG Blob.'));
      },
      'image/png',
      1.0
    );
  });

  const file = new File([blob], filename, { type: 'image/png' });

  return {
    blob,
    dataUrl,
    file,
    filename,
    width: canvas.width,
    height: canvas.height,
  };
}

export function isWebShareFilesSupported(file?: File): boolean {
  if (typeof navigator === 'undefined') return false;
  if (typeof navigator.share !== 'function') return false;
  if (typeof navigator.canShare !== 'function') return false;
  if (file) {
    try {
      return navigator.canShare({ files: [file] });
    } catch {
      return false;
    }
  }
  // Probe with a dummy 1-byte PNG file
  try {
    const probe = new File([''], 'probe.png', { type: 'image/png' });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

export async function shareThermalReceipt(
  file: File,
  title: string,
  text: string
): Promise<{ status: 'shared' | 'aborted' | 'unsupported'; error?: string }> {
  if (!isWebShareFilesSupported(file)) {
    return {
      status: 'unsupported',
      error: 'Perangkat/browser ini tidak mendukung Web Share file PNG. Gunakan tombol Unduh Gambar PNG.',
    };
  }

  try {
    await navigator.share({
      files: [file],
      title,
      text,
    });
    return { status: 'shared' };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { status: 'aborted' };
    }
    return {
      status: 'unsupported',
      error:
        err instanceof Error
          ? err.message
          : 'Gagal membuka sheet Bagikan. Gunakan Unduh Gambar PNG.',
    };
  }
}

export function downloadThermalReceiptPng(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
