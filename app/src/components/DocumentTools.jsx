import React, { useState, useEffect } from 'react';
import { apiRequest } from '../services/api';
import { useActionFeedback } from '../context/ActionFeedbackContext';

function getBearerToken() {
  try {
    return localStorage.getItem('gw_admin_token') || '';
  } catch {
    return '';
  }
}

export function mapTabToReportModule(activeTab) {
  const map = {
    dashboard: 'overview',
    overview: 'overview',
    'sales-analytics': 'sales',
    'sales-reports': 'sales',
    'financial-reports': 'financial',
    'product-analytics': 'products',
    'customer-analytics': 'customers',
    'inventory-reports': 'inventory',
    inventory: 'inventory',
    orders: 'orders',
    products: 'products',
    customers: 'customers',
    payments: 'payments',
    refunds: 'refunds',
    suppliers: 'suppliers',
    'purchase-orders': 'purchase-orders',
    'activity-logs': 'activity-logs',
  };
  return map[activeTab] || 'overview';
}

export function normalizeRangeKey(rangeVal) {
  const s = String(rangeVal || '').toLowerCase();
  if (s === '7d' || s.includes('7')) return '7d';
  if (s === '30d' || s.includes('30')) return '30d';
  if (s === '90d' || s.includes('90')) return '90d';
  if (s === '365d' || s.includes('12') || s.includes('year')) return '365d';
  if (s === 'today' || s.includes('today')) return 'today';
  if (s === 'custom' || s.includes('custom')) return 'custom';
  return 'all';
}

export async function downloadBackendReport({
  module = 'overview',
  format = 'pdf',
  range = '30d',
  startDate = '',
  endDate = '',
  save = false,
  onNotice,
  onSaved,
}) {
  const rk = normalizeRangeKey(range);
  const params = new URLSearchParams({
    format,
    range: rk,
  });
  if (rk === 'custom') {
    if (startDate) params.set('start_date', startDate);
    if (endDate) params.set('end_date', endDate);
  }
  if (save) params.set('save', 'true');

  const url = `/api/v1/reports/export/${encodeURIComponent(module)}?${params.toString()}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${getBearerToken()}`,
    },
  });
  if (!res.ok) {
    let errMsg = `Export failed (${res.status})`;
    try {
      const errJson = await res.json();
      errMsg = errJson.error || errMsg;
    } catch {
      // ignore
    }
    throw new Error(errMsg);
  }

  const blob = await res.blob();
  const disp = res.headers.get('Content-Disposition') || '';
  const match = disp.match(/filename="?([^"]+)"?/i);
  const ext = format === 'excel' ? 'xlsx' : format;
  const filename = match ? match[1] : `GWE-${module}-report.${ext}`;

  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);

  if (onNotice) {
    onNotice(
      save
        ? `Saved & downloaded ${filename}`
        : `Downloaded ${filename}`
    );
  }
  if (save && onSaved) onSaved();
}

export async function printBackendReport({
  module = 'overview',
  range = '30d',
  startDate = '',
  endDate = '',
  onNotice,
}) {
  const rk = normalizeRangeKey(range);
  const params = new URLSearchParams({
    format: 'print-data',
    range: rk,
  });
  if (rk === 'custom') {
    if (startDate) params.set('start_date', startDate);
    if (endDate) params.set('end_date', endDate);
  }
  const data = await apiRequest(
    `/reports/export/${encodeURIComponent(module)}?${params.toString()}`
  );
  const { branding, dataset } = data;

  const esc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const fmtCell = (val, type) => {
    if (val === null || val === undefined || val === '') return '-';
    if (type === 'currency') {
      const num = Number(val || 0);
      return `ZMW ${num.toLocaleString('en-ZM', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    if (type === 'number') {
      return Number(val || 0).toLocaleString('en-ZM');
    }
    return String(val);
  };

  const kpisHtml = (dataset.kpis || [])
    .map(
      (k) => `
      <div class="kpi">
        <div class="kpi-l">${esc(k.label)}</div>
        <div class="kpi-v">${esc(k.value)}</div>
      </div>`
    )
    .join('');

  const ths = (dataset.columns || [])
    .map(
      (c) =>
        `<th style="text-align:${c.type === 'currency' || c.type === 'number' ? 'right' : 'left'}">${esc(c.label)}</th>`
    )
    .join('');

  const trs =
    (dataset.rows || []).length === 0
      ? `<tr><td colspan="${Math.max(1, (dataset.columns || []).length)}" style="text-align:center;padding:18px;color:#6b7280;">No records found for this reporting period.</td></tr>`
      : (dataset.rows || [])
          .map(
            (r) =>
              `<tr>${(dataset.columns || [])
                .map(
                  (c) =>
                    `<td style="text-align:${c.type === 'currency' || c.type === 'number' ? 'right' : 'left'}">${esc(fmtCell(r[c.key], c.type))}</td>`
                )
                .join('')}</tr>`
          )
          .join('');

  const totals = dataset.totals || {};
  const tfoot =
    Object.keys(totals).length > 0 && (dataset.rows || []).length > 0
      ? `<tr class="totals">${(dataset.columns || [])
          .map((c) => {
            const v =
              totals[c.key] !== undefined
                ? c.type === 'text'
                  ? totals[c.key]
                  : fmtCell(totals[c.key], c.type)
                : '';
            return `<td style="text-align:${c.type === 'currency' || c.type === 'number' ? 'right' : 'left'}"><strong>${esc(v)}</strong></td>`;
          })
          .join('')}</tr>`
      : '';

  const printWin = window.open('', '_blank', 'width=1050,height=780');
  if (!printWin) {
    throw new Error('Pop-up blocked. Please allow pop-ups to open the clean print view.');
  }

  printWin.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${esc(dataset.title)} — ${esc(branding.business_name)}</title>
  <style>
    @page { size: A4 ${dataset.landscape ? 'landscape' : 'portrait'}; margin: 14mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #111827; margin: 0; font-size: 12px; }
    .hdr { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2.5px solid #F30F0F; padding-bottom: 12px; margin-bottom: 14px; }
    .hdr img { height: 42px; margin-bottom: 4px; }
    .biz { font-size: 16px; font-weight: 800; color: #121315; }
    .meta { font-size: 11px; color: #4b5563; line-height: 1.45; }
    .rtitle { font-size: 17px; font-weight: 800; text-align: right; color: #121315; }
    .rmeta { font-size: 11px; color: #4b5563; text-align: right; line-height: 1.5; margin-top: 4px; }
    .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 10px; margin-bottom: 16px; }
    .kpi { border: 1px solid #e5e7eb; border-radius: 8px; padding: 9px 11px; background: #f8fafc; }
    .kpi-l { font-size: 10px; text-transform: uppercase; color: #6b7280; margin-bottom: 3px; }
    .kpi-v { font-size: 14px; font-weight: 800; color: #121315; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; }
    th { background: #121315; color: #fff; padding: 7px 8px; font-weight: 700; }
    td { padding: 6px 8px; border-bottom: 1px solid #e5e7eb; vertical-align: top; }
    tbody tr:nth-child(even) td { background: #f9fafb; }
    tr.totals td { background: #fef2f2 !important; border-top: 2px solid #F30F0F; border-bottom: 2px solid #121315; }
    .ftr { margin-top: 18px; padding-top: 8px; border-top: 1px solid #d1d5db; font-size: 10.5px; color: #6b7280; display: flex; justify-content: space-between; }
    .no-print { text-align: right; margin-bottom: 10px; }
    .no-print button { background: #F30F0F; color: #fff; border: 0; border-radius: 6px; padding: 7px 16px; font-weight: 700; cursor: pointer; }
    @media print { .no-print { display: none !important; } }
  </style>
</head>
<body>
  <div class="no-print"><button onclick="window.print()">Print Report</button></div>
  <div class="hdr">
    <div>
      ${branding.logo_data_uri ? `<img src="${branding.logo_data_uri}" alt="Logo" />` : ''}
      <div class="biz">${esc(branding.business_name)}</div>
      <div class="meta">${esc(branding.address)}<br/>Tel: ${esc(branding.phone)} | ${esc(branding.email)} | ${esc(branding.website)}</div>
    </div>
    <div>
      <div class="rtitle">${esc(dataset.title)}</div>
      <div class="rmeta">
        <strong>Period:</strong> ${esc(dataset.period_label)}<br/>
        <strong>Generated:</strong> ${esc(dataset.generated_at)}<br/>
        <strong>Records:</strong> ${(dataset.rows || []).length}
      </div>
    </div>
  </div>
  ${kpisHtml ? `<div class="kpis">${kpisHtml}</div>` : ''}
  <table>
    <thead><tr>${ths}</tr></thead>
    <tbody>${trs}${tfoot}</tbody>
  </table>
  <div class="ftr">
    <span>${esc(branding.business_name)} • ${esc(branding.phone)} • ${esc(branding.email)}</span>
    <span>Printed from Enterprise Administration Portal</span>
  </div>
  <script>setTimeout(() => window.print(), 300);</script>
</body>
</html>`);
  printWin.document.close();
  if (onNotice) onNotice(`Opened print-ready A4 layout for ${dataset.title}`);
}

export function ReportActionBar({
  module,
  range = '30d',
  startDate = '',
  endDate = '',
  onNotice,
  onOpenImport,
  importEntity,
}) {
  const [busyFmt, setBusyFmt] = useState('');

  const runAction = async (fmt, save = false) => {
    setBusyFmt(save ? `save-${fmt}` : fmt);
    try {
      if (fmt === 'print') {
        await printBackendReport({ module, range, startDate, endDate, onNotice });
      } else {
        await downloadBackendReport({ module, format: fmt, range, startDate, endDate, save, onNotice });
      }
    } catch (err) {
      if (onNotice) onNotice(err.message || 'Document action failed');
    } finally {
      setBusyFmt('');
    }
  };

  return (
    <div className="d-flex flex-wrap align-items-center gap-2">
      <button
        type="button"
        className="gwe-action-btn"
        disabled={!!busyFmt}
        onClick={() => runAction('pdf', false)}
        title="Export branded multi-page PDF"
      >
        <i className="fas fa-file-pdf text-danger me-1"></i>
        {busyFmt === 'pdf' ? 'PDF...' : 'PDF'}
      </button>
      <button
        type="button"
        className="gwe-action-btn"
        disabled={!!busyFmt}
        onClick={() => runAction('xlsx', false)}
        title="Export structured multi-sheet Excel (.xlsx)"
      >
        <i className="fas fa-file-excel text-success me-1"></i>
        {busyFmt === 'xlsx' ? 'Excel...' : 'Excel'}
      </button>
      <button
        type="button"
        className="gwe-action-btn"
        disabled={!!busyFmt}
        onClick={() => runAction('csv', false)}
        title="Export UTF-8 CSV"
      >
        <i className="fas fa-file-csv me-1"></i>
        {busyFmt === 'csv' ? 'CSV...' : 'CSV'}
      </button>
      <button
        type="button"
        className="gwe-action-btn"
        disabled={!!busyFmt}
        onClick={() => runAction('print', false)}
        title="Open clean A4 print layout"
      >
        <i className="fas fa-print me-1"></i>
        {busyFmt === 'print' ? 'Opening...' : 'Print'}
      </button>
      <button
        type="button"
        className="gwe-action-btn"
        disabled={!!busyFmt}
        onClick={() => runAction('pdf', true)}
        title="Generate, save to Saved Reports Library & download"
      >
        <i className="fas fa-save text-primary me-1"></i>
        {busyFmt === 'save-pdf' ? 'Saving...' : 'Save Report'}
      </button>
      {onOpenImport && importEntity && (
        <button
          type="button"
          className="gwe-action-btn"
          onClick={() => onOpenImport(importEntity)}
          title={`Import ${importEntity} from CSV, Excel, or JSON`}
        >
          <i className="fas fa-file-upload text-warning me-1"></i>
          Import
        </button>
      )}
    </div>
  );
}

export function DocumentHubModal({
  open,
  onClose,
  activeTab,
  dateRange,
  customStartDate,
  customEndDate,
  initialMode = 'export',
  initialImportEntity = 'products',
  onNotice,
  onImportComplete,
}) {
  const [mode, setMode] = useState(initialMode);
  const [reportModule, setReportModule] = useState(mapTabToReportModule(activeTab));
  const [busy, setBusy] = useState('');
  const [savedReports, setSavedReports] = useState([]);
  const [loadingSaved, setLoadingSaved] = useState(false);
  const { confirmAction } = useActionFeedback();

  // Import Wizard State
  const [importEntity, setImportEntity] = useState(initialImportEntity);
  const [importFile, setImportFile] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [duplicateMode, setDuplicateMode] = useState('skip');
  const [importSummary, setImportSummary] = useState(null);
  const [importError, setImportError] = useState('');

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setReportModule(mapTabToReportModule(activeTab));
      setImportEntity(initialImportEntity);
      setImportError('');
    }
  }, [open, activeTab, initialMode, initialImportEntity]);

  const loadSavedReports = async () => {
    setLoadingSaved(true);
    try {
      const res = await apiRequest('/saved-reports');
      setSavedReports(res.items || []);
    } catch (err) {
      if (onNotice) onNotice(err.message);
    } finally {
      setLoadingSaved(false);
    }
  };

  useEffect(() => {
    if (open && mode === 'saved') {
      loadSavedReports();
    }
  }, [open, mode]);

  if (!open) return null;

  const handleExport = async (fmt, save = false) => {
    setBusy(save ? `save-${fmt}` : fmt);
    try {
      if (fmt === 'print') {
        await printBackendReport({
          module: reportModule,
          range: dateRange,
          startDate: customStartDate,
          endDate: customEndDate,
          onNotice,
        });
      } else {
        await downloadBackendReport({
          module: reportModule,
          format: fmt,
          range: dateRange,
          startDate: customStartDate,
          endDate: customEndDate,
          save,
          onNotice,
          onSaved: loadSavedReports,
        });
      }
    } catch (err) {
      if (onNotice) onNotice(err.message);
    } finally {
      setBusy('');
    }
  };

  const handleDownloadSaved = async (rep) => {
    try {
      const res = await fetch(`/api/v1/saved-reports/${rep.id}/download`, {
        headers: { Authorization: `Bearer ${getBearerToken()}` },
      });
      if (!res.ok) throw new Error('Failed to download saved report');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = rep.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1200);
    } catch (err) {
      if (onNotice) onNotice(err.message);
    }
  };

  const handleDeleteSaved = async (repId) => {
    const target = savedReports.find((r) => r.id === repId);
    const ok = await confirmAction({
      title: 'Delete Saved Report',
      message: `Permanently delete saved report "${target?.filename || `#${repId}`}" from the server archive?`,
      confirmText: 'Delete Report',
      variant: 'danger',
      badge: 'Document Archive',
    });
    if (!ok) return;
    try {
      await apiRequest(`/saved-reports/${repId}`, { method: 'DELETE' });
      setSavedReports((prev) => prev.filter((r) => r.id !== repId));
      if (onNotice) onNotice(`Deleted saved report "${target?.filename || `#${repId}`}"`);
    } catch (err) {
      if (onNotice) onNotice(err.message);
    }
  };

  const handlePreviewUpload = async (fileObj, customMap = null) => {
    const f = fileObj || importFile;
    if (!f) {
      setImportError('Please select a CSV, Excel (.xlsx), or JSON file first.');
      return;
    }
    setBusy('preview');
    setImportError('');
    setImportSummary(null);
    try {
      const fd = new FormData();
      fd.append('file', f);
      if (customMap) fd.append('column_map', JSON.stringify(customMap));
      const res = await fetch(`/api/v1/imports/${encodeURIComponent(importEntity)}/preview`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${getBearerToken()}` },
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Preview failed (${res.status})`);
      setPreviewData(data);
    } catch (err) {
      setImportError(err.message);
    } finally {
      setBusy('');
    }
  };

  const handleCommitImport = async () => {
    if (!previewData?.rows?.length) return;
    setBusy('commit');
    setImportError('');
    try {
      const res = await apiRequest(`/imports/${encodeURIComponent(importEntity)}/commit`, {
        method: 'POST',
        body: JSON.stringify({
          rows: previewData.rows,
          duplicate_mode: duplicateMode,
        }),
      });
      setImportSummary(res);
      if (onNotice) {
        onNotice(
          `Import complete: ${res.imported} imported, ${res.updated} updated, ${res.skipped_duplicates} skipped, ${res.failed} failed`
        );
      }
      if (onImportComplete) onImportComplete();
    } catch (err) {
      setImportError(err.message);
    } finally {
      setBusy('');
    }
  };

  const downloadErrorCsv = () => {
    if (!importSummary?.error_csv) return;
    const blob = new Blob([importSummary.error_csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `GWE-${importEntity}-import-errors.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div
      className="gw-modal-backdrop"
      style={{ zIndex: 10050 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="gwe-panel"
        style={{
          maxWidth: 860,
          width: '95%',
          maxHeight: '90vh',
          overflowY: 'auto',
          margin: 'auto',
          padding: 24,
        }}
      >
        <div className="d-flex align-items-center justify-content-between mb-3 pb-2 border-bottom">
          <div>
            <h4 className="mb-0">
              <i className="fas fa-file-alt text-danger me-2"></i>
              Documents, Reports, Print &amp; Data Import Hub
            </h4>
            <small className="text-muted">
              Active Period: <strong>{dateRange}</strong> • Branded with live Store Settings &amp; Logo
            </small>
          </div>
          <button type="button" className="gwe-action-btn" onClick={onClose}>
            ✕ Close
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="d-flex flex-wrap gap-2 mb-4">
          <button
            type="button"
            className={`gwe-action-btn ${mode === 'export' ? 'bg-danger text-white border-danger' : ''}`}
            onClick={() => setMode('export')}
          >
            <i className="fas fa-download me-1"></i> Export, Print &amp; Save
          </button>
          <button
            type="button"
            className={`gwe-action-btn ${mode === 'saved' ? 'bg-danger text-white border-danger' : ''}`}
            onClick={() => setMode('saved')}
          >
            <i className="fas fa-folder-open me-1"></i> Saved Reports Library
          </button>
          <button
            type="button"
            className={`gwe-action-btn ${mode === 'import' ? 'bg-danger text-white border-danger' : ''}`}
            onClick={() => setMode('import')}
          >
            <i className="fas fa-file-upload me-1"></i> Safe Data Import Wizard
          </button>
        </div>

        {/* TAB 1: EXPORT / PRINT / SAVE */}
        {mode === 'export' && (
          <div>
            <div className="mb-3">
              <label className="form-label fw-bold small">Select Report / Dataset</label>
              <select
                className="form-select"
                value={reportModule}
                onChange={(e) => setReportModule(e.target.value)}
              >
                <option value="overview">Executive Dashboard Overview</option>
                <option value="revenue">Revenue &amp; Financial Performance</option>
                <option value="sales">Sales Performance Report</option>
                <option value="orders">Orders &amp; Fulfilment Ledger</option>
                <option value="products">Product Catalogue &amp; Performance</option>
                <option value="customers">Customer Analytics &amp; LTV</option>
                <option value="inventory">Inventory &amp; Warehouse Valuation</option>
                <option value="payments">Payments &amp; Gateway Transactions</option>
                <option value="refunds">Refunds &amp; Returns Ledger</option>
                <option value="suppliers">Suppliers &amp; Purchase Orders</option>
                <option value="activity-logs">System Activity &amp; Audit Trail</option>
              </select>
            </div>

            <div className="row g-3">
              <div className="col-md-4">
                <button
                  type="button"
                  className="gwe-action-btn w-100 py-3 text-start"
                  disabled={!!busy}
                  onClick={() => handleExport('pdf', false)}
                >
                  <strong className="d-block">
                    <i className="fas fa-file-pdf text-danger me-2"></i>
                    {busy === 'pdf' ? 'Generating PDF...' : 'Branded PDF Report'}
                  </strong>
                  <small className="text-muted">Multi-page A4 with logo, KPIs &amp; totals</small>
                </button>
              </div>
              <div className="col-md-4">
                <button
                  type="button"
                  className="gwe-action-btn w-100 py-3 text-start"
                  disabled={!!busy}
                  onClick={() => handleExport('xlsx', false)}
                >
                  <strong className="d-block">
                    <i className="fas fa-file-excel text-success me-2"></i>
                    {busy === 'xlsx' ? 'Building Workbook...' : 'Excel Workbook (.xlsx)'}
                  </strong>
                  <small className="text-muted">Summary + detail sheets, filters &amp; formats</small>
                </button>
              </div>
              <div className="col-md-4">
                <button
                  type="button"
                  className="gwe-action-btn w-100 py-3 text-start"
                  disabled={!!busy}
                  onClick={() => handleExport('csv', false)}
                >
                  <strong className="d-block">
                    <i className="fas fa-file-csv text-info me-2"></i>
                    {busy === 'csv' ? 'Exporting CSV...' : 'Standard CSV (.csv)'}
                  </strong>
                  <small className="text-muted">UTF-8 Excel-compatible raw records</small>
                </button>
              </div>
              <div className="col-md-4">
                <button
                  type="button"
                  className="gwe-action-btn w-100 py-3 text-start"
                  disabled={!!busy}
                  onClick={() => handleExport('print', false)}
                >
                  <strong className="d-block">
                    <i className="fas fa-print me-2"></i>
                    {busy === 'print' ? 'Preparing Print...' : 'Clean A4 Print View'}
                  </strong>
                  <small className="text-muted">Logo, repeated headers, no sidebar</small>
                </button>
              </div>
              <div className="col-md-4">
                <button
                  type="button"
                  className="gwe-action-btn w-100 py-3 text-start"
                  disabled={!!busy}
                  onClick={() => handleExport('pdf', true)}
                >
                  <strong className="d-block">
                    <i className="fas fa-save text-primary me-2"></i>
                    {busy === 'save-pdf' ? 'Saving PDF...' : 'Save PDF to Library'}
                  </strong>
                  <small className="text-muted">Archive on server + download copy</small>
                </button>
              </div>
              <div className="col-md-4">
                <button
                  type="button"
                  className="gwe-action-btn w-100 py-3 text-start"
                  disabled={!!busy}
                  onClick={() => handleExport('json', false)}
                >
                  <strong className="d-block">
                    <i className="fas fa-code text-warning me-2"></i>
                    {busy === 'json' ? 'Exporting JSON...' : 'JSON Data Backup'}
                  </strong>
                  <small className="text-muted">Structured snapshot with metadata</small>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: SAVED REPORTS LIBRARY */}
        {mode === 'saved' && (
          <div>
            {loadingSaved ? (
              <p className="text-muted py-4 text-center">Loading saved reports...</p>
            ) : savedReports.length === 0 ? (
              <div className="text-center py-4 text-muted">
                <p className="mb-2">No saved reports yet.</p>
                <button
                  type="button"
                  className="gwe-action-btn"
                  onClick={() => setMode('export')}
                >
                  Generate &amp; Save a Report
                </button>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="gwe-table">
                  <thead>
                    <tr>
                      <th>Report</th>
                      <th>Format</th>
                      <th>Period</th>
                      <th>Rows</th>
                      <th>Saved By</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {savedReports.map((rep) => (
                      <tr key={rep.id}>
                        <td>
                          <strong>{rep.report_title}</strong>
                          <small className="d-block text-muted">{rep.filename}</small>
                        </td>
                        <td>
                          <span className="badge bg-dark text-uppercase">{rep.report_format}</span>
                        </td>
                        <td>{rep.period_label}</td>
                        <td>{rep.record_count}</td>
                        <td>
                          {rep.created_by_name}
                          <small className="d-block text-muted">
                            {(rep.created_at || '').slice(0, 16).replace('T', ' ')}
                          </small>
                        </td>
                        <td>
                          <div className="d-flex gap-1">
                            <button
                              type="button"
                              className="gwe-action-btn"
                              onClick={() => handleDownloadSaved(rep)}
                            >
                              <i className="fas fa-download"></i>
                            </button>
                            <button
                              type="button"
                              className="gwe-action-btn text-danger"
                              onClick={() => handleDeleteSaved(rep.id)}
                            >
                              <i className="fas fa-trash"></i>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: SAFE IMPORT WIZARD */}
        {mode === 'import' && (
          <div>
            <div className="row g-3 mb-3">
              <div className="col-md-4">
                <label className="form-label fw-bold small">Target Data Type</label>
                <select
                  className="form-select"
                  value={importEntity}
                  onChange={(e) => {
                    setImportEntity(e.target.value);
                    setPreviewData(null);
                    setImportSummary(null);
                  }}
                >
                  <option value="products">Products Catalogue</option>
                  <option value="customers">Customers CRM</option>
                  <option value="inventory">Inventory Stock Levels</option>
                </select>
              </div>
              <div className="col-md-5">
                <label className="form-label fw-bold small">Upload File (.csv, .xlsx, .json)</label>
                <input
                  type="file"
                  className="form-control"
                  accept=".csv,.xlsx,.json"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    setImportFile(f);
                    setPreviewData(null);
                    setImportSummary(null);
                    if (f) handlePreviewUpload(f);
                  }}
                />
              </div>
              <div className="col-md-3 d-flex align-items-end">
                <button
                  type="button"
                  className="gwe-action-btn w-100"
                  disabled={!importFile || !!busy}
                  onClick={() => handlePreviewUpload()}
                >
                  {busy === 'preview' ? 'Validating...' : 'Validate & Preview'}
                </button>
              </div>
            </div>

            {importError && <div className="alert alert-danger py-2 small">{importError}</div>}

            {previewData && !importSummary && (
              <div className="mt-3">
                <div className="d-flex flex-wrap gap-3 mb-3 small">
                  <span className="badge bg-secondary">Total: {previewData.total_rows}</span>
                  <span className="badge bg-success">Valid: {previewData.valid_rows}</span>
                  <span className="badge bg-warning text-dark">
                    Duplicates: {previewData.duplicate_rows}
                  </span>
                  <span className="badge bg-danger">Invalid: {previewData.invalid_rows}</span>
                </div>

                {/* Column Mapping */}
                <div className="row g-2 mb-3">
                  {(previewData.required_fields || []).map((field) => (
                    <div className="col-md-4" key={field}>
                      <label className="small fw-bold d-block">
                        Map: <code>{field}</code> *
                      </label>
                      <select
                        className="form-select form-select-sm"
                        value={previewData.column_map?.[field] || ''}
                        onChange={(e) => {
                          const nextMap = {
                            ...(previewData.column_map || {}),
                            [field]: e.target.value,
                          };
                          handlePreviewUpload(importFile, nextMap);
                        }}
                      >
                        <option value="">-- Select Column --</option>
                        {(previewData.source_headers || []).map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>

                {/* Preview Table */}
                <div className="table-responsive mb-3" style={{ maxHeight: 240 }}>
                  <table className="gwe-table">
                    <thead>
                      <tr>
                        <th>Row</th>
                        <th>Status</th>
                        <th>Key Data</th>
                        <th>Validation Notes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(previewData.rows || []).slice(0, 50).map((r) => (
                        <tr key={r.row_number}>
                          <td>#{r.row_number}</td>
                          <td>
                            <span
                              className={`badge ${
                                r.status === 'valid'
                                  ? 'bg-success'
                                  : r.status === 'duplicate'
                                  ? 'bg-warning text-dark'
                                  : 'bg-danger'
                              }`}
                            >
                              {r.status}
                            </span>
                          </td>
                          <td className="small">
                            {Object.entries(r.data || {})
                              .filter(([, v]) => v !== '' && v !== null)
                              .slice(0, 4)
                              .map(([k, v]) => `${k}: ${v}`)
                              .join(' • ')}
                          </td>
                          <td className="small text-danger">{(r.errors || []).join('; ') || 'OK'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pt-2 border-top">
                  <div className="d-flex align-items-center gap-2 small">
                    <strong>Duplicate Handling:</strong>
                    <select
                      className="form-select form-select-sm"
                      style={{ width: 'auto' }}
                      value={duplicateMode}
                      onChange={(e) => setDuplicateMode(e.target.value)}
                    >
                      <option value="skip">Skip Duplicates (Safe Default)</option>
                      <option value="update">Update Existing Records</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm fw-bold px-4"
                    disabled={!!busy}
                    onClick={handleCommitImport}
                  >
                    {busy === 'commit' ? 'Importing...' : `Confirm Safe Import (${previewData.total_rows} rows)`}
                  </button>
                </div>
              </div>
            )}

            {importSummary && (
              <div className="alert alert-success mt-3">
                <h6 className="fw-bold mb-2">Import Summary ({importSummary.entity})</h6>
                <div className="d-flex flex-wrap gap-3 small mb-2">
                  <span>Processed: <strong>{importSummary.total_processed}</strong></span>
                  <span>Imported: <strong>{importSummary.imported}</strong></span>
                  <span>Updated: <strong>{importSummary.updated}</strong></span>
                  <span>Skipped Duplicates: <strong>{importSummary.skipped_duplicates}</strong></span>
                  <span>Failed: <strong>{importSummary.failed}</strong></span>
                </div>
                {importSummary.error_csv && (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger mt-1"
                    onClick={downloadErrorCsv}
                  >
                    <i className="fas fa-download me-1"></i> Download Failed Rows Error Report (CSV)
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
