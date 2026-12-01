// Main page: yesterday's results from the LLP / BM Report views.
// Shared config, fetching and rendering live in common.js.

// 🗓 Show today's date in the badge immediately on page load
function setTodayBadge() {
  const el = document.getElementById("dateBadge");
  if (!el) return;
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, "0");
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const yyyy = now.getFullYear();
  el.textContent = `${dd}/${mm}/${yyyy}`;
}
setTodayBadge();

function formatDisplayTimestamp(dateObj) {
  const pad = (num) => String(num).padStart(2, "0");
  const dd = pad(dateObj.getDate());
  const mm = pad(dateObj.getMonth() + 1);
  const yyyy = dateObj.getFullYear();
  let hours = dateObj.getHours();
  const minutes = pad(dateObj.getMinutes());
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  hours = hours === 0 ? 12 : hours;
  return `${dd}/${mm}/${yyyy}, ${hours}:${minutes} ${ampm}`;
}

function updateTimestamp() {
  const stampEl = document.getElementById("downloadTimestamp");
  if (!stampEl) return;
  stampEl.textContent = `Last Updated: ${formatDisplayTimestamp(new Date())}`;
}

const AIRTABLE_LLP_URL = `https://api.airtable.com/v0/${BASE_ID}/${LLP_TABLE}?view=viwkT0wO9GWKCH5Kq`;
const AIRTABLE_BM_URL = `https://api.airtable.com/v0/${BASE_ID}/${BM_TABLE}?view=viw78MpUWkySbCpSi`;

// 🔹 Fetch Airtable Data
async function fetchData() {
  try {
    setLoading(true);

    const [llpRecords, bmRecords] = await Promise.all([
      fetchAllRecords(AIRTABLE_LLP_URL),
      fetchAllRecords(AIRTABLE_BM_URL)
    ]);

    renderTables(llpRecords, bmRecords);
    updateTimestamp();
  } catch (err) {
    document.getElementById("output").innerHTML = "Error loading data: " + err.message;
    console.error(err);
  }
}

// 🔹 Turn the report-view records into rows and render them
function renderTables(llpRecords, bmRecords) {
  const llpRows = llpRecords.map(r => ({
    devotee: getVal(r.fields["Devotee"]),
    contacts: Number(r.fields["Contacts"]) || 0,
    laxmi: Number(r.fields["Laxmi Points"]) || 0,
  }));

  const bmRows = bmRecords.map(r => ({
    devotee: getVal(r.fields["Devotee"]),
    book: Number(r.fields["Book Points"]) || 0,
    sales: Number(r.fields["Sales Points"]) || 0,
  }));

  renderReport(llpRows, bmRows);
}

// 🔹 Events
const refreshBtn = document.getElementById("refreshData");
if (refreshBtn) refreshBtn.addEventListener("click", fetchData);

// 🔹 Init
fetchData();
updateTimestamp();
setInterval(updateTimestamp, 60000);
