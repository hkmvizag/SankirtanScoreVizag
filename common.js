// ─────────────────────────────────────────────────────────────
// Shared by the main page (app.js) and the date page
// (calendar/calendar.js): Airtable config, fetching, number
// formatting and the LLP / Book Distribution table renderer.
// ─────────────────────────────────────────────────────────────

// 🔐 Airtable Config
const API_KEY = "pat7JYQeNgNGcYcIb.4099069e22529c0f6953bc813565729e34b17966e17667de1c3b706b125029ce";
const BASE_ID = "appwPeoeh8VkGgbST";
const LLP_TABLE = "tblACfMsAiaAthCzI";
const BM_TABLE = "tbluv0sbdAXERUVpP";
const DATA_ENTRY_TABLE = "tblIYjbX4VHqTLbLR";
const DEVOTEES_TABLE = "tblMHy6tACiiUQINw";
const DEVOTEES_VIEW = "viwdLJuiTaObK9l5j";

async function fetchAllRecords(url) {
  let records = [];
  let offset = null;
  do {
    const separator = url.includes("?") ? "&" : "?";
    const fetchUrl = offset ? `${url}${separator}offset=${offset}` : url;
    const res = await fetch(fetchUrl, {
      headers: { Authorization: `Bearer ${API_KEY}` },
    });
    const data = await res.json();
    if (!res.ok || !data.records) {
      throw new Error(data.error?.message || "Failed to fetch table.");
    }
    records = records.concat(data.records);
    offset = data.offset;
  } while (offset);
  return records;
}

function getVal(val) {
  if (Array.isArray(val)) return val[0] !== undefined ? val[0] : "";
  return val !== undefined && val !== null ? val : "";
}

function formatNumber(num) {
  const n = Number(num) || 0;
  return n.toLocaleString("en-IN");
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function setLoading(isLoading) {
  const output = document.getElementById("output");
  if (!output) return;
  if (isLoading) {
    output.innerHTML = `
      <div class="loading-wrap">
        <div class="spinner" aria-hidden="true"></div>
        <div class="loading-text">Loading data...</div>
      </div>`;
  }
}

// 🔹 Names shown differently in the LLP Report table only
//    (the Book Distribution table keeps the plain name).
const LLP_DISPLAY_NAMES = {
  "MKGD": "Digital Marketing - MKGD",
};

function llpDisplayName(devotee) {
  const name = String(devotee ?? "").trim();
  return LLP_DISPLAY_NAMES[name] || devotee;
}

// 🔹 Render both report tables.
//    llpRows: [{ devotee, contacts, laxmi }]
//    bmRows:  [{ devotee, book, sales }]
function renderReport(llpRows, bmRows) {
  let html = "";

  // Render LLP Table
  html += `
    <h3 class="table-title">LLP Report</h3>
    <div class="results-card" style="margin-bottom: 40px;">
      <table class="results-table llp-table">
        <thead>
          <tr>
            <th>Devotee</th>
            <th>Contacts</th>
            <th>Laxmi Points</th>
          </tr>
        </thead>
        <tbody>
  `;

  let llpContactsTotal = 0;
  let llpLaxmiTotal = 0;

  llpRows.forEach(row => {
    llpContactsTotal += row.contacts;
    llpLaxmiTotal += row.laxmi;

    html += `
      <tr>
        <td>${escapeHtml(llpDisplayName(row.devotee))}</td>
        <td><span class="num">${formatNumber(row.contacts)}</span></td>
        <td><span class="num">${formatNumber(row.laxmi)}</span></td>
      </tr>
    `;
  });

  html += `
        </tbody>
        <tfoot>
          <tr class="total-row">
            <td>Total</td>
            <td><span class="num">${formatNumber(llpContactsTotal)}</span></td>
            <td><span class="num">${formatNumber(llpLaxmiTotal)}</span></td>
          </tr>
        </tfoot>
      </table>
    </div>
  `;

  // Render BM Table
  html += `
    <h3 class="table-title">Book Distribution Report</h3>
    <div class="results-card">
      <table class="results-table">
        <thead>
          <tr>
            <th>Devotee</th>
            <th>Book Points</th>
            <th>Sales Points</th>
          </tr>
        </thead>
        <tbody>
  `;

  let bmBookTotal = 0;
  let bmSalesTotal = 0;

  bmRows.forEach(row => {
    bmBookTotal += row.book;
    bmSalesTotal += row.sales;

    html += `
      <tr>
        <td>${escapeHtml(row.devotee)}</td>
        <td><span class="num">${formatNumber(row.book)}</span></td>
        <td><span class="num">${formatNumber(row.sales)}</span></td>
      </tr>
    `;
  });

  html += `
        </tbody>
        <tfoot>
          <tr class="total-row">
            <td>Total</td>
            <td><span class="num">${formatNumber(bmBookTotal)}</span></td>
            <td><span class="num">${formatNumber(bmSalesTotal)}</span></td>
          </tr>
        </tfoot>
      </table>
    </div>
  `;

  document.getElementById("output").innerHTML = html;
  equalizeNumberWidths();
}

// 🔹 Give every number in a column the same width so that units sit
//    under units and thousands under thousands, while the block of
//    figures stays centred in the column.
function equalizeNumberWidths() {
  document.querySelectorAll(".results-table").forEach(table => {
    const columns = {};
    table.querySelectorAll("td .num").forEach(span => {
      const index = span.parentElement.cellIndex;
      (columns[index] = columns[index] || []).push(span);
    });
    Object.values(columns).forEach(spans => {
      spans.forEach(s => { s.style.width = ""; });
      const widest = Math.max(...spans.map(s => s.getBoundingClientRect().width));
      spans.forEach(s => { s.style.width = widest + "px"; });
    });
  });
}

// Re-measure when the layout changes (font sizes shift at breakpoints).
let numAlignTimer = null;
window.addEventListener("resize", () => {
  clearTimeout(numAlignTimer);
  numAlignTimer = setTimeout(equalizeNumberWidths, 150);
});
