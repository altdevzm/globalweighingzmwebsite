import { COMPANY_INFO } from '../data/siteData';

export function buildDatasheetHtml(product) {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const imageUrl = product.image.startsWith('http')
    ? product.image
    : `${origin}${product.image}`;
  const logoUrl = `${origin}/assets/img/logo100-1.png`;

  const specsRows = (product.technicalSpecs || [])
    .map(
      (row) => `
      <tr>
        <th>${row.label}</th>
        <td>${row.value}</td>
      </tr>`
    )
    .join('');

  const featuresList = (product.features || [])
    .map((f) => `<li>${f}</li>`)
    .join('');

  const appsList = (product.applications || [])
    .map((a) => `<li>${a}</li>`)
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${product.title} — Technical Specification Datasheet | ${COMPANY_INFO.name}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #121315;
      background: #f4f6fb;
      padding: 32px 16px;
      line-height: 1.5;
    }
    .sheet {
      max-width: 900px;
      margin: 0 auto;
      background: #ffffff;
      border-top: 8px solid #f30f0f;
      border-radius: 8px;
      box-shadow: 0 10px 30px rgba(0,0,0,0.08);
      padding: 40px 44px;
    }
    .toolbar {
      max-width: 900px;
      margin: 0 auto 16px;
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }
    .toolbar button {
      background: #f30f0f;
      color: #fff;
      border: 0;
      padding: 10px 20px;
      border-radius: 6px;
      font-weight: 700;
      cursor: pointer;
      font-size: 14px;
    }
    .toolbar button.secondary {
      background: #121315;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 2px solid #e5e7eb;
      padding-bottom: 22px;
      margin-bottom: 28px;
    }
    .header img {
      max-height: 58px;
      width: auto;
    }
    .doc-meta {
      text-align: right;
      font-size: 13px;
      color: #4b5563;
    }
    .doc-meta strong {
      display: block;
      font-size: 15px;
      color: #f30f0f;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .hero {
      display: grid;
      grid-template-columns: 260px 1fr;
      gap: 28px;
      align-items: center;
      margin-bottom: 30px;
    }
    .hero-img {
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      padding: 16px;
      text-align: center;
      background: #fafafa;
    }
    .hero-img img {
      max-width: 100%;
      max-height: 210px;
      object-fit: contain;
    }
    .badge-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 10px;
    }
    .badge {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 4px;
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
    }
    .badge-red { background: #fee2e2; color: #dc2626; }
    .badge-dark { background: #121315; color: #ffffff; }
    h1 { font-size: 28px; color: #121315; margin-bottom: 8px; }
    .subtitle { font-size: 15px; color: #4b5563; margin-bottom: 12px; }
    .summary { font-size: 14px; color: #374151; }
    h2 {
      font-size: 17px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #121315;
      border-left: 4px solid #f30f0f;
      padding-left: 10px;
      margin: 26px 0 14px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13.5px;
      margin-bottom: 20px;
    }
    th, td {
      border: 1px solid #e5e7eb;
      padding: 10px 14px;
      text-align: left;
    }
    th {
      width: 34%;
      background: #f8fafc;
      font-weight: 700;
      color: #121315;
    }
    .two-col {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 24px;
    }
    ul {
      padding-left: 18px;
      font-size: 13.5px;
      color: #374151;
    }
    ul li { margin-bottom: 6px; }
    .footer {
      margin-top: 34px;
      padding-top: 18px;
      border-top: 2px solid #e5e7eb;
      display: flex;
      justify-content: space-between;
      font-size: 12.5px;
      color: #4b5563;
    }
    @media print {
      body { background: #fff; padding: 0; }
      .sheet { box-shadow: none; padding: 20px; }
      .toolbar { display: none; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button onclick="window.print()">Print / Save as PDF</button>
  </div>
  <div class="sheet">
    <div class="header">
      <img src="${logoUrl}" alt="${COMPANY_INFO.name}" />
      <div class="doc-meta">
        <strong>Technical Specification Datasheet</strong>
        <div>Document Ref: ${product.modelCode || product.id.toUpperCase()}</div>
        <div>Certification: ${product.certification}</div>
      </div>
    </div>

    <div class="hero">
      <div class="hero-img">
        <img src="${imageUrl}" alt="${product.title}" />
      </div>
      <div>
        <div class="badge-row">
          <span class="badge badge-red">${product.categoryLabel}</span>
          <span class="badge badge-dark">Capacity: ${product.capacity}</span>
        </div>
        <h1>${product.title}</h1>
        <p class="subtitle"><strong>${product.shortDesc}</strong></p>
        <p class="summary">${product.longDescription || product.description}</p>
      </div>
    </div>

    <h2>Technical Specifications</h2>
    <table>
      <tbody>
        ${specsRows}
      </tbody>
    </table>

    <div class="two-col">
      <div>
        <h2>Key Features &amp; Engineering</h2>
        <ul>${featuresList}</ul>
      </div>
      <div>
        <h2>Industry Applications</h2>
        <ul>${appsList}</ul>
      </div>
    </div>

    <div class="footer">
      <div>
        <strong>${COMPANY_INFO.name}</strong><br />
        ${COMPANY_INFO.fullAddress} | Branches: Lusaka, Kitwe, Ndola, Choma
      </div>
      <div style="text-align:right;">
        <strong>Tel:</strong> ${COMPANY_INFO.phonePrimary} / ${COMPANY_INFO.phoneMobile}<br />
        <strong>Email:</strong> ${COMPANY_INFO.email} | www.globalweighing.co.zm
      </div>
    </div>
  </div>
</body>
</html>`;
}

export async function downloadProductDatasheet(product) {
  try {
    const res = await fetch('/api/v1/public/datasheet.pdf', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(product || {}),
    });
    if (!res.ok) throw new Error('Failed to generate PDF datasheet');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const slug = (product?.modelCode || product?.id || 'product').toString().replace(/[^a-zA-Z0-9_-]+/g, '-');
    a.href = url;
    a.download = `Global-Weighing-${slug}-Datasheet.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  } catch (err) {
    printProductDatasheet(product);
  }
}

export function printProductDatasheet(product) {
  const html = buildDatasheetHtml(product);
  const win = window.open('', '_blank');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
  }
}
