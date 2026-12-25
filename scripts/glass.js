// The glass is decorative. All pointer and scrolling gestures stay native.
(() => {
  const sky = document.querySelector(".liquid-sky");
  if (!sky) return;

  // Separate sheets of light so the folds move at different depths.
  sky.innerHTML = `
    <div class="waves">
    <svg class="far-wave" viewBox="0 0 1440 900" preserveAspectRatio="none" focusable="false">
      <defs>
        <linearGradient id="spectrum" x2="95%" y2="25%">
          <stop stop-color="var(--blob-1)"/>
          <stop offset=".22" stop-color="var(--blob-3)"/>
          <stop offset=".45" stop-color="var(--blob-1)"/>
          <stop offset=".7" stop-color="var(--blob-2)"/>
          <stop offset=".88" stop-color="var(--blob-1)"/>
          <stop offset="1" stop-color="var(--blob-3)"/>
        </linearGradient>
        <linearGradient id="edge">
          <stop stop-color="white" stop-opacity="0"/>
          <stop offset=".13" stop-color="var(--blob-3)"/>
          <stop offset=".22" stop-color="white"/>
          <stop offset=".39" stop-color="var(--blob-1)" stop-opacity=".2"/>
          <stop offset=".6" stop-color="var(--blob-2)" stop-opacity=".4"/>
          <stop offset=".78" stop-color="white"/>
          <stop offset=".91" stop-color="var(--blob-3)"/>
          <stop offset="1" stop-color="white" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="fold" x1="25%" y1="0%" x2="65%" y2="95%">
          <stop stop-color="var(--blob-1)" stop-opacity="0"/>
          <stop offset=".35" stop-color="var(--blob-1)" stop-opacity=".52"/>
          <stop offset=".53" stop-color="var(--blob-3)" stop-opacity=".12"/>
          <stop offset=".75" stop-color="var(--blob-2)" stop-opacity=".6"/>
          <stop offset=".97" stop-color="var(--blob-2)" stop-opacity="0"/>
        </linearGradient>
        <filter id="diffuse" x="-25%" y="-50%" width="150%" height="200%">
          <feGaussianBlur stdDeviation="17"/>
        </filter>
        <filter id="bloom"><feGaussianBlur stdDeviation="4"/></filter>
        <path id="crest" d="M-40 115 C335 65 185 755 748 550 S1150 158 1510 255"/>
        <path id="swell" d="M-60 725 C350 535 339 882 780 649 S1180 313 1510 545"/>
        <path id="spark" d="M0 -9 Q.65 -.6 7 0 Q.65 .6 0 9 Q-.65 .6 -7 0 Q-.65 -.6 0 -9"/>
      </defs>
      <g>
        <path fill="url(#fold)" d="M-40 115 C335 65 185 755 748 550 S1150 158 1510 255
          L1510 72 C1080 -53 1008 402 719 496 C299 633 459 -55 -40 10Z"/>
        <path fill="url(#spectrum)" opacity=".27" d="M-40 115 C335 65 185 755 748 550 S1150 158 1510 255
          C1200 99 996 445 724 559 C312 731 271 -18 -40 115"/>
        <g fill="none">
          <use href="#crest" stroke="url(#spectrum)" stroke-width="57" filter="url(#diffuse)" opacity=".68"/>
          <use href="#crest" stroke="url(#edge)" stroke-width="10" filter="url(#bloom)" opacity=".9"/>
          <use href="#crest" stroke="url(#edge)" stroke-width="2.5"/>
          <path stroke="url(#edge)" opacity=".58" d="M-40 83 C350 78 184 752 748 550 S1150 121 1510 245"/>
          <path stroke="url(#edge)" opacity=".35" d="M-40 16 C455 -56 320 723 748 550 S1150 28 1510 73"/>
        </g>
      </g>
    </svg>
    <svg class="near-wave" viewBox="0 0 1440 900" preserveAspectRatio="none" focusable="false">
      <g>
        <path fill="url(#fold)" d="M-60 725 C350 535 339 882 780 649 S1180 313 1510 545
          L1510 980 C1210 973 1059 448 780 649 S221 734 -60 925Z"/>
        <path fill="url(#spectrum)" opacity=".3" d="M-60 725 C350 535 339 882 780 649 S1180 313 1510 545
          C1191 209 1085 575 780 649 S329 668 -60 725Z"/>
        <g fill="none">
          <use href="#swell" stroke="url(#spectrum)" stroke-width="68" filter="url(#diffuse)" opacity=".64"/>
          <use href="#swell" stroke="url(#edge)" stroke-width="8" filter="url(#bloom)"/>
          <use href="#swell" stroke="url(#edge)" stroke-width="2"/>
          <path stroke="url(#edge)" opacity=".54" d="M-60 730 C350 519 339 886 780 649 S1180 265 1510 546"/>
          <path stroke="url(#edge)" opacity=".42" d="M-60 915 C221 734 501 850 780 649 S1210 973 1510 980"/>
        </g>
      </g>
    </svg>
    <svg class="glints" viewBox="0 0 1440 900" preserveAspectRatio="none" focusable="false">
      <g fill="white">
        <use href="#spark" x="195" y="426"/><use href="#spark" x="430" y="176"/>
        <use href="#spark" x="1082" y="725"/><use href="#spark" x="1257" y="336"/>
        <circle cx="294" cy="620" r="2"/><circle cx="380" cy="285" r="1.5"/>
        <circle cx="1065" cy="209" r="1.6"/><circle cx="1186" cy="627" r="2"/>
      </g>
    </svg>
    </div>`;

  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const waves = sky.querySelector(".waves");
  const controls = "button, .icon-btn, .drawer-item, .chat-item, .message, .setting-row, .auth-box, .chat-header, .chat-footer-row, .avatar-big, .forward-modal-item";
  let frame, idle, lit, x, y;
  let scrollOffset = 0;

  function clearLight() {
    lit?.classList.remove("lit");
    lit = null;
  }

  function paint() {
    frame = 0;
    const target = document.elementFromPoint(x, y)?.closest(controls);
    const rect = target?.getBoundingClientRect();
    if (lit !== target) clearLight();
    if (rect) {
      lit = target;
      lit.style.setProperty("--light-x", x - rect.left + "px");
      lit.style.setProperty("--light-y", y - rect.top + "px");
      lit.style.setProperty("--angle", 100 + 55 * (x - rect.left) / rect.width + "deg");
      lit.classList.add("lit");
    }
    const dx = x / innerWidth - .5;
    const dy = y / innerHeight - .5;
    waves.style.transform = `translate3d(${dx * 10}%,${dy * 9 + scrollOffset}%,0) rotate(${dx * 5}deg)`;
    sky.style.setProperty("--glow-x", x + "px");
    sky.style.setProperty("--glow-y", y + "px");
    sky.classList.add("lit");
  }

  function reset() {
    clearTimeout(idle);
    cancelAnimationFrame(frame);
    frame = 0;
    clearLight();
    waves.style.transform = "";
    sky.classList.remove("lit");
    scrollOffset = 0;
  }

  function follow(event) {
    if (motion.matches) return;
    if (event.type === "scroll") {
      const area = event.target === document ? document.scrollingElement : event.target;
      scrollOffset = Math.sin(area.scrollTop / 280) * 4;
      x ??= innerWidth / 2;
      y ??= innerHeight / 2;
    } else {
      const point = event.touches?.[0] || event;
      x = point.clientX;
      y = point.clientY;
    }
    if (!frame) frame = requestAnimationFrame(paint);
    clearTimeout(idle);
    idle = setTimeout(reset, 1100);
  }

  // Touch scrolling cancels Pointer Events on iOS. Continue tracking the finger.
  for (const type of ["pointermove", "pointerdown", "touchmove", "scroll"]) {
    document.addEventListener(type, follow, {passive: true, capture: true});
  }
  document.addEventListener("pointerleave", e => {
    if (e.pointerType === "mouse") reset();
  });
  window.addEventListener("pagehide", reset);
  motion.addEventListener("change", reset);
})();
