import { FlipDigit } from "./flip-digit.js";
import { calendarDiff, START_DATE } from "./date-diff.js";

function pad2(n) {
  return String(Math.max(0, n)).padStart(2, "0").slice(-2);
}

function getElapsedDigits() {
  const { years, months, days, hours, seconds } = calendarDiff(
    START_DATE,
    new Date()
  );
  return [
    ...pad2(years),
    ...pad2(months),
    ...pad2(days),
    ...pad2(hours),
    ...pad2(seconds),
  ];
}

function initCountdown() {
  const digitRoots = document.querySelectorAll("[data-flip-digit]");
  const digits = [...digitRoots].map((el) => new FlipDigit(el));

  const update = (animate = false) => {
    const chars = getElapsedDigits();
    chars.forEach((char, i) => digits[i].setValue(char, { animate }));
  };

  update(false);
  setInterval(() => update(true), 1000);
}

initCountdown();
