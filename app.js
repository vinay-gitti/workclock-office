const hourSelect = document.getElementById('hourSelect');
const minuteSelect = document.getElementById('minuteSelect');
const periodSelect = document.getElementById('periodSelect');
const regularTime = document.getElementById('regularTime');
const superTime = document.getElementById('superTime');
const nextDayNote = document.getElementById('nextDayNote');
const regularDuration = document.getElementById('regularDuration');
const superLabel = document.getElementById('superLabel');
const superDuration = document.getElementById('superDuration');
const workHours = document.getElementById('workHours');
const workMinutes = document.getElementById('workMinutes');
const superHours = document.getElementById('superHours');
const superMinutes = document.getElementById('superMinutes');
const superCount = document.getElementById('superCount');
const usedToday = document.getElementById('usedToday');

const STORAGE_KEY = 'workClockTceInTime'; // Original key, kept so existing users keep today's time.
const RULES_KEY = 'workClockRules';
const USED_KEY = 'workClockSuperPowerDates';
const DEFAULT_RULES = { work: 510, superpower: 420, count: 3 }; // Durations in minutes.

function localDateKey() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function populatePickers() {
  for (let hour = 1; hour <= 12; hour++) {
    const option = document.createElement('option');
    option.value = String(hour);
    option.textContent = String(hour).padStart(2, '0');
    hourSelect.appendChild(option);
  }
  for (let minute = 0; minute < 60; minute++) {
    const option = document.createElement('option');
    option.value = String(minute);
    option.textContent = String(minute).padStart(2, '0');
    minuteSelect.appendChild(option);
  }
}

function addOptions(select, from, to, step, label) {
  for (let value = from; value <= to; value += step) {
    select.appendChild(new Option(label(value), String(value)));
  }
}

function populateRules() {
  [workHours, superHours].forEach(select => addOptions(select, 1, 16, 1, value => `${value} hr`));
  [workMinutes, superMinutes].forEach(select => addOptions(select, 0, 55, 5, value => `${String(value).padStart(2, '0')} min`));
  addOptions(superCount, 1, 31, 1, String);
}

function getRules() {
  return {
    work: Number(workHours.value) * 60 + Number(workMinutes.value),
    superpower: Number(superHours.value) * 60 + Number(superMinutes.value),
    count: Number(superCount.value)
  };
}

function setRules(rules) {
  workHours.value = String(Math.floor(rules.work / 60));
  workMinutes.value = String(rules.work % 60);
  superHours.value = String(Math.floor(rules.superpower / 60));
  superMinutes.value = String(rules.superpower % 60);
  superCount.value = String(rules.count);
}

function isValidRules(rules) {
  const validDuration = value => Number.isInteger(value) && value >= 60 && value <= 1015 && value % 5 === 0;
  return Boolean(rules) && validDuration(rules.work) && validDuration(rules.superpower)
    && Number.isInteger(rules.count) && rules.count >= 1 && rules.count <= 31;
}

function loadRules() {
  try {
    const saved = JSON.parse(localStorage.getItem(RULES_KEY) || 'null');
    if (isValidRules(saved)) return saved;
  } catch (error) { /* Use the default rules if saved data cannot be read. */ }
  return DEFAULT_RULES;
}

function handleRulesChange() {
  try { localStorage.setItem(RULES_KEY, JSON.stringify(getRules())); } catch (error) { /* Storage may be unavailable in private browsing. */ }
  calculate();
}

function formatDuration(totalMinutes) {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const hoursText = `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  return minutes ? `${hoursText} ${minutes} minutes` : hoursText;
}

function getSelectedMinutes() {
  let hour = Number(hourSelect.value) % 12;
  if (periodSelect.value === 'PM') hour += 12;
  return hour * 60 + Number(minuteSelect.value);
}

function setSelectedTime(hours24, minutes) {
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hour12 = hours24 % 12 || 12;
  hourSelect.value = String(hour12);
  minuteSelect.value = String(minutes);
  periodSelect.value = period;
}

function formatTime(totalMinutes) {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const hours24 = Math.floor(normalized / 60);
  const minutes = normalized % 60;
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 || 12;
  return `${String(hours12).padStart(2, '0')}:${String(minutes).padStart(2, '0')} <small>${period}</small>`;
}

function saveTodayTime() {
  const saved = { date: localDateKey(), minutes: getSelectedMinutes() };
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(saved)); } catch (error) { /* Storage may be unavailable in private browsing. */ }
}

function loadUsedDates(fallback) {
  try {
    const saved = JSON.parse(localStorage.getItem(USED_KEY) || '[]');
    return Array.isArray(saved) ? saved.filter(date => typeof date === 'string') : [];
  } catch (error) { return fallback; /* Storage may be unavailable or unreadable. */ }
}

function handleUsedChange() {
  const today = localDateKey();
  const month = today.slice(0, 7);
  // Only this month is needed, so older dates are dropped here.
  usedDates = loadUsedDates(usedDates).filter(date => date.startsWith(month) && date !== today);
  if (usedToday.checked) usedDates.push(today);
  try { localStorage.setItem(USED_KEY, JSON.stringify(usedDates)); } catch (error) { /* Storage may be unavailable in private browsing. */ }
  calculate();
}

function renderSuperPowerUse(count) {
  const today = localDateKey();
  const used = new Set(usedDates.filter(date => date.startsWith(today.slice(0, 7)))).size;
  const left = Math.max(0, count - used);
  usedToday.checked = usedDates.includes(today);
  usedToday.disabled = left === 0 && !usedToday.checked;
  superDuration.textContent = used
    ? `${left} of ${count} left this month`
    : `Available ${count} ${count === 1 ? 'time' : 'times'} per month`;
}

function calculate() {
  const start = getSelectedMinutes();
  const rules = getRules();
  regularTime.innerHTML = formatTime(start + rules.work);
  superTime.innerHTML = formatTime(start + rules.superpower);
  regularDuration.textContent = formatDuration(rules.work);
  superLabel.textContent = `SUPERPOWER OF ${formatDuration(rules.superpower).toUpperCase()}`;
  renderSuperPowerUse(rules.count);

  const regularNextDay = start + rules.work >= 1440;
  const superNextDay = start + rules.superpower >= 1440;
  if (regularNextDay && superNextDay) nextDayNote.textContent = 'Both exits fall on the following day.';
  else if (regularNextDay) nextDayNote.textContent = 'Regular exit falls on the following day.';
  else if (superNextDay) nextDayNote.textContent = 'SuperPower exit falls on the following day.';
  else nextDayNote.textContent = '';
}

function handleTimeChange() {
  saveTodayTime();
  calculate();
}

populatePickers();
populateRules();
setRules(loadRules());
let usedDates = loadUsedDates([]);

let initialMinutes = 9 * 60 + 16; // Default in-time when no time has been saved for today.
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
  if (saved && saved.date === localDateKey() && Number.isInteger(saved.minutes) && saved.minutes >= 0 && saved.minutes < 1440) {
    initialMinutes = saved.minutes;
  }
} catch (error) { /* Use the default time if saved data cannot be read. */ }
setSelectedTime(Math.floor(initialMinutes / 60), initialMinutes % 60);

[hourSelect, minuteSelect, periodSelect].forEach(control => control.addEventListener('change', handleTimeChange));
[workHours, workMinutes, superHours, superMinutes, superCount].forEach(control => control.addEventListener('change', handleRulesChange));
usedToday.addEventListener('change', handleUsedChange);
// Refresh when the app is reopened, so a new day or month is picked up.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  usedDates = loadUsedDates(usedDates);
  calculate();
});
document.getElementById('resetRules').addEventListener('click', () => {
  setRules(DEFAULT_RULES);
  handleRulesChange();
});
document.getElementById('nowButton').addEventListener('click', () => {
  const now = new Date();
  setSelectedTime(now.getHours(), now.getMinutes());
  handleTimeChange();
});
calculate();
