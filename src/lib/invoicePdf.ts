// Real, downloadable invoice PDF generated client-side with jsPDF +
// jspdf-autotable. Heavy libs (~250KB) — imported dynamically so they only load
// when someone actually downloads an invoice (keeps the initial chunk lean).
//
// TODO(real backend): the production path renders this server-side in a Supabase
// edge function and stores a `pdf_path`; this client renderer stays as the demo
// / offline fallback.

import type { InvoiceWithLines } from './types';
import { eur } from './money';

// Curtin Edge-style brand header.
const BUSINESS = {
  name: 'Curtin Edge Lawns',
  tagline: 'Grounds maintenance · Co. Kildare',
  email: 'accounts@curtinedgelawns.ie',
  phone: '045 123 456',
};

const GREEN: [number, number, number] = [132, 190, 63]; // #84BE3F
const CHARCOAL: [number, number, number] = [59, 59, 59]; // #3B3B3B
const MUTED: [number, number, number] = [107, 107, 107]; // #6B6B6B

function longDate(iso: string): string {
  const d = new Date(iso + 'T12:00:00');
  return d.toLocaleDateString('en-IE', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Build the invoice PDF and trigger a browser download. */
export async function downloadInvoicePdf(inv: InvoiceWithLines): Promise<void> {
  const [{ default: jsPDF }, autoTableMod] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const autoTable = autoTableMod.default;

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 48;
  const invoiceNo = `INV-${inv.id.slice(-6).toUpperCase()}`;

  // --- Brand header band ---
  doc.setFillColor(...CHARCOAL);
  doc.rect(0, 0, pageW, 84, 'F');
  doc.setFillColor(...GREEN);
  doc.rect(0, 84, pageW, 4, 'F');

  doc.setTextColor(...GREEN);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text(BUSINESS.name, margin, 44);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(BUSINESS.tagline, margin, 62);

  doc.setFontSize(9);
  doc.text(BUSINESS.email, pageW - margin, 40, { align: 'right' });
  doc.text(BUSINESS.phone, pageW - margin, 54, { align: 'right' });

  // --- Invoice title + meta ---
  let y = 124;
  doc.setTextColor(...CHARCOAL);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('INVOICE', margin, y);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...MUTED);
  const metaX = pageW - margin;
  doc.text(`Invoice no.  ${invoiceNo}`, metaX, y - 26, { align: 'right' });
  doc.text(`Issued       ${longDate(inv.created_at.slice(0, 10))}`, metaX, y - 12, {
    align: 'right',
  });
  doc.text(
    `Period       ${longDate(inv.period_start)} – ${longDate(inv.period_end)}`,
    metaX,
    y + 2,
    { align: 'right' },
  );
  doc.text(`Status       ${inv.status.toUpperCase()}`, metaX, y + 16, { align: 'right' });

  // --- Bill-to block ---
  y += 28;
  doc.setTextColor(...MUTED);
  doc.setFontSize(9);
  doc.text('BILL TO', margin, y);
  y += 16;
  doc.setTextColor(...CHARCOAL);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(inv.customer_name ?? 'Customer', margin, y);
  if (inv.customer_email) {
    y += 14;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(...MUTED);
    doc.text(inv.customer_email, margin, y);
  }

  // --- Line items table ---
  autoTable(doc, {
    startY: y + 22,
    margin: { left: margin, right: margin },
    head: [['Description', 'Amount']],
    body: inv.lines.map((l) => [l.description, eur(l.amount)]),
    foot: [['Total', eur(inv.total)]],
    theme: 'striped',
    styles: { fontSize: 10, cellPadding: 7, textColor: CHARCOAL },
    headStyles: { fillColor: CHARCOAL, textColor: [255, 255, 255], fontStyle: 'bold' },
    footStyles: { fillColor: GREEN, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 11 },
    alternateRowStyles: { fillColor: [244, 245, 242] },
    columnStyles: { 1: { halign: 'right', cellWidth: 110 } },
  });

  // --- Footer note ---
  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 600;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  doc.text(
    'Thank you for your business. Payment due within 30 days.',
    margin,
    finalY + 28,
  );

  doc.save(`${invoiceNo}-${(inv.customer_name ?? 'customer').replace(/\s+/g, '-')}.pdf`);
}
