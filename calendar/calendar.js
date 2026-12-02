// Date page: pick any date and see the LLP and Book Distribution results
// the main page showed on that date. The main page shows *yesterday's*
// entries under today's date, so picking 02/12 reads Data Entry rows
// dated 01/12 while the page keeps showing 02/12. The Airtable report
// tables only roll up yesterday, so this page reads the raw Data Entry
// rows and repeats the same rollup in the browser: SUM each field per
// linked devotee.

const DEDICATION = "for the pleasure of Their Lordships Sri Sri Radha Madan Mohan, Sri Sri Nitai Gauranga, " +
  "Sri Sri Srinivas Govinda, Sri Sri Prahlad Narasimha and Srila Prabhupada";

const picker = document.getElementById("datePicker");
const badge = document.getElementById("dateBadge");
const subtitle = document.getElementById("subtitle");
const output = document.getElementById("output");

// A date in the viewer's local time (IST for the devotees), as YYYY-MM-DD.
function localISO(date) {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function toDisplayDate(iso) {
  const [yyyy, mm, dd] = iso.split("-");
  return `${dd}/${mm}/${yyyy}`;
}

function isValidISODate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

// The day before `iso`, as YYYY-MM-DD (01/03 → 28/02 or 29/02, 01/01 → 31/12).
function previousDayISO(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return localISO(new Date(y, m - 1, d - 1));
}

const todayISO = localISO(new Date());
picker.max = todayISO;

// 🔹 Devotees: names and display order (same order as the main page).
//    Fetched once and reused for every date.
let devoteesPromise = null;
function loadDevotees() {
  if (!devoteesPromise) {
    const params = new URLSearchParams({ view: DEVOTEES_VIEW });
    params.append("fields[]", "Name");
    const url = `https://api.airtable.com/v0/${BASE_ID}/${DEVOTEES_TABLE}?${params}`;
    devoteesPromise = fetchAllRecords(url)
      .then(records => records.map(r => ({ id: r.id, name: r.fields["Name"] || "" })))
      .catch(err => { devoteesPromise = null; throw err; });
  }
  return devoteesPromise;
}

// 🔹 Data Entry rows for one date. `iso` is validated before it gets here.
function loadEntries(iso) {
  const params = new URLSearchParams({
    filterByFormula: `DATETIME_FORMAT({Date},'YYYY-MM-DD')='${iso}'`,
  });
  ["Devotee", "Devotees", "Number of Contacts", "Laxmi Points", "Book Points", "Sales Points"]
    .forEach(f => params.append("fields[]", f));
  const url = `https://api.airtable.com/v0/${BASE_ID}/${DATA_ENTRY_TABLE}?${params}`;
  return fetchAllRecords(url);
}

// 🔹 The rollup: every entry's figures are added to each devotee it links
//    to (exactly as an Airtable SUM rollup counts it). Entries with no
//    linked devotee are not counted, as in Airtable.
function aggregate(devotees, entries) {
  const totals = new Map();
  const fallbackNames = new Map();

  entries.forEach(record => {
    const f = record.fields;
    const ids = Array.isArray(f["Devotees"]) ? f["Devotees"] : [];
    ids.forEach(id => {
      const t = totals.get(id) || { contacts: 0, laxmi: 0, book: 0, sales: 0 };
      t.contacts += Number(f["Number of Contacts"]) || 0;
      t.laxmi += Number(f["Laxmi Points"]) || 0;
      t.book += Number(f["Book Points"]) || 0;
      t.sales += Number(f["Sales Points"]) || 0;
      totals.set(id, t);
      if (!fallbackNames.has(id)) fallbackNames.set(id, getVal(f["Devotee"]));
    });
  });

  // Main-page order first; any devotee missing from that view goes last.
  const ordered = devotees.filter(d => totals.has(d.id));
  totals.forEach((_, id) => {
    if (!devotees.some(d => d.id === id)) ordered.push({ id, name: fallbackNames.get(id) || "" });
  });

  const rows = ordered.map(d => ({ devotee: d.name, ...totals.get(d.id) }));

  return {
    llpRows: rows
      .filter(r => r.contacts > 0 || r.laxmi > 0)
      .map(r => ({ devotee: r.devotee, contacts: r.contacts, laxmi: r.laxmi })),
    bmRows: rows
      .filter(r => r.book > 0 || r.sales > 0)
      .map(r => ({ devotee: r.devotee, book: r.book, sales: r.sales })),
  };
}

function showMessage(text) {
  output.innerHTML = `<p class="date-message">${escapeHtml(text)}</p>`;
}

function setHeader(iso) {
  if (iso) {
    badge.textContent = toDisplayDate(iso);
    badge.hidden = false;
    subtitle.textContent = `Yesterday's Sankirtan Score results ${DEDICATION}`;
  } else {
    badge.hidden = true;
    subtitle.textContent = `Select a date to see the Sankirtan Score results ${DEDICATION}`;
  }
}

function setUrlDate(iso) {
  const url = iso ? `${location.pathname}?date=${iso}` : location.pathname;
  history.replaceState(null, "", url);
}

// Only the latest request may update the page, so quickly changing
// the date never shows an older day's results.
let requestSeq = 0;

async function showDate(iso) {
  const seq = ++requestSeq;

  if (!iso) {
    setHeader(null);
    setUrlDate(null);
    output.innerHTML = "";
    return;
  }
  if (!isValidISODate(iso)) {
    setHeader(null);
    showMessage("Please choose a valid date.");
    return;
  }
  if (iso > todayISO) {
    setHeader(null);
    showMessage("Please choose today or an earlier date.");
    return;
  }

  setHeader(iso);
  setUrlDate(iso);
  setLoading(true);

  try {
    // Same as the main page: the picked date shows the previous day's entries.
    const [devotees, entries] = await Promise.all([loadDevotees(), loadEntries(previousDayISO(iso))]);
    if (seq !== requestSeq) return;

    const { llpRows, bmRows } = aggregate(devotees, entries);
    if (llpRows.length === 0 && bmRows.length === 0) {
      showMessage(`No entries recorded for ${toDisplayDate(iso)}.`);
      return;
    }
    renderReport(llpRows, bmRows);
  } catch (err) {
    if (seq !== requestSeq) return;
    showMessage("Error loading data: " + err.message);
    console.error(err);
  }
}

picker.addEventListener("change", () => showDate(picker.value));

// 🔹 Init: open a shared link like /calendar/?date=2026-11-05 directly.
const sharedDate = new URLSearchParams(location.search).get("date");
if (sharedDate && isValidISODate(sharedDate) && sharedDate <= todayISO) {
  picker.value = sharedDate;
  showDate(sharedDate);
} else {
  setHeader(null);
}
