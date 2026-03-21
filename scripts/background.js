// background.js — service worker
// Handles alarms and sends notifications

importScripts("./cycle.js");

/**
 * Grace time: When Chrome is closed early, If the difference between the time chrome was closed,
 * and the time when notification was supposed to fire is greater than 2 minutes, 
 * then the notification is skipped silently.
 **/
const GRACE_MS = 2 * 60 * 1000;

const BLOCK_END_MESSAGES = {
  focus: ["🔥 Solid work. Time for a break — you earned it.", "Block done. Step away, reset, come back fresh."],
  break: ["Break's over. Ease back in.", "Time to shift gears again."],
  slump: ["Slump block ending. Your second wind is coming.", "Energy picking up — get ready."],
  rest: ["Rest done. Second wind incoming 💪", "Back to it — you're recharged."],
  wind: ["Day winding down. Nice work.", "Almost there — finish line in sight."],
  buffer: ["Wrap it up and prep for lunch.", "Transition time."],
};

const BLOCK_START_MESSAGES = {
  focus: ["🔥 High focus starting. Lock in.", "Deep work window is open. Close the tabs.", "🎯 This is your best window. Use it."],
  break: ["☕ Mini break time. Actually step away.", "Break. Not a scroll break — a real break."],
  slump: ["😴 Afternoon slump zone. Keep it light.", "Low energy expected — go easy on yourself."],
  rest: ["🥗 Lunch break. Eat. Rest if you can.", "Recharge time."],
  wind: ["🌙 Winding down. Reflect on the day.", "Easy tasks only from here."],
  focus_warning: ["⏰ Focus block in 10 min — wrap up and prepare.", "🎯 10 minutes to your next deep work block."],
};

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function todayStr() {
  return new Date().toISOString().slice(0, 10); // Format: "2025-06-15"
}

async function getScheduledDate() {
  return new Promise(resolve => {
    chrome.storage.local.get(["scheduledDate"], r => resolve(r.scheduledDate || null));
  });
}

async function setScheduledDate(date) {
  return new Promise(resolve => {
    chrome.storage.local.set({ scheduledDate: date }, resolve);
  });
}

// Called on startup — check if today already has a schedule
async function onChromeOpen() {
  const scheduledDate = await getScheduledDate();
  const today = todayStr();

  if (scheduledDate === today) { // Already scheduled for today, nothing to do
    return;
  }

  // New day — clear any leftover alarms and prompt user
  await chrome.alarms.clearAll();
  chrome.alarms.create("keepAlive", { periodInMinutes: 1 });

  chrome.notifications.create("set-wake-time", {
    type: "basic",
    iconUrl: "../assets/icon128.png",
    title: "☀️ Good morning! Set your wake time",
    message: "Open the extension to set your wake up time and get your day's schedule.",
    priority: 2,
  });
}

async function scheduleAlarms(wakeTimeStr) {
  await chrome.alarms.clearAll();
  chrome.alarms.create("keepAlive", { periodInMinutes: 1 });

  const { hour, min } = parseWakeTime(wakeTimeStr);
  const cycle = buildCycle(hour, min);
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();

  cycle.forEach(block => {
    if (block.endMin > nowMin) {
      const delayMs = (block.endMin - nowMin) * 60 * 1000;
      chrome.alarms.create(`end_${block.id}`, { when: Date.now() + delayMs });
    }
    if (block.startMin > nowMin) {
      const delayMs = (block.startMin - nowMin) * 60 * 1000;
      chrome.alarms.create(`start_${block.id}`, { when: Date.now() + delayMs });
    }
    if (block.type === "focus" && block.startMin - 10 > nowMin) {
      const delayMs = (block.startMin - 10 - nowMin) * 60 * 1000;
      chrome.alarms.create(`warn_${block.id}`, { when: Date.now() + delayMs });
    }
  });

  // Mark today as scheduled so we don't re-prompt on restart
  await setScheduledDate(todayStr());
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === "keepAlive" || alarm.name === "reschedule") return;

  // Grace window — skip if Chrome was closed and we're late
  const firedLateBy = Date.now() - alarm.scheduledTime;
  if (firedLateBy > GRACE_MS) return;

  // Get today's stored wake time
  const result = await new Promise(resolve =>
    chrome.storage.local.get(["wakeTimeForDate", "scheduledDate"], resolve)
  );

  if (result.scheduledDate !== todayStr()) return; // stale

  const wakeTimeStr = result.wakeTimeForDate;
  if (!wakeTimeStr) return;

  const { hour, min } = parseWakeTime(wakeTimeStr);
  const cycle = buildCycle(hour, min);

  const parts = alarm.name.split("_");
  const eventType = parts[0];
  const blockId = parseInt(parts[1]);
  const block = cycle[blockId];
  if (!block) return;

  let title = "", body = "";
  if (eventType === "end") {
    title = `${block.emoji} ${block.label} done`;
    body = pick(BLOCK_END_MESSAGES[block.type] || ["Time's up."]);
  } else if (eventType === "start") {
    title = `${block.emoji} ${block.label}`;
    body = pick(BLOCK_START_MESSAGES[block.type] || ["Block starting now."]);
  } else if (eventType === "warn") {
    title = "⏰ Focus block starting soon";
    body = pick(BLOCK_START_MESSAGES["focus_warning"]);
  }

  chrome.notifications.create({
    type: "basic",
    iconUrl: "../assets/icon128.png",
    title,
    message: body,
    priority: 2,
  });
});

// On install — just set up keepAlive, don't schedule anything
chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create("keepAlive", { periodInMinutes: 1 });
});

// Every time the service worker wakes up (Chrome opens, tab opens, etc.)
chrome.runtime.onStartup.addListener(onChromeOpen);

// When user saves wake time from the popup
chrome.storage.onChanged.addListener((changes, area) => {
  if (changes.wakeTime && area === "sync") {
    const wakeTimeStr = changes.wakeTime.newValue;
    // Save it locally tied to today so alarm handler can read it
    chrome.storage.local.set({ wakeTimeForDate: wakeTimeStr }, () => {
      scheduleAlarms(wakeTimeStr);
    });
  }
});

chrome.alarms.create("keepAlive", { periodInMinutes: 1 });
