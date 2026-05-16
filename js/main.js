import { FlipDigit } from "./flip-digit.js";

function pad2(n) {
  return String(n).padStart(2, "0");
}

function getTimeDigits() {
  const now = new Date();
  return (
    pad2(now.getHours()) +
    pad2(now.getMinutes()) +
    pad2(now.getSeconds())
  ).split("");
}

function initButton() {
  const clock = document.querySelector(".clock");
  const button = document.getElementById("clock-button");
  if (!clock || !button) return;

  button.addEventListener("click", () => {
    const dimmed = clock.classList.toggle("is-dimmed");
    button.setAttribute("aria-pressed", String(dimmed));
  });
}

function initClock() {
  const digitRoots = document.querySelectorAll("[data-flip-digit]");
  const digits = [...digitRoots].map((el) => new FlipDigit(el));

  const update = (animate = false) => {
    const [h1, h2, m1, m2, s1, s2] = getTimeDigits();
    digits[0].setValue(h1, { animate });
    digits[1].setValue(h2, { animate });
    digits[2].setValue(m1, { animate });
    digits[3].setValue(m2, { animate });
    digits[4].setValue(s1, { animate });
    digits[5].setValue(s2, { animate });
  };

  update(false);

  setInterval(() => update(true), 1000);
}

initButton();
initClock();
