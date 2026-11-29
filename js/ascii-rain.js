/*
 * ASCII rain background for the Tuju landing page.
 * Extra (not from sample app): written by the group for the website only.
 *
 * Usage: <canvas data-ascii-rain aria-hidden="true"></canvas> inside a
 * positioned element. Optional attributes:
 *   data-density="0.6"  fraction of columns that are active (0-1)
 *   data-fps="18"       frames per second
 *
 * Accessibility and performance:
 *   - prefers-reduced-motion: draws one still frame, no animation
 *   - pauses when the canvas is off screen or the tab is hidden
 *   - sharp on high-DPI screens; redraws on resize
 */
(function () {
  "use strict";

  const GLYPHS = "01{}[]()<>=+-*/_:;.,#$%&@!?|~ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  // Words from Python and from the sample app; a column sometimes "types" one vertically.
  const WORDS = ["def", "async", "await", "yield", "nonlocal", "lambda", "return", "import",
                 "Agent", "Task", "Crew", "queue", "thread", "kickoff", "gr.Chatbot"];
  const WORD_CHANCE = 0.035;     // chance per reset that a column spells a word
  const RESET_CHANCE = 0.025;    // chance per tick that a finished column restarts
  const FADE_ALPHA = 0.05;       // how fast trails fade (higher = shorter trails)
  const CELL = 16;               // character cell size in CSS pixels
  const HEAD_COLOR = "rgba(224, 242, 254, 0.95)";
  const TRAIL_COLOR = "rgba(56, 189, 248, 0.75)";
  const WORD_COLOR = "rgba(147, 197, 253, 0.95)";

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function randomGlyph() {
    return GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
  }

  function newColumn(rows, density, startAnywhere) {
    const active = Math.random() < density;
    const word = Math.random() < WORD_CHANCE ? WORDS[Math.floor(Math.random() * WORDS.length)] : null;
    return {
      active: active,
      row: startAnywhere ? Math.floor(Math.random() * rows) : -Math.floor(Math.random() * rows),
      word: word,
      wordIndex: 0,
      last: null
    };
  }

  function createRain(canvas) {
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }
    const density = clamp(parseFloat(canvas.dataset.density || "0.6"), 0, 1);
    const fps = clamp(parseFloat(canvas.dataset.fps || "18"), 1, 60);
    const frameMs = 1000 / fps;

    let columns = [];
    let rows = 0;
    let running = false;
    let visible = true;
    let lastTime = 0;
    let rafId = 0;

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = "500 " + (CELL - 2) + 'px "JetBrains Mono", Consolas, monospace';
      ctx.textBaseline = "top";
      rows = Math.ceil(rect.height / CELL);
      const count = Math.ceil(rect.width / CELL);
      columns = Array.from({ length: count }, function () { return newColumn(rows, density, true); });
      if (reducedMotion.matches) {
        drawStill();
      }
    }

    function drawCell(x, y, text, color) {
      ctx.clearRect(x * CELL, y * CELL, CELL, CELL);
      ctx.fillStyle = color;
      ctx.fillText(text, x * CELL + 2, y * CELL + 1);
    }

    function nextChar(col) {
      if (col.word && col.wordIndex < col.word.length) {
        const ch = col.word[col.wordIndex];
        col.wordIndex += 1;
        return { ch: ch, color: WORD_COLOR };
      }
      return { ch: randomGlyph(), color: TRAIL_COLOR };
    }

    function tick() {
      // Fade what is already drawn towards transparent, so the hero background shows through.
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "rgba(0, 0, 0, " + FADE_ALPHA + ")";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.globalCompositeOperation = "source-over";

      columns.forEach(function (col, x) {
        if (!col.active) {
          if (Math.random() < RESET_CHANCE * 0.2) {
            columns[x] = newColumn(rows, density, false);
          }
          return;
        }
        if (col.row >= 0 && col.last) {
          drawCell(x, col.row - 1, col.last.ch, col.last.color);   // previous head becomes trail
        }
        if (col.row >= 0 && col.row < rows) {
          const next = nextChar(col);
          drawCell(x, col.row, next.ch, HEAD_COLOR);
          col.last = next;
        } else {
          col.last = null;                                           // past the bottom: stop redrawing
        }
        col.row += 1;
        if (col.row > rows && Math.random() < RESET_CHANCE * 4) {
          columns[x] = newColumn(rows, density, false);
        }
      });
    }

    function drawStill() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      columns.forEach(function (col, x) {
        if (!col.active) {
          return;
        }
        const length = 6 + Math.floor(Math.random() * 12);
        for (let i = 0; i < length; i += 1) {
          const y = col.row - i;
          if (y < 0 || y >= rows) {
            continue;
          }
          ctx.globalAlpha = Math.max(0.08, 1 - i / length);
          drawCell(x, y, randomGlyph(), i === 0 ? HEAD_COLOR : TRAIL_COLOR);
        }
      });
      ctx.globalAlpha = 1;
    }

    function loop(time) {
      if (!running) {
        return;
      }
      if (time - lastTime >= frameMs) {
        lastTime = time;
        tick();
      }
      rafId = window.requestAnimationFrame(loop);
    }

    function start() {
      if (running || reducedMotion.matches || !visible || document.hidden) {
        return;
      }
      running = true;
      rafId = window.requestAnimationFrame(loop);
    }

    function stop() {
      running = false;
      window.cancelAnimationFrame(rafId);
    }

    let resizeTimer = 0;
    window.addEventListener("resize", function () {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(resize, 150);
    });

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) { stop(); } else { start(); }
    });

    reducedMotion.addEventListener("change", function () {
      stop();
      resize();
      start();
    });

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        if (visible) { start(); } else { stop(); }
      }).observe(canvas);
    }

    // Wait for the mono font so the first frames use it.
    const ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    ready.then(function () {
      resize();
      start();
    }).catch(function (error) {
      console.error("ASCII rain could not start:", error);
    });
  }

  function clamp(value, min, max) {
    if (Number.isNaN(value)) {
      return min;
    }
    return Math.min(max, Math.max(min, value));
  }

  document.querySelectorAll("canvas[data-ascii-rain]").forEach(createRain);
})();
