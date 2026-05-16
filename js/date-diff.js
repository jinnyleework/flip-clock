/** Elapsed-time anchor: 4 October 2021 (local midnight). */
export const START_DATE = new Date(2021, 9, 4, 0, 0, 0, 0);

/**
 * Calendar difference from `start` to `end` (years through seconds).
 * Minutes are used internally for accurate borrowing but not returned.
 */
export function calendarDiff(start, end) {
  if (end < start) {
    return { years: 0, months: 0, days: 0, hours: 0, seconds: 0 };
  }

  let years = end.getFullYear() - start.getFullYear();
  let months = end.getMonth() - start.getMonth();
  let days = end.getDate() - start.getDate();
  let hours = end.getHours() - start.getHours();
  let minutes = end.getMinutes() - start.getMinutes();
  let seconds = end.getSeconds() - start.getSeconds();

  if (seconds < 0) {
    seconds += 60;
    minutes -= 1;
  }
  if (minutes < 0) {
    minutes += 60;
    hours -= 1;
  }
  if (hours < 0) {
    hours += 24;
    days -= 1;
  }
  if (days < 0) {
    const daysInPrevMonth = new Date(end.getFullYear(), end.getMonth(), 0).getDate();
    days += daysInPrevMonth;
    months -= 1;
  }
  if (months < 0) {
    months += 12;
    years -= 1;
  }

  return { years, months, days, hours, seconds };
}
