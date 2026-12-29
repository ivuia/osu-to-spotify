const number = new Intl.NumberFormat('en-US');

export const num = (n) => number.format(n);
export const plural = (n, one, many) => `${num(n)} ${n === 1 ? one : many}`;

// 215000 -> "3:35"
export const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

// "today at 8:14 PM", "tomorrow at 5:48 PM" ou "Dec 31 at 9:00 AM"
export function moment(ms) {
  const date = new Date(ms);
  const midnight = (time) => new Date(time).setHours(0, 0, 0, 0);
  const days = Math.round((midnight(ms) - midnight(Date.now())) / 86_400_000);
  const day = ['today', 'tomorrow'][days] ?? date.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
  return `${day} at ${date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
}

// 11400000 -> "3 h 10 min"
export function duration(ms) {
  const minutes = Math.round(ms / 60000);
  const hours = Math.floor(minutes / 60);
  return hours ? `${num(hours)} h ${minutes % 60} min` : `${minutes} min`;
}
