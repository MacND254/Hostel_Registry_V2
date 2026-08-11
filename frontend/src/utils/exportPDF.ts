/**
 * exportToPDF — Hostel Registry shared PDF export utility.
 * Generates a clean, print-ready report using a new browser window.
 * No external libraries needed — works everywhere.
 */

export interface PDFColumn {
  key: string;
  label: string;
  width?: string; // e.g. '15%', '30%'
}

export function exportToPDF(
  title: string,
  subtitle: string,
  rows: Record<string, any>[],
  columns: PDFColumn[]
) {
  if (!rows || rows.length === 0) return;

  const now = new Date().toLocaleString('en-GB', { dateStyle: 'full', timeStyle: 'short' });
  const dateStamp = new Date().toISOString().slice(0, 10);

  const headerCols = columns.map(c =>
    `<th style="background:#1c2b39;color:#b0812e;padding:8px 10px;text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:0.05em;border-bottom:2px solid #b0812e;white-space:nowrap;${c.width ? `width:${c.width};` : ''}">${c.label}</th>`
  ).join('');

  const bodyRows = rows.map((row, i) => {
    const cells = columns.map(c => {
      const val = row[c.key] !== undefined && row[c.key] !== null ? String(row[c.key]) : '—';
      return `<td style="padding:7px 10px;font-size:11px;color:#1c2b39;border-bottom:1px solid #e2d9c9;word-break:break-word;">${val}</td>`;
    }).join('');
    const bg = i % 2 === 0 ? '#ffffff' : '#faf7f1';
    return `<tr style="background:${bg};">${cells}</tr>`;
  }).join('');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${title} — ${dateStamp}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Segoe UI', Arial, sans-serif; background: #fff; color: #1c2b39; padding: 24px; }
    .header { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 18px; padding-bottom: 14px; border-bottom: 2px solid #b0812e; }
    .logo { display: flex; align-items: center; gap: 12px; }
    .logo-badge { width: 38px; height: 38px; background: #b0812e; color: #1c2b39; display: flex; align-items: center; justify-content: center; font-weight: 900; font-size: 13px; border-radius: 2px; }
    .logo-text h1 { font-family: Georgia, serif; font-size: 18px; color: #1c2b39; }
    .logo-text p { font-size: 11px; color: #6b7280; }
    .report-meta { text-align: right; font-size: 11px; color: #6b7280; }
    .report-meta strong { display: block; font-size: 14px; color: #1c2b39; margin-bottom: 3px; }
    .stats { display: flex; gap: 16px; margin-bottom: 14px; }
    .stat { background: #f6f1e4; border-left: 3px solid #b0812e; padding: 8px 14px; border-radius: 2px; }
    .stat-val { font-size: 18px; font-weight: 700; color: #1c2b39; }
    .stat-lbl { font-size: 10px; color: #6b7280; text-transform: uppercase; }
    table { width: 100%; border-collapse: collapse; margin-top: 4px; }
    th { position: relative; }
    .footer { margin-top: 18px; padding-top: 10px; border-top: 1px solid #e2d9c9; display: flex; justify-content: space-between; font-size: 10px; color: #9ca3af; }
    @media print {
      body { padding: 16px; }
      @page { size: A4 landscape; margin: 10mm; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="logo">
      <div class="logo-badge">HR</div>
      <div class="logo-text">
        <h1>Hostel Registry</h1>
        <p>Official Records System · Population ≈ 800</p>
      </div>
    </div>
    <div class="report-meta">
      <strong>${title}</strong>
      ${subtitle}<br/>
      Generated: ${now}
    </div>
  </div>

  <div class="stats">
    <div class="stat">
      <div class="stat-val">${rows.length}</div>
      <div class="stat-lbl">Total Records</div>
    </div>
  </div>

  <table>
    <thead><tr>${headerCols}</tr></thead>
    <tbody>${bodyRows}</tbody>
  </table>

  <div class="footer">
    <span>Hostel Registry · Official Report</span>
    <span>Printed: ${now}</span>
  </div>

  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 400);
    };
  </script>
</body>
</html>`;

  const w = window.open('', '_blank');
  if (!w) {
    alert('Pop-up blocked. Please allow pop-ups for this site to export PDF.');
    return;
  }
  w.document.write(html);
  w.document.close();
}
