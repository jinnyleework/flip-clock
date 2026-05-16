const FLIP_PHASE_MS = 420;

/**
 * One split-flap digit with a two-phase 3D fold (top down, then bottom up).
 */
export class FlipDigit {
  constructor(root) {
    this.root = root;
    this.current = null;
    this.isFlipping = false;
    this.pending = null;

    root.innerHTML = `
      <div class="flip-digit__inner">
        <div class="flip-digit__half flip-digit__half--top" data-static-top>
          <span class="flip-digit__text" data-text-top></span>
        </div>
        <div class="flip-digit__half flip-digit__half--bottom" data-static-bottom>
          <span class="flip-digit__text" data-text-bottom></span>
        </div>
        <div class="flip-digit__flap flip-digit__flap--top" data-flap-top aria-hidden="true">
          <span class="flip-digit__text" data-flap-top-text></span>
        </div>
        <div class="flip-digit__flap flip-digit__flap--bottom" data-flap-bottom aria-hidden="true">
          <span class="flip-digit__text" data-flap-bottom-text></span>
        </div>
      </div>
    `;

    this.textTop = root.querySelector("[data-text-top]");
    this.textBottom = root.querySelector("[data-text-bottom]");
    this.flapTopText = root.querySelector("[data-flap-top-text]");
    this.flapBottomText = root.querySelector("[data-flap-bottom-text]");
    this.flapTop = root.querySelector("[data-flap-top]");
    this.flapBottom = root.querySelector("[data-flap-bottom]");
    this.safetyTimer = null;
  }

  setValue(next, { animate = true } = {}) {
    const digit = String(next);
    if (this.current === null) {
      this.renderStatic(digit);
      this.current = digit;
      return;
    }
    if (digit === this.current) return;

    if (this.isFlipping) {
      this.pending = { digit, animate };
      return;
    }

    const shouldAnimate =
      animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!shouldAnimate) {
      this.renderStatic(digit);
      this.current = digit;
      return;
    }

    this.flip(digit);
  }

  renderStatic(digit) {
    this.textTop.textContent = digit;
    this.textBottom.textContent = digit;
  }

  clearFlipClasses() {
    this.root.classList.remove("is-flipping-top", "is-flipping-bottom");
  }

  flip(next) {
    const prev = this.current;
    this.isFlipping = true;

    this.renderStatic(prev);
    this.flapTopText.textContent = prev;
    this.flapBottomText.textContent = next;

    this.clearFlipClasses();
    void this.root.offsetWidth;
    this.root.classList.add("is-flipping-top");

    this.onTopEnd = (event) => {
      if (event.target !== this.flapTop || event.animationName !== "flip-fold-down") return;
      this.detachFlipListeners();

      this.textTop.textContent = next;
      this.root.classList.remove("is-flipping-top");
      void this.root.offsetWidth;
      this.root.classList.add("is-flipping-bottom");
      this.flapBottom.addEventListener("animationend", this.onBottomEnd);
    };

    this.onBottomEnd = (event) => {
      if (event.target !== this.flapBottom || event.animationName !== "flip-fold-up") return;
      this.detachFlipListeners();
      this.finishFlip(next);
    };

    this.flapTop.addEventListener("animationend", this.onTopEnd);

    clearTimeout(this.safetyTimer);
    this.safetyTimer = setTimeout(() => {
      if (this.isFlipping) this.finishFlip(next);
    }, FLIP_PHASE_MS * 2 + 100);
  }

  detachFlipListeners() {
    if (this.onTopEnd) this.flapTop.removeEventListener("animationend", this.onTopEnd);
    if (this.onBottomEnd) this.flapBottom.removeEventListener("animationend", this.onBottomEnd);
  }

  finishFlip(next) {
    clearTimeout(this.safetyTimer);
    this.detachFlipListeners();
    this.renderStatic(next);
    this.current = next;
    this.isFlipping = false;
    this.clearFlipClasses();

    if (this.pending) {
      const { digit, animate } = this.pending;
      this.pending = null;
      this.setValue(digit, { animate });
    }
  }
}
