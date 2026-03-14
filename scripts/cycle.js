// cycle.js — core logic, shared between popup and background

const CYCLE_TEMPLATE = [
  { offsetMin: 90, durationMin: 90, type: "focus", label: "Deep Focus", emoji: "🔥", tip: "Peak cognitive window. Code, write, solve hard problems." },
  { offsetMin: 180, durationMin: 20, type: "break", label: "Mini Break", emoji: "☕", tip: "Step away. Stretch, coffee, light admin only." },
  { offsetMin: 200, durationMin: 90, type: "focus", label: "Focus Block", emoji: "⚡", tip: "Still sharp. Slightly less intense than first block." },
  { offsetMin: 290, durationMin: 30, type: "buffer", label: "Wind Down", emoji: "🌀", tip: "Wrap up tasks, prep for lunch." },
  { offsetMin: 320, durationMin: 60, type: "rest", label: "Lunch / Rest", emoji: "🥗", tip: "Eat well. Short nap if you can — even 20 min helps." },
  { offsetMin: 380, durationMin: 90, type: "slump", label: "Afternoon Slump", emoji: "😴", tip: "Post-lunch dip. Light tasks, emails, meetings if must." },
  { offsetMin: 470, durationMin: 90, type: "focus", label: "Second Wind", emoji: "🎯", tip: "Strong creative and collaborative block. Use it." },
  { offsetMin: 560, durationMin: 20, type: "break", label: "Mini Break", emoji: "🌿", tip: "Recharge before the final push." },
  { offsetMin: 580, durationMin: 90, type: "focus", label: "Final Push", emoji: "🚀", tip: "Last productive burst. Finish strong." },
  { offsetMin: 670, durationMin: 60, type: "wind", label: "Wind Down", emoji: "🌙", tip: "Ease off. Reflect, review, light tasks only." },
];

function buildCycle(wakeHour, wakeMin) {
  const wakeMinutes = wakeHour * 60 + wakeMin;
  return CYCLE_TEMPLATE.map((block, i) => {
    const startMin = wakeMinutes + block.offsetMin;
    const endMin = startMin + block.durationMin;
    return {
      id: i,
      ...block,
      startMin,
      endMin,
      startLabel: minsToTime(startMin),
      endLabel: minsToTime(endMin),
    };
  });
}

function minsToTime(totalMins) {
  const h = Math.floor(totalMins / 60) % 24;
  const m = totalMins % 60;
  const ampm = h >= 12 ? "pm" : "am";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")} ${ampm}`;
}

function getCurrentBlock(cycle) {
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  return cycle.find(b => nowMin >= b.startMin && nowMin < b.endMin) || null;
}

function getNextBlock(cycle) {
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  return cycle.find(b => b.startMin > nowMin) || null;
}

function minutesUntil(targetMin) {
  const now = new Date();
  return targetMin - (now.getHours() * 60 + now.getMinutes());
}

// Parse "7:00" or "7:30" style strings
function parseWakeTime(str) {
  const [h, m] = str.split(":").map(Number);
  return { hour: isNaN(h) ? 7 : h, min: isNaN(m) ? 0 : m };
}
