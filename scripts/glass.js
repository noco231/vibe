// Match the phone stylesheet exactly, including after rotating the phone.
(() => {
  const phone = matchMedia(document.getElementById("phone-glass")?.media || "not all");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const controls = "button, .icon-btn, .drawer-item, .chat-item, .message, .setting-row, .chat-header, .chat-footer-row";
  let start;

  function flash(el) {
    el?.classList.add("glass-flash");
  }

  function touch(event) {
    start = null;
    if (event.touches.length !== 1) return;
    const target = event.target;
    start = { y: event.touches[0].clientY, target };
    flash(target.closest(controls));
  }

  function move(event) {
    if (!start || event.touches.length !== 1) return;
    if (Math.abs(event.touches[0].clientY - start.y) < 14) return;
    // One sweep per gesture. No polling, hit-testing or layout reads while scrolling.
    const {target} = start;
    start = null;
    if (target.closest(".messages")) {
      flash(document.querySelector(".chat-header"));
      flash(document.querySelector(".chat-footer-row"));
    } else if (target.closest(".screen-chats")) {
      document.querySelectorAll(".top-bar .icon-btn").forEach(flash);
    } else {
      flash(target.closest(".auth-box, .page .content"));
    }
  }

  function clear(event) {
    if (event.animationName === "flash") event.target.classList.remove("glass-flash");
  }

  // Measure only when changing sign-in methods, after auth.js swaps the fields.
  const card = document.querySelector(".auth-box");
  let resize;
  function switchTab(event) {
    if (!event.target.closest(".auth-tab:not(.active)")) return;
    const height = card.offsetHeight;
    resize?.cancel();
    requestAnimationFrame(() => {
      if (!phone.matches || reduce.matches) return;
      resize = card.animate([
        {height: height + "px", overflow: "hidden"},
        {height: card.offsetHeight + "px", overflow: "hidden"}
      ], {duration: 240, easing: "cubic-bezier(.2,.8,.2,1)"});
    });
  }

  function configure() {
    start = null;
    const active = phone.matches && !reduce.matches;
    const listen = active ? "addEventListener" : "removeEventListener";
    document[listen]("touchstart", touch, {passive: true});
    document[listen]("touchmove", move, {passive: true});
    document[listen]("animationend", clear);
    document[listen]("animationcancel", clear);
    card?.[listen]("click", switchTab, true);
    if (!active) document.querySelectorAll(".glass-flash").forEach(el => el.classList.remove("glass-flash"));
  }

  phone.addEventListener("change", configure);
  reduce.addEventListener("change", configure);
  configure();
})();
