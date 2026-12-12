const timeFmt = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' });
const dayFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });

function dayLabel(date) {
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === tomorrow.toDateString()) return 'Tomorrow';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return dayFmt.format(date);
}

export function formatWindow(start, end) {
  const s = new Date(start);
  const e = new Date(end);
  const sameDay = s.toDateString() === e.toDateString();
  const startPart = `${dayLabel(s)}, ${timeFmt.format(s)}`;
  const endPart = sameDay ? timeFmt.format(e) : `${dayLabel(e)}, ${timeFmt.format(e)}`;
  return `${startPart} to ${endPart}`;
}

export function timeLeft(end, now = Date.now()) {
  const ms = new Date(end).getTime() - now;
  if (ms <= 0) return null;
  const mins = Math.floor(ms / 60000);
  if (mins < 1) return 'less than a minute left';
  if (mins < 60) return `${mins} min left`;
  const hours = Math.floor(mins / 60);
  const rest = mins % 60;
  return rest ? `${hours}h ${rest}m left` : `${hours}h left`;
}

export function formatDateTime(value) {
  const d = new Date(value);
  return `${dayLabel(d)}, ${timeFmt.format(d)}`;
}

// Value for an <input type="datetime-local"> in the user's own timezone.
export function toLocalInputValue(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export const FOOD_TYPE_LABELS = { veg: 'Veg', 'non-veg': 'Non-veg', mixed: 'Veg and non-veg' };
