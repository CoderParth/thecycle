// popup.js

let cycle = [];
let scheduleOpen = false;

// ── Clock
function updateClock() {
  const now = new Date();
  let h = now.getHours();
  const m = String(now.getMinutes()).padStart(2, "0");
  const ampm = h >= 12 ? "pm" : "am";
  h = h % 12 === 0 ? 12 : h % 12;
  document.getElementById("clock").textContent = `${h}:${m} ${ampm}`;
}

// ── Hero block
function renderHero(block) {
  const area = document.getElementById("heroArea");
  if (!block) {
    area.innerHTML = `
      <div class="no-block">
        <div class="big">🌙</div>
        <div>Outside your active cycle.</div>
        <div style="margin-top:4px; font-size:11px;">Rest up — a new cycle begins at wake time.</div>
      </div>`;
    return;
  }

  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const elapsed = nowMin - block.startMin;
  const pct = Math.min(100, Math.max(0, Math.round((elapsed / block.durationMin) * 100)));
  const remaining = block.endMin - nowMin;
  const remText = remaining <= 1 ? "ending soon" : `${remaining} min left`;

  area.innerHTML = `
    <div class="hero type-${block.type}">
      <div class="hero-label">right now</div>
      <div class="hero-title"><span class="hero-emoji">${block.emoji}</span>${block.label}</div>
      <div class="hero-time">${block.startLabel} – ${block.endLabel}</div>
      <div class="hero-tip">${block.tip}</div>
      <div class="progress-bar">
        <div class="progress-fill" style="width:${pct}%"></div>
      </div>
      <div class="progress-label">${pct}% through · ${remText}</div>
    </div>`;
}

// ── Next up
function renderNextUp(cycle) {
  const area = document.getElementById("nextUpArea");
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const next = cycle.find(b => b.startMin > nowMin);

  if (!next) { area.innerHTML = ""; return; }

  const minsAway = next.startMin - nowMin;
  const awayText = minsAway < 60
    ? `in ${minsAway} min`
    : `at ${next.startLabel}`;

  area.innerHTML = `
    <div class="next-up type-${next.type}">
      <span class="next-up-label">next →</span>
      <span class="next-up-block">${next.emoji} ${next.label}</span>
      <span class="next-up-time">${awayText}</span>
    </div>`;
}

// ── Full schedule
function renderSchedule(cycle) {
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const list = document.getElementById("scheduleList");

  list.innerHTML = cycle.map(block => {
    const isCurrent = nowMin >= block.startMin && nowMin < block.endMin;
    const isPast = nowMin >= block.endMin;
    const cls = `block-row type-${block.type}${isCurrent ? " active" : ""}${isPast ? " past" : ""}`;

    return `
      <div class="${cls}">
        <div class="block-dot"></div>
        <div class="block-row-info">
          <div class="block-row-name">${block.emoji} ${block.label}</div>
          <div class="block-row-time">${block.startLabel} – ${block.endLabel}</div>
        </div>
        ${isCurrent ? '<div class="active-pip"></div>' : ""}
      </div>`;
  }).join("");
}

// ── Toggle schedule
document.getElementById("scheduleToggle").addEventListener("click", () => {
  scheduleOpen = !scheduleOpen;
  document.getElementById("scheduleList").classList.toggle("visible", scheduleOpen);
  document.getElementById("toggleArrow").classList.toggle("open", scheduleOpen);
});

// ── Save wake time
document.getElementById("saveBtn").addEventListener("click", () => {
  const val = document.getElementById("wakeInput").value; // "HH:MM"
  if (!val) return;
  chrome.storage.sync.set({ wakeTime: val.replace(":", ":") }, () => {
    const toast = document.getElementById("savedToast");
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), 2000);
    // Rebuild cycle with new time
    const [h, m] = val.split(":").map(Number);
    cycle = buildCycle(h, m);
    renderAll();
  });
});

// ── Load saved wake time
function loadAndRender() {
  chrome.storage.sync.get(["wakeTime"], r => {
    const wakeStr = r.wakeTime || "07:00";
    document.getElementById("wakeInput").value = wakeStr;
    const { hour, min } = parseWakeTime(wakeStr);
    cycle = buildCycle(hour, min);
    renderAll();
  });
}

function renderAll() {
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const current = cycle.find(b => nowMin >= b.startMin && nowMin < b.endMin) || null;
  renderHero(current);
  renderNextUp(cycle);
  renderSchedule(cycle);
}

// ── Init
updateClock();
setInterval(updateClock, 10000);
setInterval(renderAll, 30000); // refresh every 30s
loadAndRender();
