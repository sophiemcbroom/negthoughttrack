// script.js — Negative Thought Tracker (localStorage + dot plot via Chart.js)

const STORAGE_KEY = "pmdd_entries";

// -------------------------------
// Grab elements from the page
// -------------------------------
const severeBtn = document.getElementById("severeBtn");
const moderateBtn = document.getElementById("moderateBtn");
const mildBtn = document.getElementById("mildBtn");

const formSection = document.getElementById("formSection");
const submitBtn = document.getElementById("submitEntry");

const drinkingInput = document.getElementById("drinking");
const periodInput = document.getElementById("period");
const notesInput = document.getElementById("notes");

const entriesList = document.getElementById("entries");

// Chart instance (so we can destroy + redraw)
let dotChart = null;

// which button was pressed last
let currentSeverity = null;

// -------------------------------
// Storage helpers
// -------------------------------
function getEntries() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.log("Could not parse localStorage entries:", e);
    return [];
  }
}

function saveEntries(entries) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

// -------------------------------
// UI rendering: list of entries
// -------------------------------
function renderEntries() {
  if (!entriesList) {
    console.log("Missing #entries element in index.html");
    return;
  }

  const entries = getEntries();

  // newest first (nice for viewing)
  const sorted = [...entries].sort(
    (a, b) => new Date(b.timestamp) - new Date(a.timestamp)
  );

  entriesList.innerHTML = "";

  if (sorted.length === 0) {
    const li = document.createElement("li");
    li.textContent = "(no entries yet)";
    entriesList.appendChild(li);
    return;
  }

  sorted.forEach((entry) => {
    const li = document.createElement("li");

    const ts = entry.timestamp ? new Date(entry.timestamp) : null;
    const niceTime = ts ? ts.toLocaleString() : "Unknown time";
    const sev = (entry.severity || "unknown").toUpperCase();

    li.innerHTML = `
      <strong>${sev}</strong> — ${niceTime}<br/>
      Days since period: ${entry.daysSincePeriod ?? "N/A"}<br/>
      Drinking: ${entry.drinking ?? "N/A"}<br/>
      ${entry.notes ? entry.notes : "No notes"}
      <hr/>
    `;

    entriesList.appendChild(li);
  });
}

// -------------------------------
// Chart rendering: dot plot
// -------------------------------
function renderDotChart() {
  const entries = getEntries();

  // dayMap: { "YYYY-MM-DD": [entry, entry, ...] }
  const dayMap = {};

  entries.forEach((e) => {
    const d = new Date(e.timestamp);
    const day =
      d.getFullYear() +
      "-" +
      String(d.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(d.getDate()).padStart(2, "0");

    if (!dayMap[day]) dayMap[day] = [];
    dayMap[day].push(e);
  });

  const days = Object.keys(dayMap).sort();

  // One list of points total (NOT split by severity)
  const points = [];

  days.forEach((day, xIndex) => {
    // oldest at bottom, newest at top
    const dayEntries = dayMap[day].slice().sort((a, b) => {
      return new Date(a.timestamp) - new Date(b.timestamp);
    });

    dayEntries.forEach((entry, i) => {
      points.push({
        x: xIndex,
        y: i + 1,                // <-- this is what makes it go 1..6 total
        severity: entry.severity, // for coloring
        timestamp: entry.timestamp
      });
    });
  });

  const canvas = document.getElementById("dotChart");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");

  if (dotChart) dotChart.destroy();

  dotChart = new Chart(ctx, {
    type: "scatter",
    data: {
      datasets: [
        {
          label: "Thoughts",
          data: points,
          pointRadius: 5,
          backgroundColor: (context) => {
            const s = context.raw?.severity;
            if (s === "severe") return "red";
            if (s === "moderate") return "orange";
            return "gold";
          }
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            title: (items) => {
              const x = items?.[0]?.raw?.x;
              return typeof x === "number" ? (days[x] || "") : "";
            },
            label: (item) => {
              const raw = item.raw || {};
              const sev = (raw.severity || "").toUpperCase();
              return `${sev} (Thought #${raw.y})`;
            }
          }
        }
      },
      scales: {
        x: {
          ticks: { callback: (value) => days[value] || "" },
          title: { display: true, text: "Date" }
        },
        y: {
          beginAtZero: true,
          max: 20,
          ticks: { stepSize: 1 },
          title: { display: true, text: "Thought # (stacked)" }
        }
      }
    }
  });
}

// -------------------------------
// Button / form behavior
// -------------------------------
function handleSeverityClick(level) {
  currentSeverity = level;
  if (formSection) formSection.style.display = "block";
}

if (severeBtn) severeBtn.onclick = () => handleSeverityClick("severe");
if (moderateBtn) moderateBtn.onclick = () => handleSeverityClick("moderate");
if (mildBtn) mildBtn.onclick = () => handleSeverityClick("mild");

// Save entry
if (submitBtn) {
  submitBtn.onclick = () => {
    if (!currentSeverity) return;

    const entry = {
      severity: currentSeverity,
      timestamp: new Date().toISOString(),
      drinking: drinkingInput ? drinkingInput.value : "",
      daysSincePeriod: periodInput ? Number(periodInput.value) : null,
      notes: notesInput ? notesInput.value : "",
    };

    const entries = getEntries();
    entries.push(entry);
    saveEntries(entries);

    // Reset inputs
    if (drinkingInput) drinkingInput.value = "";
    if (periodInput) periodInput.value = "";
    if (notesInput) notesInput.value = "";
    if (formSection) formSection.style.display = "none";

    // Update UI
    renderEntries();
    renderDotChart();
  };
}

// -------------------------------
// Initial render (after page loads)
// -------------------------------
renderEntries();
renderDotChart();