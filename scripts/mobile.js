// The keyboard changes Safari's visual viewport separately from the page layout.
(() => {
  const root = document.documentElement;
  const viewport = window.visualViewport;
  let frame = 0;
  let pinned = true;
  let oldHeight = messagesEl.clientHeight;
  const nearBottom = () => messagesEl.scrollHeight - messagesEl.clientHeight - messagesEl.scrollTop < 48;

  messagesEl.addEventListener("scroll", () => {
    if (messagesEl.clientHeight === oldHeight) pinned = nearBottom();
  }, {passive: true});

  // Keep the last bubble visible while the keyboard or reply panel changes height.
  new ResizeObserver(() => {
    oldHeight = messagesEl.clientHeight;
    if (pinned && oldHeight && !chatSearchInput.value) messagesEl.scrollTop = messagesEl.scrollHeight;
  }).observe(messagesEl);

  function resize() {
    frame = 0;
    if (!viewport || viewport.scale !== 1) return;
    const height = Math.round(viewport.height);
    const top = Math.round(viewport.offsetTop);
    root.style.setProperty("--visible-height", height + "px");
    root.style.setProperty("--visible-top", top + "px");
    root.classList.toggle("keyboard-visible", window.innerHeight - height > 100);
  }
  function scheduleResize() {
    if (!frame) frame = requestAnimationFrame(resize);
  }
  viewport?.addEventListener("resize", scheduleResize);
  viewport?.addEventListener("scroll", scheduleResize);
  window.addEventListener("resize", scheduleResize);
  window.addEventListener("pageshow", scheduleResize);
  resize();

  sendBtn.addEventListener("pointerdown", e => {
    if (document.activeElement === inputEl) e.preventDefault();
  });

  // One gesture handler for the whole history. Vertical motion stays native.
  let gesture;
  let moveFrame = 0;
  const passive = {passive: true};
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let settling;
  function paint() {
    moveFrame = 0;
    if (!gesture?.target) return;
    const {target, back, dx} = gesture;
    if (back && phoneLayout.matches) screenChatsEl.classList.add("peeking");
    const distance = back ? Math.max(0, dx) : Math.max(-86, Math.min(0, dx));
    target.style.transform = "translate3d(" + distance + "px,0,0)";
    if (!back) target.classList.toggle("swipe-ready", dx <= -58);
  }
  function finish(cancelled) {
    if (!gesture) return;
    const {target, dx, back, peer} = gesture;
    gesture = null;
    cancelAnimationFrame(moveFrame);
    moveFrame = 0;
    if (!target) return;
    const from = target.style.transform;
    target.style.transform = "";
    target.classList.remove("swipe-ready");
    const valid = !cancelled && peer === currentPeer && target.isConnected;
    const leave = valid && back && dx > Math.min(100, innerWidth * .23);
    if (from && phoneLayout.matches && !reduce.matches && target.isConnected) {
      const end = leave ? "translateX(100%)" : "translateX(0)";
      settling = target.animate([{transform: from}, {transform: end}],
        {duration: leave ? 170 : 210, easing: "cubic-bezier(.16,.84,.32,1)", fill: "forwards"});
      settling.onfinish = event => {
        if (settling !== event.target) return;
        if (leave && peer === currentPeer && phoneLayout.matches) backBtn.click();
        settling.cancel();
        settling = null;
        screenChatsEl.classList.remove("peeking");
      };
    } else {
      if (leave) backBtn.click();
      screenChatsEl.classList.remove("peeking");
    }
    if (valid && !back && dx <= -58) {
      const msg = target.messageData;
      target.dataset.swiped = "true";
      setTimeout(() => delete target.dataset.swiped, 350);
      const name = msg.uid === currentUser.uid ? "Вы" : currentPeer.name;
      replyTo = {name, uid: msg.uid, text: (msg.text || "🎥 Кружок").slice(0, 80)};
      showReplyPreview(name, replyTo.text);
      inputEl.focus({preventScroll: true});
    }
  }
  messagesEl.addEventListener("touchstart", e => {
    finish(true);
    settling?.cancel();
    settling = null;
    screenChatsEl.classList.remove("peeking");
    if (!currentPeer || e.touches.length !== 1 || e.target.closest("a, button, video")) return;
    const {clientX: x, clientY: y} = e.touches[0];
    gesture = {x, y, dx: 0, peer: currentPeer, row: e.target.closest(".message-wrap")};
  }, passive);
  messagesEl.addEventListener("touchmove", e => {
    if (!gesture || e.touches.length !== 1) return finish(true);
    const dx = e.touches[0].clientX - gesture.x;
    const dy = e.touches[0].clientY - gesture.y;
    if (!gesture.target) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 10) return;
      if (Math.abs(dy) * 1.4 > Math.abs(dx)) return finish(true);
      gesture.back = dx > 0;
      if (gesture.back && (wideLayout.matches || gesture.x > innerWidth * .4)) return finish(true);
      gesture.target = gesture.back ? screenChatEl : gesture.row;
      if (!gesture.target) return finish(true);
    }
    gesture.dx = dx;
    if (!moveFrame) moveFrame = requestAnimationFrame(paint);
  }, passive);
  messagesEl.addEventListener("touchend", () => finish(false), passive);
  messagesEl.addEventListener("touchcancel", () => finish(true), passive);
  window.addEventListener("pagehide", () => finish(true));

  // Prefetch older messages only during a real upward scroll, never on launch.
  const jump = document.createElement("button");
  jump.type = "button";
  jump.className = "jump-latest";
  jump.setAttribute("aria-label", "К последнему сообщению");
  jump.textContent = "↓";
  jump.hidden = true;
  messagesEl.after(jump);
  jump.addEventListener("click", () => {
    messagesEl.scrollTo({
      top: messagesEl.scrollHeight,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"
    });
  });
  const footer = screenChatEl.querySelector(".chat-footer");
  new ResizeObserver(() => {
    jump.style.bottom = (footer.offsetHeight + 16) + "px";
  }).observe(footer);

  let lastTop = 0;
  let movingUp = false;
  let touchStart = 0;
  messagesEl.addEventListener("touchstart", e => {
    touchStart = e.touches[0].clientY;
    movingUp = false;
  }, passive);
  messagesEl.addEventListener("touchmove", e => {
    movingUp = e.touches[0].clientY > touchStart + 6;
  }, passive);
  messagesEl.addEventListener("wheel", e => { movingUp = e.deltaY < 0; }, passive);
  new MutationObserver(() => {
    if (!messagesEl.childElementCount) {
      jump.hidden = true;
      movingUp = false;
      lastTop = 0;
    }
  }).observe(messagesEl, {childList:true});
  messagesEl.addEventListener("scroll", () => {
    const top = messagesEl.scrollTop;
    jump.hidden = messagesEl.scrollHeight - messagesEl.clientHeight - top < 220;
    if (movingUp && top < 120 && top < lastTop && !chatSearchInput.value && !wideLayout.matches) {
      const button = messagesEl.querySelector(".history-more");
      if (button && !button.hidden && !button.disabled && button.dataset.failed !== "true") button.click();
    }
    lastTop = top;
  }, passive);
})();
