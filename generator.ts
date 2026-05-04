/**
 * QST Certificate Generator
 * Renders Fabric.js template data onto a jsPDF document with
 * pixel-perfect placement, QR codes, and ZIP batch export.
 */

import { jsPDF } from 'jspdf';
import { db, storage } from './firebase';
import {
  collection,
  addDoc,
  doc,
  updateDoc,
  getDoc,
  query,
  where,
  getDocs,
  serverTimestamp,
} from 'firebase/firestore';
import { ref, uploadString, getDownloadURL } from 'firebase/storage';

/* ── Types ─────────────────────────────────────────── */
export interface CertificateData {
  candidateName: string;
  courseName: string;
  companyName?: string;
  certificateNo: string;
  issueDate: string;
  validityDate?: string;
  trainerName?: string;
  templateId: string;
}

export interface GenerationResult {
  certId: string;
  pdfBlob: Blob;
  pngDataUrl: string;
  certificateNo: string;
  candidateName: string;
}

/* ── Helpers ────────────────────────────────────────── */

/** Replace all {{placeholder}} tokens in a Fabric JSON string */
function applyDataToFabricJSON(
  fabricJSON: any,
  data: CertificateData,
  qrDataUrl?: string
): any {
  const replacements: Record<string, string> = {
    '{{candidate_name}}':  data.candidateName,
    '{{course_name}}':     data.courseName,
    '{{company_name}}':    data.companyName    || '',
    '{{certificate_no}}':  data.certificateNo,
    '{{issue_date}}':      formatDate(data.issueDate),
    '{{validity_date}}':   data.validityDate   ? formatDate(data.validityDate) : 'Lifetime',
    '{{trainer_name}}':    data.trainerName    || '',
  };

  // Deep-clone then replace text in fabric objects
  const json = JSON.parse(JSON.stringify(fabricJSON));

  json.objects = (json.objects || []).map((obj: any) => {
    if ((obj.type === 'i-text' || obj.type === 'text') && obj.text) {
      let text = obj.text;
      Object.entries(replacements).forEach(([k, v]) => {
        text = text.split(k).join(v);
      });
      obj.text = text;
    }
    // Replace QR code image placeholder
    if (obj.type === 'image' && obj.qrPlaceholder && qrDataUrl) {
      obj.src = qrDataUrl;
    }
    return obj;
  });

  return json;
}

function formatDate(dateStr: string): string {
  try {
    return new Date(dateStr).toLocaleDateString('en-GB', {
      day: '2-digit', month: 'long', year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

/** Generate a QR code data URL pointing to the verification page */
async function generateQRDataUrl(certId: string, baseUrl?: string): Promise<string> {
  const verifyUrl = `${baseUrl || 'https://qst-certificates.vercel.app'}/verify/${certId}`;
  try {
    // Use qrcode library if available
    const QRCode = (await import('qrcode')).default;
    return await QRCode.toDataURL(verifyUrl, {
      width: 200,
      margin: 1,
      color: { dark: '#060D1A', light: '#FFFFFF' },
    });
  } catch {
    // Fallback: Google Charts API
    return `https://chart.googleapis.com/chart?cht=qr&chs=200x200&chl=${encodeURIComponent(verifyUrl)}`;
  }
}

/** Check if a certificate number already exists */
export async function certNoExists(certNo: string): Promise<boolean> {
  const q = query(collection(db, 'certificates'), where('certificateNo', '==', certNo));
  const snap = await getDocs(q);
  return !snap.empty;
}

/** Auto-generate next certificate number using format from settings */
export async function generateNextCertNo(format = 'QST-{YEAR}-{SEQ:4}'): Promise<string> {
  const year = new Date().getFullYear().toString();
  // Count existing certificates this year to determine sequence
  const q = query(collection(db, 'certificates'), where('year', '==', year));
  const snap = await getDocs(q);
  const seq = (snap.size + 1).toString().padStart(4, '0');
  return format
    .replace('{YEAR}', year)
    .replace('{SEQ:4}', seq)
    .replace('{SEQ:3}', seq.slice(-3))
    .replace('{SEQ}', seq);
}

/* ── Core Generator ─────────────────────────────────── */

/**
 * Generate a single certificate PDF + PNG from a Fabric template.
 * Returns a blob (PDF) and a dataUrl (PNG preview).
 */
export async function generateCertificate(
  data: CertificateData,
  templateFabricData: any,
  certId: string,
  verifyBaseUrl?: string
): Promise<{ pdfBlob: Blob; pngDataUrl: string }> {
  // 1. Generate QR code for this cert
  const qrDataUrl = await generateQRDataUrl(certId, verifyBaseUrl);

  // 2. Substitute placeholders in fabric JSON
  const filledJSON = applyDataToFabricJSON(templateFabricData, data, qrDataUrl);

  // 3. Render to canvas using fabric (dynamic import, browser-only)
  const pngDataUrl = await renderFabricToImage(filledJSON);

  // 4. Embed PNG into a PDF
  const pdfBlob = await imageToPDF(pngDataUrl, filledJSON.width || 800, filledJSON.height || 600);

  return { pdfBlob, pngDataUrl };
}

/** Dynamically import fabric and render JSON to a PNG data URL */
async function renderFabricToImage(fabricJSON: any): Promise<string> {
  const fabricModule = await import('fabric');
  const fabric = fabricModule.fabric || fabricModule;

  return new Promise((resolve, reject) => {
    // Offscreen canvas element
    const canvasEl = document.createElement('canvas');
    canvasEl.width  = fabricJSON.width  || 800;
    canvasEl.height = fabricJSON.height || 600;

    const canvas = new (fabric as any).Canvas(canvasEl, {
      width:  fabricJSON.width  || 800,
      height: fabricJSON.height || 600,
      renderOnAddRemove: false,
    });

    canvas.loadFromJSON(fabricJSON, () => {
      canvas.renderAll();
      const dataUrl = canvas.toDataURL({ format: 'png', quality: 1.0, multiplier: 2 });
      canvas.dispose();
      canvasEl.remove();
      resolve(dataUrl);
    });
  });
}

/** Wrap a PNG/JPG data URL into a jsPDF page */
async function imageToPDF(imageDataUrl: string, width: number, height: number): Promise<Blob> {
  const orientation = width >= height ? 'landscape' : 'portrait';
  const pdf = new jsPDF({
    orientation,
    unit: 'px',
    format: [width, height],
    hotfixes: ['px_scaling'],
  });

  pdf.addImage(imageDataUrl, 'PNG', 0, 0, width, height);
  return pdf.output('blob');
}

/* ── Firestore Save ─────────────────────────────────── */

export async function saveCertificate(
  data: CertificateData,
  pngDataUrl: string,
  certId?: string
): Promise<string> {
  const year = new Date(data.issueDate).getFullYear().toString();

  // Determine status
  let status: 'valid' | 'expired' = 'valid';
  if (data.validityDate && new Date(data.validityDate) < new Date()) {
    status = 'expired';
  }

  const certData = {
    ...data,
    status,
    year,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    verificationScans: 0,
    imageData: pngDataUrl.length < 500000 ? pngDataUrl : null, // inline small images
  };

  let savedId: string;
  if (certId) {
    await addDoc(collection(db, 'certificates'), { ...certData, id: certId });
    savedId = certId;
  } else {
    const docRef = await addDoc(collection(db, 'certificates'), certData);
    savedId = docRef.id;
  }

  // Upload thumbnail to Storage if image is large
  if (pngDataUrl.length >= 500000) {
    try {
      const storageRef = ref(storage, `certificates/${savedId}.png`);
      await uploadString(storageRef, pngDataUrl, 'data_url');
      const url = await getDownloadURL(storageRef);
      await updateDoc(doc(db, 'certificates', savedId), { imageUrl: url, imageData: null });
    } catch (e) {
      console.warn('Storage upload failed, keeping inline:', e);
    }
  }

  return savedId;
}

/* ── Batch / ZIP ────────────────────────────────────── */

export async function generateBatch(
  candidates: CertificateData[],
  template: any,
  onProgress?: (done: number, total: number) => void,
  verifyBaseUrl?: string
): Promise<GenerationResult[]> {
  const results: GenerationResult[] = [];

  for (let i = 0; i < candidates.length; i++) {
    const cand = candidates[i];
    const certId = `cert_${Date.now()}_${i}`;

    const { pdfBlob, pngDataUrl } = await generateCertificate(
      cand,
      template.fabricData,
      certId,
      verifyBaseUrl
    );

    await saveCertificate(cand, pngDataUrl, certId);

    results.push({
      certId,
      pdfBlob,
      pngDataUrl,
      certificateNo: cand.certificateNo,
      candidateName: cand.candidateName,
    });

    onProgress?.(i + 1, candidates.length);
  }

  return results;
}

/** Download all generated certs as a single ZIP archive */
export async function downloadAsZip(results: GenerationResult[]): Promise<void> {
  const JSZip   = (await import('jszip')).default;
  const saveAs  = (await import('file-saver')).saveAs;

  const zip = new JSZip();
  const folder = zip.folder('QST_Certificates')!;

  for (const r of results) {
    const filename = `${r.certificateNo}_${r.candidateName.replace(/\s+/g, '_')}.pdf`;
    folder.file(filename, r.pdfBlob);
  }

  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  saveAs(blob, `QST_Certificates_${new Date().toISOString().slice(0, 10)}.zip`);
}

/** Download a single cert PDF */
export async function downloadSinglePDF(pdfBlob: Blob, filename: string): Promise<void> {
  const saveAs = (await import('file-saver')).saveAs;
  saveAs(pdfBlob, filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

/** Export certificate records as CSV */
export function exportCertificatesCSV(certs: any[]): void {
  const headers = ['Certificate No', 'Candidate Name', 'Course Name', 'Company', 'Issue Date', 'Validity Date', 'Status'];
  const rows = certs.map(c => [
    c.certificateNo,
    c.candidateName,
    c.courseName,
    c.companyName || '',
    c.issueDate   ? formatDate(c.issueDate)   : '',
    c.validityDate ? formatDate(c.validityDate) : 'Lifetime',
    c.status,
  ]);

  const csv = [headers, ...rows]
    .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `QST_Certificates_Export_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
