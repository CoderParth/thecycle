// background.js — service worker
// Handles alarms and sends notifications

importScripts("./cycle.js");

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

async function getWakeTime() {
  return new Promise(resolve => {
    chrome.storage.sync.get(["wakeTime"], r => {
      resolve(r.wakeTime || "7:00");
    });
  });
}

async function scheduleAlarms() {
  await chrome.alarms.clearAll();

  const wakeTimeStr = await getWakeTime();
  const { hour, min } = parseWakeTime(wakeTimeStr);
  const cycle = buildCycle(hour, min);

  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();

  cycle.forEach(block => {
    // Alarm at block end
    if (block.endMin > nowMin) {
      const delayMs = (block.endMin - nowMin) * 60 * 1000;
      chrome.alarms.create(`end_${block.id}`, { when: Date.now() + delayMs });
    }
    // Alarm at block start
    if (block.startMin > nowMin) {
      const delayMs = (block.startMin - nowMin) * 60 * 1000;
      chrome.alarms.create(`start_${block.id}`, { when: Date.now() + delayMs });
    }
    // 10-min warning before focus blocks
    if (block.type === "focus" && block.startMin - 10 > nowMin) {
      const delayMs = (block.startMin - 10 - nowMin) * 60 * 1000;
      chrome.alarms.create(`warn_${block.id}`, { when: Date.now() + delayMs });
    }
  });

  // Re-schedule next day
  const midnight = new Date();
  midnight.setHours(24, 0, 0, 0);
  chrome.alarms.create("reschedule", { when: midnight.getTime() });
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === "reschedule") {
    await scheduleAlarms();
    return;
  }

  const wakeTimeStr = await getWakeTime();
  const { hour, min } = parseWakeTime(wakeTimeStr);
  const cycle = buildCycle(hour, min);

  const parts = alarm.name.split("_");
  const eventType = parts[0]; // start, end, warn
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

// On install or wake time change — reschedule
chrome.runtime.onInstalled.addListener(scheduleAlarms);
chrome.storage.onChanged.addListener((changes) => {
  if (changes.wakeTime) scheduleAlarms();
});

// Keep alive ping via alarm
chrome.alarms.create("keepAlive", { periodInMinutes: 1 });
