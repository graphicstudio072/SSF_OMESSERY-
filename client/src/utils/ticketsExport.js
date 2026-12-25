import { jsPDF } from 'jspdf';

const yieldToUi = () => new Promise((resolve) => setTimeout(resolve, 0));

const triggerBlobDownload = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};

const safeAscii = (val) => {
  const str = String(val ?? '').trim();
  // jsPDF built-in Helvetica only supports Latin-1; replace unsupported codepoints cleanly
  return str.replace(/[^\x00-\xFF]/g, '?');
};

const formatDateShort = (val) => {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' });
};

/**
 * Exports a clean, print-ready multi-page A4 Vector PDF table of tickets.
 * Uses chunked UI yields and Blob download so large batches never freeze or crash.
 */
export const exportTicketsPdf = async (
  candidates,
  settings = {},
  options = {},
  onProgress
) => {
  const { orientation = 'landscape', scopeLabel = 'All Tickets' } = options;

  const doc = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const marginX = 10;
  const usableW = pageW - marginX * 2;
  const rowH = 7.5;
  const headerH = 8.5;
  const bottomLimit = pageH - 14;

  // Column fractions summing to 1.0
  const columns = [
    { key: 'idx', label: '#', frac: 0.045, align: 'left' },
    { key: 'ticketId', label: 'Ticket ID', frac: 0.145, align: 'left' },
    { key: 'name', label: 'Attendee Name', frac: 0.21, align: 'left' },
    { key: 'phone', label: 'Mobile', frac: 0.125, align: 'left' },
    { key: 'unit', label: 'Sector / Div', frac: 0.135, align: 'left' },
    { key: 'role', label: 'Role', frac: 0.12, align: 'left' },
    { key: 'status', label: 'Status', frac: 0.09, align: 'center' },
    { key: 'date', label: 'Registered / Check-In', frac: 0.13, align: 'left' },
  ];

  const colPositions = [];
  let cursorX = marginX;
  columns.forEach((col) => {
    const w = usableW * col.frac;
    colPositions.push({ ...col, x: cursorX, w });
    cursorX += w;
  });

  const generatedAt = new Date().toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const titleText = safeAscii(
    `${settings.sectorName || 'SSF OMESSERY DIVISION'} — TICKETS EXPORT`
  );
  const subtitleText = safeAscii(
    `${settings.eventName || 'Event'}  |  Scope: ${scopeLabel}  |  Total: ${candidates.length}  |  Generated: ${generatedAt}`
  );

  const drawPageHeader = () => {
    doc.setFillColor(30, 10, 54);
    doc.rect(0, 0, pageW, 20, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(titleText, marginX, 9);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(220, 210, 240);
    doc.text(subtitleText, marginX, 15.2);
  };

  const drawTableHeader = (y) => {
    doc.setFillColor(240, 236, 250);
    doc.rect(marginX, y, usableW, headerH, 'F');
    doc.setDrawColor(196, 181, 224);
    doc.setLineWidth(0.2);
    doc.line(marginX, y + headerH, marginX + usableW, y + headerH);

    doc.setTextColor(46, 16, 101);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);

    colPositions.forEach((col) => {
      const tx = col.align === 'center' ? col.x + col.w / 2 : col.x + 1.5;
      doc.text(col.label, tx, y + headerH / 2 + 1, { align: col.align });
    });
    return y + headerH;
  };

  drawPageHeader();
  let y = drawTableHeader(24);

  for (let i = 0; i < candidates.length; i += 1) {
    const c = candidates[i];
    if (i % 25 === 0 || i === candidates.length - 1) {
      onProgress?.({
        current: i + 1,
        total: candidates.length,
        label: `Writing ticket ${i + 1} of ${candidates.length} to PDF...`,
      });
      await yieldToUi();
    }

    if (y + rowH > bottomLimit) {
      doc.addPage('a4', orientation);
      drawPageHeader();
      y = drawTableHeader(24);
    }

    if (i % 2 === 1) {
      doc.setFillColor(249, 248, 252);
      doc.rect(marginX, y, usableW, rowH, 'F');
    }

    doc.setDrawColor(232, 229, 240);
    doc.setLineWidth(0.15);
    doc.line(marginX, y + rowH, marginX + usableW, y + rowH);

    const rowValues = {
      idx: String(i + 1),
      ticketId: safeAscii(c.ticketId || '—'),
      name: safeAscii(c.name || '—'),
      phone: safeAscii(c.phone || '—'),
      unit: safeAscii(c.unit || '—'),
      role: safeAscii(c.role || '—'),
      status: c.attended ? 'Attended' : 'Pending',
      date: formatDateShort(c.attended ? c.checkInTime || c.createdAt : c.createdAt),
    };

    colPositions.forEach((col) => {
      const val = rowValues[col.key];
      const maxChars = Math.max(6, Math.floor(col.w * 0.56));
      const clipped = val.length > maxChars ? `${val.slice(0, maxChars - 1)}…` : val;

      if (col.key === 'status') {
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(c.attended ? 15 : 146, c.attended ? 118 : 64, c.attended ? 60 : 14);
      } else if (col.key === 'ticketId') {
        doc.setFont('courier', 'bold');
        doc.setTextColor(30, 10, 54);
      } else if (col.key === 'name') {
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(17, 24, 39);
      } else {
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(55, 65, 81);
      }
      doc.setFontSize(7.2);

      const tx = col.align === 'center' ? col.x + col.w / 2 : col.x + 1.5;
      doc.text(clipped, tx, y + rowH / 2 + 1, { align: col.align });
    });

    y += rowH;
  }

  // Stamp page numbers on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(120, 120, 130);
    doc.text(
      `Page ${p} of ${totalPages}`,
      pageW - marginX,
      pageH - 6,
      { align: 'right' }
    );
    doc.text(
      'Generated via SSF Omessery Division Admin Console',
      marginX,
      pageH - 6,
      { align: 'left' }
    );
  }

  const blob = doc.output('blob');
  triggerBlobDownload(blob, `SSF-ALL-TICKETS-${candidates.length}-${Date.now()}.pdf`);
};

/**
 * Exports a UTF-8 BOM CSV spreadsheet (opens cleanly with Malayalam text in Excel).
 */
export const exportTicketsCsv = (candidates, prefix = 'SSF-ALL-TICKETS') => {
  const customKeys = [];
  candidates.forEach((c) => {
    if (c.customFields && typeof c.customFields === 'object') {
      Object.keys(c.customFields).forEach((k) => {
        if (!customKeys.includes(k)) customKeys.push(k);
      });
    }
  });

  const escapeCsv = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;

  const headers = [
    'Ticket ID',
    'Attendee Name',
    'Mobile',
    'Sector / Division',
    'Role',
    'Event',
    'Verification / Attendance Status',
    'Check-In Time',
    'Registered At',
    ...customKeys,
  ];

  const rows = candidates.map((c) => [
    escapeCsv(c.ticketId || ''),
    escapeCsv(c.name || ''),
    escapeCsv(c.phone || ''),
    escapeCsv(c.unit || ''),
    escapeCsv(c.role || ''),
    escapeCsv(c.eventTitle || 'Main Portal'),
    escapeCsv(c.attended ? 'Attended' : 'Pending'),
    escapeCsv(c.checkInTime ? new Date(c.checkInTime).toLocaleString('en-IN') : ''),
    escapeCsv(c.createdAt ? new Date(c.createdAt).toLocaleString('en-IN') : ''),
    ...customKeys.map((k) => {
      const v = c.customFields?.[k];
      return escapeCsv(Array.isArray(v) ? v.join('; ') : v ?? '');
    }),
  ]);

  const csvBody = '\uFEFF' + [headers.map(escapeCsv).join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvBody], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, `${prefix}-${candidates.length}-${Date.now()}.csv`);
};
