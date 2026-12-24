// scripts/chat.js — Личные чаты + группы + онлайн + ответы + реакции + меню + галочки + morph

// Экраны
const screenChatsEl = document.getElementById("screenChats");
const screenChatEl  = document.getElementById("screenChat");
const backBtn       = document.getElementById("backBtn");

// Список
const chatListEl = document.getElementById("chatList");
const countEl    = document.getElementById("messagesCount");

// Кнопка создания
const createBtn = document.getElementById("createBtn");

// Экран создания
const createPage          = document.getElementById("createPage");
const createPageTitle     = document.getElementById("createPageTitle");
const createBackBtn       = document.getElementById("createBackBtn");
const createAvatarPreview = document.getElementById("createAvatarPreview");
const createAvatarInput   = document.getElementById("createAvatarInput");
const createAvatarBtn     = document.getElementById("createAvatarBtn");
const createNameInput     = document.getElementById("createNameInput");
const createNameStatus    = document.getElementById("createNameStatus");
const createMembers       = document.getElementById("createMembers");
const createMembersStatus = document.getElementById("createMembersStatus");
const createSubmitBtn     = document.getElementById("createSubmitBtn");

let createType = "group";
let createSelectedMembers = {};
let createAvatarBase64 = null;

// Меню создания
const createMenuOverlay = document.getElementById("createMenuOverlay");
const createMenu        = document.getElementById("createMenu");
const createGroupBtn    = document.getElementById("createGroupBtn");
const createChannelBtn  = document.getElementById("createChannelBtn");
const createCancel      = document.getElementById("createCancel");

// Поиск
const searchBtn      = document.getElementById("searchBtn");
const searchPanel    = document.getElementById("searchPanel");
const searchInput    = document.getElementById("searchInput");
const searchResults  = document.getElementById("searchResults");

// Чат
const messagesEl   = document.getElementById("messages");
const inputEl      = document.getElementById("messageInput");
const sendBtn      = document.getElementById("sendBtn");
const peerAvatarEl = document.getElementById("peerAvatar");
const peerNameEl   = document.getElementById("peerName");
const peerStatusEl = document.getElementById("peerStatus");

// Reply
const replyPreview = document.getElementById("replyPreview");
const replyNameEl  = document.getElementById("replyName");
const replyTextEl  = document.getElementById("replyText");
const replyCloseEl = document.getElementById("replyClose");

// Профиль собеседника
const peerInfoBlock = document.getElementById("peerInfoBlock");

// Меню чата
const chatMenuOverlay = document.getElementById("chatMenuOverlay");
const chatMenu        = document.getElementById("chatMenu");
const chatMenuTitle   = document.getElementById("chatMenuTitle");
const menuPin         = document.getElementById("menuPin");
const menuBlock       = document.getElementById("menuBlock");
const menuDelete      = document.getElementById("menuDelete");
const menuCancel      = document.getElementById("menuCancel");

// Видео-кружки
const circleBtn = document.getElementById("circleBtn");
const circleModal = document.getElementById("circleModal");
const circleOverlay = document.getElementById("circleOverlay");
const circleVideo = document.getElementById("circleVideo");
const circleTimer = document.getElementById("circleTimer");
const circleRecord = document.getElementById("circleRecord");
const circleHint = document.getElementById("circleHint");
const circlePreviewControls = document.getElementById("circlePreviewControls");
const circleCancel = document.getElementById("circleCancel");
const circleSend = document.getElementById("circleSend");

let mediaStream = null;
let mediaRecorder = null;
let recordedChunks = [];
let recordStartTime = 0;
let recordTimerInterval = null;
let recordedBlob = null;
const MAX_RECORD_SECONDS = 15;

let currentUser = null;
let currentPeer = null;
let messagesRef = null;
let stopHistory = null;
let allUsers = {};
let myChats = {};
let replyTo = null;
let heartbeatTimer = null;
let activeMenuChatId = null;
let longPressTimer = null;
let peerTypingRef = null;
let typingTimeout = null;
let myTypingState = false;

// Кэш информации о группах
const chatInfoCache = {};

// ============ АВТОРИЗАЦИЯ ============
auth.onAuthStateChanged(user => {
  if (!user) return;
  currentUser = user;
    // OneSignal: привязываем Firebase UID как External ID
  if (window.OneSignalDeferred) {
    window.OneSignalDeferred.push(async function(OneSignal) {
      try {
        await OneSignal.login(currentUser.uid);
        console.log("✅ OneSignal: залогинен как", currentUser.uid);
      } catch (e) {
        console.warn("⚠️ OneSignal login error:", e);
      }
    });
  }
  if (heartbeatTimer) clearInterval(heartbeatTimer);
  heartbeatTimer = setInterval(updateLastSeen, 30000);

  loadMyChats();
  const params = new URLSearchParams(location.search);
  const join = params.get("join") || localStorage.getItem("pendingJoin");
  localStorage.removeItem("pendingJoin");
  const uid = params.get("open");
  if (join && /^-[\w-]{19}$/.test(join)) joinChatById(join);
  else if (validUid(uid) && uid !== user.uid) openChatById([user.uid, uid].sort().join("_"), true);
});

function updateLastSeen() {
  if (!currentUser || document.hidden) return;
  db.ref("users/" + currentUser.uid + "/lastSeen").set(firebase.database.ServerValue.TIMESTAMP);
  updateHeader();
  scheduleList();
}

// ============ ПЕЧАТАЕТ... ============
function setTyping(isTyping) {
  if (!currentPeer?.isPrivate || !currentUser) return;
  if (myTypingState === isTyping) return;
  myTypingState = isTyping;
  const ref = db.ref("chats/" + currentPeer.chatId + "/typing/" + currentUser.uid);
  if (isTyping) ref.onDisconnect().remove().catch(console.warn);
  ref.set(isTyping ? true : null).catch(console.warn);
}

inputEl.addEventListener("input", () => {
  if (!inputEl.value.trim()) {
    setTyping(false);
    if (typingTimeout) clearTimeout(typingTimeout);
    return;
  }
  setTyping(true);
  if (typingTimeout) clearTimeout(typingTimeout);
  typingTimeout = setTimeout(() => setTyping(false), 2000);
});

window.addEventListener("pagehide", () => {
  setTyping(false);
  if (mediaStream || previewUrl) closeCircleModal();
});

// ============ СТАТУС ============
function getStatusText(lastSeen) {
  if (!lastSeen) return "не в сети";
  const diff = Date.now() - lastSeen;
  const sec  = Math.floor(diff / 1000);
  const min  = Math.floor(sec / 60);
  const hour = Math.floor(min / 60);
  const day  = Math.floor(hour / 24);

  if (sec < 60)  return "в сети";
  if (min < 60)  return `был(а) ${min} ${plural(min, "минуту", "минуты", "минут")} назад`;
  if (hour < 24) return `был(а) ${hour} ${plural(hour, "час", "часа", "часов")} назад`;
  if (day === 1) return "был(а) вчера";
  if (day < 7)   return `был(а) ${day} ${plural(day, "день", "дня", "дней")} назад`;
  return "был(а) давно";
}

function plural(n, one, few, many) {
  const mod10 = n % 10, mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few;
  return many;
}

function isOnline(lastSeen) {
  return lastSeen && (Date.now() - lastSeen < 60000);
}

// ============ ПОЛЬЗОВАТЕЛИ ============
let listFrame;
const subscriptions = new Map();
function scheduleList() {
  if (listFrame) return;
  listFrame = requestAnimationFrame(() => {
    listFrame = null;
    syncSubscriptions();
    renderChatList();
  });
}

function updateHeader() {
  if (!currentPeer) return;
  const {uid, chatId, isPrivate} = currentPeer;
  const data = isPrivate ? allUsers[uid] || {} : chatInfoCache[chatId] || {};
  const name = isPrivate ? data.nick || data.email || myChats[chatId]?.peerName || "Собеседник"
    : data.name || myChats[chatId]?.chatName || "Группа";
  currentPeer.name = peerNameEl.textContent = name;
  const hue = [...(uid || chatId)].reduce((a,c) => a + c.charCodeAt(0), 0) % 360;
  peerAvatarEl.textContent = data.avatarBase64 ? "" : name[0].toUpperCase();
  peerAvatarEl.style.background = data.avatarBase64 ? "url(" + data.avatarBase64 + ") center/cover"
    : `linear-gradient(135deg,hsl(${hue},70%,55%),hsl(${(hue+40)%360},70%,45%))`;
  peerAvatarEl.style.opacity = "1";
  if (isPrivate) {
    if (currentPeer.typing) showTypingStatus();
    else updatePeerStatusFromLastSeen(data.lastSeen);
  } else {
    peerStatusEl.textContent = (data.type === "channel" ? "📢 " : "👥 ") + Object.keys(data.members || {}).length + " участников";
    peerStatusEl.style.color = "var(--text-dim)";
  }
  const canWrite = isPrivate || (data.members?.[currentUser.uid] && (data.type !== "channel" || data.admins?.[currentUser.uid]));
  document.querySelector(".chat-footer").style.display = canWrite ? "flex" : "none";
}

function syncSubscriptions() {
  const wanted = new Set(Object.keys(myChats).filter(id => !myChats[id].deleted));
  if (currentPeer) wanted.add(currentPeer.chatId);
  for (const [id, stop] of subscriptions) {
    if (!wanted.has(id)) {
      stop();
      subscriptions.delete(id);
      delete chatInfoCache[id];
    }
  }
  for (const id of wanted) {
    if (subscriptions.has(id)) continue;
    const stops = [];
    subscriptions.set(id, () => stops.forEach(stop => stop()));
    function watch(path, apply) {
      const ref = db.ref(path);
      const listener = ref.on("value", snap => {
        if (!subscriptions.has(id)) return;
        apply(snap.val());
        if (currentPeer?.chatId === id) updateHeader();
        scheduleList();
      }, console.warn);
      stops.push(() => ref.off("value", listener));
    }
    if (!isPrivateChatId(id)) {
      watch("chats/" + id + "/info", info => {
        if (!info) { delete chatInfoCache[id]; return; }
        info.avatarBase64 = safeAvatar(info.avatarBase64);
        chatInfoCache[id] = info;
      });
      continue;
    }
    const uid = getPeerUidFromPrivateChatId(id);
    if (!validUid(uid)) continue;
    const profile = allUsers[uid] ||= {};
    for (const field of profileFields) {
      watch("users/" + uid + "/" + field, value => {
        profile[field] = field === "avatarBase64" ? safeAvatar(value) : value;
      });
    }
  }
}

function loadMyChats() {
  const ref = db.ref("users/" + currentUser.uid + "/chats");
  const receive = snap => {
    const id = snap.key;
    myChats[id] = snap.val();
    // Старые версии пересылали сообщения в правильную ветку, но сохраняли
    // превью под UID. Открываем общую историю по каноническому ключу.
    if (validUid(id) && id !== currentUser.uid) {
      const canonical = [currentUser.uid, id].sort().join("_");
      if (snap.exists() && !myChats[canonical]) myChats[canonical] = snap.val();
      delete myChats[id];
    }
    scheduleList();
  };
  ref.on("child_added", receive);
  ref.on("child_changed", receive);
  ref.on("child_removed", snap => {
    delete myChats[snap.key];
    scheduleList();
  });
  ref.once("value").then(scheduleList).catch(() => {
    countEl.textContent = "Не удалось загрузить чаты";
  });
}

function isPrivateChatId(chatId) {
  if (chatId.startsWith("-")) return false;
  return true;
}

function getPeerUidFromPrivateChatId(chatId) {
  if (chatId.includes("_")) {
    const parts = chatId.split("_");
    return parts[0] === currentUser.uid ? parts[1] : parts[0];
  }
  return chatId;
}

// ============ СПИСОК ЧАТОВ ============
function renderChatList() {
  const existing = new Map([...chatListEl.children].map(el => [el.dataset.chatId, el]));
  const ordered = [];

  const chatEntries = Object.entries(myChats)
    .filter(([chatId, chat]) => !chat.deleted)   // ← пропускаем удалённые
    .sort((a, b) => {
      const aP = a[1].pinned ? 1 : 0, bP = b[1].pinned ? 1 : 0;
      if (aP !== bP) return bP - aP;
      return (b[1].lastTime || 0) - (a[1].lastTime || 0);
    });

  if (chatEntries.length === 0) {
    chatListEl.innerHTML = `
      <div class="chats-empty">
        <div class="chats-empty-icon">💬</div>
        <div class="chats-empty-text">
          Пока нет чатов.<br>
          Нажми 🔍 вверху, чтобы найти человека по email.
        </div>
      </div>`;
    countEl.textContent = "— нет чатов";
    return;
  }

  chatEntries.forEach(([chatId, chat]) => {
    const old = existing.get(chatId);
    const profile = (isPrivateChatId(chatId) ? allUsers[getPeerUidFromPrivateChatId(chatId)] : chatInfoCache[chatId]) || {};
    const state = [chat, currentPeer?.chatId === chatId, profile.nick, profile.email, profile.name, profile.avatarBase64, !!isOnline(profile.lastSeen)];
    if (old && state.every((v, i) => v === old.rowState[i])) {
      ordered.push(old);
      return;
    }
    const li = document.createElement("li");
    li.rowState = state;

    li.className = "chat-item";
    li.dataset.chatId = chatId;
    li.classList.toggle("active", currentPeer?.chatId === chatId);
    if (chat.pinned) li.classList.add("pinned");
    if (chat.blocked) li.classList.add("blocked");

    let displayName, avatarStyle, avatarText, onlineDot = "";
    const isPrivate = isPrivateChatId(chatId);

    if (isPrivate) {
      const peerUid = getPeerUidFromPrivateChatId(chatId);
      const peer = allUsers[peerUid] || {};
      displayName = peer.nick || chat.peerName || peer.email || "?";

      const letter = (displayName || "?")[0].toUpperCase();
      const hue = [...peerUid].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;

      avatarStyle = peer.avatarBase64
        ? `background-image:url(${peer.avatarBase64}); background-size:cover; background-position:center;`
        : `background:linear-gradient(135deg,hsl(${hue},70%,55%),hsl(${(hue+40)%360},70%,45%));`;
      avatarText = peer.avatarBase64 ? "" : letter;
      onlineDot = isOnline(peer.lastSeen) ? `<span class="online-dot"></span>` : "";

      li.dataset.uid = peerUid;
    } else {
      const info = chatInfoCache[chatId] || {};
      displayName = info.name || chat.chatName || "Группа";

      const letter = displayName[0].toUpperCase();
      const hue = [...chatId].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;

      avatarStyle = info.avatarBase64
        ? `background-image:url(${info.avatarBase64}); background-size:cover; background-position:center;`
        : `background:linear-gradient(135deg,hsl(${hue},70%,55%),hsl(${(hue+40)%360},70%,45%));`;
      avatarText = info.avatarBase64 ? "" : letter;
    }

    const lastMsg = (chat.lastMessage || "").slice(0, 40) || "нет сообщений";
    const timeStr = chat.lastTime ? formatTime(chat.lastTime) : "";
    const unread = Number(chat.unread) || 0;
    const unreadBadge = unread > 0 ? `<span class="unread-badge">${unread > 99 ? "99+" : unread}</span>` : "";

    li.innerHTML = `
      <div class="avatar" style="${avatarStyle}">${escapeHtml(avatarText)}${onlineDot}</div>
      <div class="chat-info">
        <div class="chat-name">${escapeHtml(displayName)}</div>
        <div class="chat-last">${escapeHtml(lastMsg)}</div>
      </div>
      <div class="chat-meta">
        <span class="chat-time">${timeStr}</span>
        ${unreadBadge}
      </div>`;

    li.addEventListener("click", () => {
      if (li.dataset.longPressed === "true") {
        li.dataset.longPressed = "false";
        return;
      }
      openChatById(chatId, isPrivate);
    });

    const startPress = () => {
      longPressTimer = setTimeout(() => {
        li.dataset.longPressed = "true";
        li.classList.add("pressing");
        try { if (navigator.vibrate) navigator.vibrate(20); } catch (e) {}
        openChatMenu(chatId, displayName);
        setTimeout(() => li.classList.remove("pressing"), 300);
      }, 500);
    };
    const cancelPress = () => {
      if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null; }
    };

    li.addEventListener("touchstart", startPress, { passive: true });
    li.addEventListener("touchend", cancelPress);
    li.addEventListener("touchcancel", cancelPress);
    li.addEventListener("touchmove", cancelPress);
    li.addEventListener("mousedown", startPress);
    li.addEventListener("mouseup", cancelPress);
    li.addEventListener("mouseleave", cancelPress);
    li.addEventListener("contextmenu", e => e.preventDefault());

    ordered.push(li);
  });
  // Leave unchanged rows in place to preserve scrolling and touch gestures.
  ordered.forEach((row, i) => {
    const current = chatListEl.children[i];
    if (row !== current) chatListEl.insertBefore(row, current || null);
  });
  while (chatListEl.children.length > ordered.length) chatListEl.lastChild.remove();

  countEl.textContent = `(${chatEntries.length} ${chatEntries.length === 1 ? "чат" : "чатов"})`;
}

function formatTime(ts) {
  const d = new Date(ts);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  }
  return d.toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
}

function formatMsgTime(ts) {
  return new Date(ts).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
}

// ============ МЕНЮ ЧАТА ============
function openChatMenu(chatId, displayName) {
  activeMenuChatId = chatId;
  chatMenuTitle.textContent = displayName;
  const chat = myChats[chatId] || {};
  menuPin.querySelector(".chat-menu-text").textContent = chat.pinned ? "Открепить" : "Закрепить";
  menuBlock.querySelector(".chat-menu-text").textContent = chat.blocked ? "Разблокировать" : "Заблокировать";
  chatMenuOverlay.classList.add("open");
  chatMenu.classList.add("open");
}

function closeChatMenu() {
  chatMenuOverlay.classList.remove("open");
  chatMenu.classList.remove("open");
  activeMenuChatId = null;
}

chatMenuOverlay.addEventListener("click", closeChatMenu);
menuCancel.addEventListener("click", closeChatMenu);

// ==== Кнопка «три точки» в шапке чата ====
const chatMenuBtnEl = document.getElementById("chatMenuBtn");
if (chatMenuBtnEl) {
  chatMenuBtnEl.addEventListener("click", () => {
    if (!currentPeer) return;
    let displayName = "Чат";
    if (currentPeer.isPrivate) {
      displayName = currentPeer.name || "Чат";
    } else {
      const info = chatInfoCache[currentPeer.chatId] || {};
      displayName = info.name || currentPeer.name || "Группа";
    }
    openChatMenu(currentPeer.chatId, displayName);
  });
}

// ============================================================
//   ПОИСК ПО ЧАТУ
// ============================================================
const chatSearchPanel = document.getElementById("chatSearchPanel");
const chatSearchInput = document.getElementById("chatSearchInput");
const chatSearchCount = document.getElementById("chatSearchCount");
const chatSearchPrev  = document.getElementById("chatSearchPrev");
const chatSearchNext  = document.getElementById("chatSearchNext");
const chatSearchClose = document.getElementById("chatSearchClose");
const searchOlder = document.createElement("button");
searchOlder.className = "history-more";
searchOlder.textContent = "Ранее";
searchOlder.title = "Загрузить ещё 40 сообщений для поиска";
searchOlder.onclick = () => messagesEl.querySelector(".history-more")?.click();
chatSearchPanel.insertBefore(searchOlder, chatSearchPrev);

let chatSearchMatches = [];
let chatSearchIndex = 0;

// Открытие панели из меню чата
const menuSearchEl = document.getElementById("menuSearch");
if (menuSearchEl) {
  menuSearchEl.addEventListener("click", () => {
    closeChatMenu();
    openChatSearch();
  });
}

function openChatSearch() {
  if (!currentPeer) return;
  chatSearchPanel.classList.add("open");
  chatSearchInput.value = "";
  clearSearchHighlights();
  chatSearchCount.textContent = "";
  setTimeout(() => chatSearchInput.focus(), 50);
}

function closeChatSearch() {
  chatSearchPanel.classList.remove("open");
  chatSearchInput.value = "";
  clearSearchHighlights();
  chatSearchCount.textContent = "";
  chatSearchMatches = [];
  chatSearchIndex = 0;
}

chatSearchClose.addEventListener("click", closeChatSearch);

chatSearchInput.addEventListener("input", () => {
  runChatSearch(chatSearchInput.value);
});

chatSearchInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    if (e.shiftKey) prevMatch();
    else nextMatch();
  }
  if (e.key === "Escape") closeChatSearch();
});

chatSearchPrev.addEventListener("click", prevMatch);
chatSearchNext.addEventListener("click", nextMatch);

function clearSearchHighlights() {
  messagesEl.querySelectorAll(".msg-highlight").forEach(el => {
    const parent = el.parentNode;
    el.replaceWith(document.createTextNode(el.textContent));
    parent.normalize();
  });
}

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function runChatSearch(query) {
  clearSearchHighlights();
  chatSearchMatches = [];
  chatSearchIndex = 0;
  chatSearchCount.textContent = "";

  const q = (query || "").trim();
  if (q.length < 2) {
    updateSearchNav();
    return;
  }

  const regex = new RegExp(escapeRegex(q), "gi");

  // Идём по всем сообщениям по порядку
  const wraps = messagesEl.querySelectorAll(".message-wrap");
  wraps.forEach(wrap => {
    // Подсвечиваем в тексте сообщения
    const textEl = wrap.querySelector(".text");
    if (textEl) highlightInEl(textEl, regex);

    // И в цитате тоже
    const replyTextEl = wrap.querySelector(".msg-reply-text");
    if (replyTextEl) highlightInEl(replyTextEl, regex);
  });

  // Собираем все подсвеченные элементы
  chatSearchMatches = [...messagesEl.querySelectorAll(".msg-highlight")];

  if (chatSearchMatches.length > 0) {
    chatSearchIndex = 0;
    focusMatch(0);
  }
  updateSearchNav();
}

function highlightInEl(el, regex) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(node => {
    const text = node.data;
    const fragment = document.createDocumentFragment();
    let last = 0;
    for (const match of text.matchAll(regex)) {
      const span = document.createElement("span");
      span.className = "msg-highlight";
      span.textContent = match[0];
      fragment.append(text.slice(last, match.index), span);
      last = match.index + match[0].length;
    }
    if (last) {
      fragment.append(text.slice(last));
      node.replaceWith(fragment);
    }
  });
}

function focusMatch(index) {
  chatSearchMatches.forEach(m => m.classList.remove("current"));
  const el = chatSearchMatches[index];
  if (!el) return;
  el.classList.add("current");

  // Скроллим к сообщению
  const wrap = el.closest(".message-wrap");
  if (wrap) {
    wrap.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  chatSearchCount.textContent = `${index + 1} / ${chatSearchMatches.length}`;
  updateSearchNav();
}

function updateSearchNav() {
  const has = chatSearchMatches.length > 0;
  chatSearchPrev.disabled = !has;
  chatSearchNext.disabled = !has;
  if (!has) chatSearchCount.textContent = chatSearchInput.value.trim().length >= 2 ? "0" : "";
}

function nextMatch() {
  if (chatSearchMatches.length === 0) return;
  chatSearchIndex = (chatSearchIndex + 1) % chatSearchMatches.length;
  focusMatch(chatSearchIndex);
}

function prevMatch() {
  if (chatSearchMatches.length === 0) return;
  chatSearchIndex = (chatSearchIndex - 1 + chatSearchMatches.length) % chatSearchMatches.length;
  focusMatch(chatSearchIndex);
}

// ==== Позвонить ====
const menuCallEl = document.getElementById("menuCall");
if (menuCallEl) {
  menuCallEl.addEventListener("click", () => {
    closeChatMenu();
    alert("📞 Звонки — скоро!");
  });
}

menuPin.addEventListener("click", () => {
  if (!activeMenuChatId) return;
  const chat = myChats[activeMenuChatId] || {};
  db.ref("users/" + currentUser.uid + "/chats/" + activeMenuChatId + "/pinned")
    .set(!chat.pinned ? true : null);
  closeChatMenu();
});

menuBlock.addEventListener("click", () => {
  if (!activeMenuChatId) return;
  const chat = myChats[activeMenuChatId] || {};
  db.ref("users/" + currentUser.uid + "/chats/" + activeMenuChatId + "/blocked")
    .set(!chat.blocked ? true : null);
  closeChatMenu();
});

menuDelete.addEventListener("click", async () => {
  if (!activeMenuChatId) return;
  const chatId = activeMenuChatId;
  const isPrivate = isPrivateChatId(chatId);

  let displayName = "чат";
  if (isPrivate) {
    const peerUid = getPeerUidFromPrivateChatId(chatId);
    const peer = allUsers[peerUid] || {};
    displayName = peer.nick || peer.email || "чат";
  } else {
    const info = chatInfoCache[chatId] || {};
    displayName = info.name || "группа";
  }

  // ==== ЛИЧНЫЙ ЧАТ ====
  if (isPrivate) {
    if (!confirm(`Удалить чат с ${displayName}?`)) return;
    const path = "users/" + currentUser.uid + "/chats/";
    const peerUid = getPeerUidFromPrivateChatId(chatId);
    db.ref().update({[path + chatId]: null, [path + peerUid]: null}).catch(console.warn);
    if (currentPeer?.chatId === chatId) backBtn.click();
    closeChatMenu();
    return;
  }

  // ==== ГРУППА / КАНАЛ ====
  const info = chatInfoCache[chatId] || {};
  const isAdmin = info.admins && info.admins[currentUser.uid];

  // Если не админ — только «скрыть у себя»
  if (!isAdmin) {
    if (!confirm(`Скрыть группу «${displayName}» у себя?`)) return;
    db.ref("users/" + currentUser.uid + "/chats/" + chatId).update({
      deleted: true,
      lastMessage: "",
      lastTime: 0,
      unread: 0
    });
    if (currentPeer?.chatId === chatId) backBtn.click();
    closeChatMenu();
    return;
  }

  // Админ — спрашиваем что делать
  const members = info.members ? Object.keys(info.members) : [];
  const choice = confirm(
    `Удалить «${displayName}» у ВСЕХ ${members.length} участников?\n\n` +
    `OK — удалить у всех (канал пропадёт навсегда)\n` +
    `Отмена — только скрыть у себя`
  );

  if (!choice) {
    // Только у себя
    db.ref("users/" + currentUser.uid + "/chats/" + chatId).update({
      deleted: true,
      lastMessage: "",
      lastTime: 0,
      unread: 0
    });
    if (currentPeer?.chatId === chatId) backBtn.click();
    closeChatMenu();
    return;
  }

  // ==== УДАЛЯЕМ У ВСЕХ ====
  try {
    const updates = {};

    // 1. Удаляем у каждого участника
    members.forEach(uid => {
      updates["users/" + uid + "/chats/" + chatId] = null;
    });

    // 2. Удаляем сам чат целиком (info + messages + typing)
    updates["chats/" + chatId] = null;

    await db.ref().update(updates);

    alert(`✅ «${displayName}» удалён у всех участников`);
    closeChatMenu();

    // Закрываем чат, если он открыт
    if (currentPeer && currentPeer.chatId === chatId) {
      backBtn.click();
    }
  } catch (err) {
    console.error(err);
    alert("Ошибка удаления: " + err.message);
  }
});

// ============ ПОИСК ============
searchBtn.addEventListener("click", () => {
  searchPanel.classList.toggle("open");
  if (searchPanel.classList.contains("open")) searchInput.focus();
  else { searchInput.value = ""; searchResults.innerHTML = ""; }
});

let searchTimer;
let searchVersion = 0;
searchInput.addEventListener("input", () => {
  const q = searchInput.value.trim().toLowerCase();
  const version = ++searchVersion;
  clearTimeout(searchTimer);
  searchResults.textContent = "";
  if (q.length < 2 || !currentUser) return;
  searchTimer = setTimeout(async () => {
    const matches = new Map(Object.entries(allUsers).filter(([uid, u]) =>
      uid !== currentUser.uid && [u.email, u.nick].some(s => s?.toLowerCase().includes(q))));
    let failed = false;
    try {
      const rows = await directory(currentUser, {action:"search", q});
      for (const row of rows) {
        if (!validUid(row.uid)) continue;
        const u = allUsers[row.uid] ||= {nick:row.nick, email:row.email};
        matches.set(row.uid, u);
      }
    } catch { failed = true; }
    if (version !== searchVersion || !searchInput.value.trim()) return;
    renderFound([...matches], failed);
  }, 220);
});

function renderFound(found, failed) {
  searchResults.textContent = "";
  if (found.length === 0) {
    searchResults.innerHTML = failed ? "Поиск временно недоступен" : "Никого не найдено";
    return;
  }
  found.slice(0, 10).forEach(([uid, u]) => {
    const displayName = u.nick || u.email;
    const letter = (displayName || "?")[0].toUpperCase();
    const hue = [...uid].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
    const avatarStyle = u.avatarBase64
      ? `background-image:url(${u.avatarBase64}); background-size:cover; background-position:center;`
      : `background:linear-gradient(135deg,hsl(${hue},70%,55%),hsl(${(hue+40)%360},70%,45%));`;
    const avatarText = u.avatarBase64 ? "" : letter;

    const li = document.createElement("li");
    li.className = "chat-item";
    li.innerHTML = `
      <div class="avatar" style="${avatarStyle}">${escapeHtml(avatarText)}</div>
      <div class="chat-info">
        <div class="chat-name">${escapeHtml(displayName)}</div>
        <div class="chat-last">${escapeHtml(u.email || "")}</div>
      </div>`;
    li.addEventListener("click", () => {
      searchPanel.classList.remove("open");
      searchInput.value = "";
      searchResults.innerHTML = "";
      const chatId = [currentUser.uid, uid].sort().join("_");
      openChatById(chatId, true);
    });
    searchResults.appendChild(li);
  });
}

function openChatById(chatId, isPrivate) {
  closeChatSearch();
  closeConversation();
  const peerUid = isPrivate ? getPeerUidFromPrivateChatId(chatId) : null;
  currentPeer = { uid: peerUid, chatId, isPrivate };
  syncSubscriptions();
  updateHeader();
  chatListEl.querySelectorAll(".chat-item").forEach(li => {
    li.classList.toggle("active", li.dataset.chatId === chatId);
  });
  if (isPrivate) {
    peerTypingRef = db.ref("chats/" + chatId + "/typing/" + peerUid);
    peerTypingRef.on("value", snap => {
      if (currentPeer?.chatId !== chatId) return;
      currentPeer.typing = !!snap.val();
      updateHeader();
    });
  }
  messagesRef = db.ref("chats/" + chatId + "/messages");
  stopHistory = listenHistory(messagesRef, chatId);

  if (peerInfoBlock) {
    peerInfoBlock.onclick = () => {
      if (isPrivate && peerUid) {
        // Личный чат — открываем профиль собеседника
        window.location.href = "user.html?uid=" + peerUid;
      } else {
        // Группа/канал — открываем "О чате"
        window.location.href = "group.html?id=" + chatId;
      }
    };
  }

  if (window.innerWidth < 768) showChatScreen();
}

function showTypingStatus() {
  peerStatusEl.innerHTML = `печатает<span class="typing-dots"><span></span><span></span><span></span></span>`;
  peerStatusEl.style.color = "#6b8dff";
}

function updatePeerStatusFromLastSeen(lastSeen) {
  const online = isOnline(lastSeen);
  peerStatusEl.textContent = online ? "● в сети" : "○ " + getStatusText(lastSeen);
  peerStatusEl.style.color = online ? "#4ade80" : "var(--text-dim)";
}

// ============ ОТПРАВКА ============
// Одна живая выборка. Вытеснение из окна не означает удаление из базы.
const PAGE_SIZE = 40;
function listenHistory(ref, chatId) {
  const uid = currentUser.uid;
  const rows = new Map();
  const more = document.createElement("button");
  more.className = "history-more";
  more.textContent = "Загрузка…";
  more.disabled = true;
  messagesEl.append(more);
  let query, listener, limit = PAGE_SIZE, stopped = false, initial = true;
  let pendingRead = {};
  let updating = false;

  function markRead() {
    if (stopped || document.hidden || updating || !Object.keys(pendingRead).length) return;
    const updates = pendingRead;
    pendingRead = {};
    updating = true;
    db.ref().update(updates).catch(err => {
      pendingRead = {};
      console.warn(err);
    }).finally(() => {
      updating = false;
      markRead();
    });
  }
  function onVisibility() {
    if (!document.hidden) {
      updateLastSeen();
      markRead();
    } else setTyping(false);
  }
  document.addEventListener("visibilitychange", onVisibility);

  function subscribe() {
    if (query) query.off("value", listener);
    more.disabled = searchOlder.disabled = true;
    more.hidden = false;
    more.textContent = "Загрузка…";
    query = ref.orderByKey().limitToLast(limit);
    listener = query.on("value", snapshot => {
      if (stopped) return;
      const previousHeight = messagesEl.scrollHeight;
      const atBottom = previousHeight - messagesEl.clientHeight - messagesEl.scrollTop < 80;
      const first = messagesEl.querySelector(".message-wrap");
      const anchor = first?.nextElementSibling || first;
      const offset = anchor?.getBoundingClientRect().top;
      const visible = new Set();
      const fragment = document.createDocumentFragment();
      let previous = more;
      let sent = false;
      pendingRead = {};
      snapshot.forEach(child => {
        const id = child.key;
        const msg = child.val();
        if (!msg?.uid || msg.deletedFor?.[uid]) return;
        visible.add(id);
        if (msg.uid !== uid && !msg.readBy?.[uid]) {
          pendingRead["chats/" + chatId + "/messages/" + id + "/readBy/" + uid] = true;
        }
        let row = rows.get(id);
        if (!row) {
          const wrap = renderMessage(id, msg);
          row = {wrap, msg};
          rows.set(id, row);
          if (initial) fragment.append(wrap);
          else previous.after(wrap);
          if (msg.uid === uid && id > (first?.dataset.msgId || "")) sent = true;
        } else {
          if (row.msg.readBy?.[currentPeer.uid] !== msg.readBy?.[currentPeer.uid] ||
              JSON.stringify(row.msg.reactions) !== JSON.stringify(msg.reactions)) {
            updateMessage(id, msg, row.wrap);
          }
          row.msg.reactions = msg.reactions;
          row.msg.readBy = msg.readBy;
        }
        previous = row.wrap;
      });
      for (const [id, row] of rows) {
        if (!visible.has(id)) { row.wrap.remove(); rows.delete(id); }
      }
      if (initial) messagesEl.append(fragment);
      more.disabled = false;
      more.hidden = snapshot.numChildren() < limit;
      more.textContent = "Загрузить предыдущие сообщения";
      if (initial || sent || (atBottom && !more.loading)) messagesEl.scrollTop = messagesEl.scrollHeight;
      else if (anchor?.isConnected) messagesEl.scrollTop += anchor.getBoundingClientRect().top - offset;
      initial = more.loading = false;
      if (chatSearchInput.value.trim()) runChatSearch(chatSearchInput.value);
      searchOlder.hidden = more.hidden;
      searchOlder.disabled = false;
      if (Object.keys(pendingRead).length || myChats[chatId]?.unread) {
        pendingRead["users/" + uid + "/chats/" + chatId + "/unread"] = null;
        queueMicrotask(markRead);
      }
    }, () => {
      more.disabled = searchOlder.disabled = false;
      more.textContent = "Повторить загрузку";
    });
  }
  more.onclick = () => {
    if (!initial) limit += PAGE_SIZE;
    more.loading = true;
    subscribe();
  };
  subscribe();
  return () => {
    stopped = true;
    query.off("value", listener);
    document.removeEventListener("visibilitychange", onVisibility);
    rows.clear();
  };
}

async function publish(chatId, data, media) {
  const uid = currentUser.uid;
  const chat = myChats[chatId] || {};
  if (chat.blocked) throw new Error("Чат заблокирован");
  const direct = isPrivateChatId(chatId);
  const info = chatInfoCache[chatId];
  if (!direct && (!info?.members?.[uid] || (info.type === "channel" && !info.admins?.[uid]))) {
    throw new Error("Нет права на отправку в этот чат");
  }
  const id = db.ref("chats/" + chatId + "/messages").push().key;
  const now = firebase.database.ServerValue.TIMESTAMP;
  const msg = { ...data, uid, timestamp: now };
  const updates = {};
  if (media) {
    updates["chats/" + chatId + "/media/" + id] = media;
    msg.hasCircle = true;
  }
  updates["chats/" + chatId + "/messages/" + id] = msg;
  const preview = (data.forwarded ? "➡ " : "") + (media ? "🎥 Кружок" : data.text.slice(0, 100));
  const recipients = direct ? [uid, getPeerUidFromPrivateChatId(chatId)] : Object.keys(info.members);
  for (const member of recipients) {
    const path = "users/" + member + "/chats/" + chatId + "/";
    updates[path + "lastMessage"] = preview;
    updates[path + "lastTime"] = now;
    updates[path + "lastId"] = id;
    if (member !== uid) updates[path + "unread"] = firebase.database.ServerValue.increment(1);
    else if (!data.forwarded) updates[path + "unread"] = 0;
    if (direct && member !== uid) updates[path + "peerName"] = currentUser.email;
    if (!direct) {
      updates[path + "chatType"] = info.type;
      updates[path + "chatName"] = info.name;
    }
  }
  await db.ref().update(updates);
}

function sendMessage() {
  const text = inputEl.value.trim();
  if (!text || !currentPeer || !messagesRef) return;
  const peer = currentPeer;
  const data = {text};
  if (replyTo) data.replyTo = {...replyTo};
  publish(peer.chatId, data).catch(err => {
    if (currentPeer === peer && !inputEl.value) inputEl.value = text;
    alert("Не удалось отправить сообщение. " + err.message);
  });
  setTyping(false);
  hideReplyPreview();
  inputEl.value = "";
  inputEl.focus();
}

sendBtn.addEventListener("click", sendMessage);
inputEl.addEventListener("keydown", e => { if (e.key === "Enter" && !e.isComposing) sendMessage(); });

// ============ REPLY ============
function showReplyPreview(name, text) {
  replyNameEl.textContent = name;
  replyTextEl.textContent = text;
  replyPreview.style.display = "flex";
}
function hideReplyPreview() {
  replyPreview.style.display = "none";
  replyTo = null;
}
replyCloseEl.addEventListener("click", hideReplyPreview);

// ============ СООБЩЕНИЯ ============
function renderMessage(msgId, msg) {
  // Если сообщение удалено у меня — не показываем
  if (msg.deletedFor && msg.deletedFor[currentUser.uid]) return;

  const wrap = document.createElement("div");
  wrap.className = "message-wrap";
  if (msg.uid === currentUser.uid) wrap.classList.add("mine");
  wrap.dataset.msgId = msgId;

  const msgEl = document.createElement("div");
  msgEl.className = "message";

  let inner = "";
  if (msg.replyTo) {
    inner += `
      <div class="msg-reply">
        <div class="msg-reply-name">${escapeHtml(msg.replyTo.name || "—")}</div>
        <div class="msg-reply-text">${escapeHtml(msg.replyTo.text || "")}</div>
      </div>`;
  }

  // Ссылки в тексте становятся кликабельными
  inner += `<div class="text">${linkify(msg.text || "")}</div>`;

  if (msg.circle || msg.hasCircle) {
    inner += '<div class="msg-circle"><video preload="none" playsinline></video><div class="circle-play">▶</div></div>';
  }

  msgEl.innerHTML = inner;

  // Клик по ссылке не открывает панель действий
  msgEl.querySelectorAll("a").forEach(a => {
    a.addEventListener("click", (e) => {
      e.stopPropagation();
    });
  });

  msgEl.addEventListener("click", (e) => {
    e.stopPropagation();
    if (wrap.dataset.swiped === "true") { wrap.dataset.swiped = "false"; return; }
    openActionsMenu(wrap, msgId, msg, msgEl);
  });

  wrap.appendChild(msgEl);
  attachSwipeToReply(wrap, msg);

  if (msg.timestamp) {
    const metaEl = document.createElement("div");
    metaEl.className = "msg-meta";

    const timeEl = document.createElement("span");
    timeEl.className = "msg-time";
    timeEl.textContent = formatMsgTime(msg.timestamp);
    metaEl.appendChild(timeEl);

    if (msg.uid === currentUser.uid) {
      const ticksEl = document.createElement("span");
      ticksEl.className = "msg-ticks";
      if (currentPeer && currentPeer.isPrivate && msg.readBy && msg.readBy[currentPeer.uid]) {
        ticksEl.classList.add("read");
        ticksEl.textContent = "✓✓";
      } else {
        ticksEl.textContent = "✓";
      }
      metaEl.appendChild(ticksEl);
    }
    wrap.appendChild(metaEl);
  }

  renderReaction(wrap, msgId, msg);
  // Клик по кружку — воспроизведение / пауза
  const circleEl = msgEl.querySelector(".msg-circle");
  if (circleEl) {
    const vid = circleEl.querySelector("video");
    const chatId = currentPeer.chatId;
    circleEl.addEventListener("click", async e => {
      e.stopPropagation();
      if (circleEl.dataset.busy) return;
      if (!vid.paused) {
        vid.pause();
        circleEl.classList.remove("playing");
        return;
      }
      circleEl.dataset.busy = "1";
      const icon = circleEl.querySelector(".circle-play");
      icon.textContent = "…";
      try {
        if (!vid.src) {
          const source = msg.circle || (await db.ref("chats/" + chatId + "/media/" + msgId).once("value")).val();
          if (!wrap.isConnected) return;
          if (!/^data:video\/(webm|mp4)[^,]*;base64,/.test(source)) throw new Error();
          vid.src = source;
        }
        await vid.play();
        circleEl.classList.add("playing");
      } catch { alert("Не удалось воспроизвести видео"); }
      finally { delete circleEl.dataset.busy; icon.textContent = "▶"; }
    });
    vid.addEventListener("ended", () => {
      circleEl.classList.remove("playing");
    });
  }
  return wrap;
}

function updateMessage(msgId, msg, wrap) {
  if (msg.uid === currentUser.uid && currentPeer && currentPeer.isPrivate) {
    const ticksEl = wrap.querySelector(".msg-ticks");
    if (ticksEl) {
      if (msg.readBy && msg.readBy[currentPeer.uid]) {
        ticksEl.classList.add("read");
        ticksEl.textContent = "✓✓";
      } else {
        ticksEl.classList.remove("read");
        ticksEl.textContent = "✓";
      }
    }
  }

  const oldReaction = wrap.querySelector(".msg-reaction");
  if (oldReaction) oldReaction.remove();
  renderReaction(wrap, msgId, msg);
}

function renderReaction(wrap, msgId, msg) {
  const reactions = msg.reactions || {};
  const count = Object.keys(reactions).length;
  if (count === 0) return;

  const meReacted = reactions[currentUser.uid];
  const reactEl = document.createElement("div");
  reactEl.className = "msg-reaction";
  if (meReacted) reactEl.classList.add("active");
  reactEl.textContent = `❤ ${count}`;

  reactEl.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleReaction(msgId, meReacted);
  });
  wrap.appendChild(reactEl);
}

function toggleReaction(msgId, meReacted) {
  if (!messagesRef) return;
  const ref = messagesRef.child(msgId + "/reactions/" + currentUser.uid);
  if (meReacted) ref.remove();
  else ref.set(true);
}

// ============ ПАНЕЛЬ ДЕЙСТВИЙ ============
// ============ ПАНЕЛЬ ДЕЙСТВИЙ НА СООБЩЕНИИ ============
// ============ ПАНЕЛЬ ДЕЙСТВИЙ НА СООБЩЕНИИ ============
function openActionsMenu(wrap, msgId, msg, msgEl) {
  document.querySelectorAll(".msg-actions").forEach(el => el.remove());

  const menu = document.createElement("div");
  menu.className = "msg-actions";

  // 1. Ответить
  const replyBtn = document.createElement("button");
  replyBtn.className = "msg-action-btn";
  replyBtn.innerHTML = `<span class="msg-action-icon">↩</span><span>Ответить</span>`;
  replyBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const authorName = msg.uid === currentUser.uid
      ? "Вы"
      : (currentPeer && currentPeer.name) || "Собеседник";
    replyTo = { text: (msg.text || "").slice(0, 80), uid: msg.uid, name: authorName };
    showReplyPreview(authorName, msg.text);
    inputEl.focus();
    menu.remove();
  });

  // 2. Копировать
  const copyBtn = document.createElement("button");
  copyBtn.className = "msg-action-btn";
  copyBtn.innerHTML = `<span class="msg-action-icon">📋</span><span>Копировать</span>`;
  copyBtn.addEventListener("click", async (e) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(msg.text || "");
      copyBtn.innerHTML = `<span class="msg-action-icon">✅</span><span>Скопировано</span>`;
      setTimeout(() => menu.remove(), 500);
    } catch (err) {
      alert("Не удалось скопировать: " + err.message);
      menu.remove();
    }
  });

  // 3. Переслать
  const forwardBtn = document.createElement("button");
  forwardBtn.className = "msg-action-btn";
  forwardBtn.innerHTML = `<span class="msg-action-icon">➡</span><span>Переслать</span>`;
  forwardBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    menu.remove();
    openForwardPicker(msg, msgId);
  });

  // 4. Удалить
  const deleteBtn = document.createElement("button");
  deleteBtn.className = "msg-action-btn danger";
  deleteBtn.innerHTML = `<span class="msg-action-icon">🗑</span><span>Удалить</span>`;
  deleteBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    menu.remove();
    deleteMessage(msgId, msg);
  });

  // 5. Реакция ❤
  const meReacted = msg.reactions && msg.reactions[currentUser.uid];
  const reactBtn = document.createElement("button");
  reactBtn.className = "msg-action-btn";
  reactBtn.innerHTML = `<span class="msg-action-icon">${meReacted ? "❤" : "🤍"}</span><span>${meReacted ? "Убрать" : "Реакция"}</span>`;
  reactBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleReaction(msgId, meReacted);
    menu.remove();
  });

  menu.appendChild(replyBtn);
  menu.appendChild(copyBtn);
  menu.appendChild(forwardBtn);
  menu.appendChild(deleteBtn);
  menu.appendChild(reactBtn);

  document.body.appendChild(menu);

  // ==== Позиционирование ====
  const msgRect = msgEl.getBoundingClientRect();
  const menuRect = menu.getBoundingClientRect();

  let top = msgRect.top - menuRect.height - 8;
  let left = msgRect.left;

  // Если не влезает сверху — показываем под сообщением
  if (top < 10) top = msgRect.bottom + 8;

  // Если вылезает справа — сдвигаем влево
  if (left + menuRect.width > window.innerWidth - 10) {
    left = window.innerWidth - menuRect.width - 10;
  }
  if (left < 10) left = 10;

  menu.style.top = top + "px";
  menu.style.left = left + "px";

}
document.addEventListener("click", event => {
  if (!event.target.closest(".msg-actions")) {
    document.querySelector(".msg-actions")?.remove();
  }
});

// ============ ЭКРАНЫ ============
window.matchMedia("(min-width: 768px)").addEventListener("change", event => {
  if (event.matches || !currentPeer) showListScreen();
  else showChatScreen();
});
function showChatScreen() {
  screenChatsEl.style.display = "none";
  screenChatEl.style.display = "flex";
}
function showListScreen() {
  screenChatEl.style.display = "none";
  screenChatsEl.style.display = "flex";
}
function closeConversation() {
  clearTimeout(typingTimeout);
  setTyping(false);
  if (stopHistory) stopHistory();
  stopHistory = messagesRef = null;
  if (peerTypingRef) peerTypingRef.off();
  peerTypingRef = null;
  if (circleModal.classList.contains("open")) closeCircleModal();
  messagesEl.replaceChildren();
  document.querySelectorAll(".msg-actions").forEach(el => el.remove());
  hideReplyPreview();
  inputEl.value = "";
  currentPeer = null;
}

backBtn.addEventListener("click", () => {
  closeConversation();
  closeChatSearch();
  scheduleList();
  // Возвращаем поле ввода (на случай, если было скрыто для канала)
  const chatFooter = document.querySelector(".chat-footer");
  if (chatFooter) chatFooter.style.display = "flex";
  showListScreen();
});

// ============ УТИЛИТЫ ============
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, m => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[m]));
}

// ============ СВАЙП ВЛЕВО ДЛЯ ОТВЕТА ============
function attachSwipeToReply(wrap, msg) {
  let startX = 0, startY = 0, currentX = 0;
  let isSwiping = false, isHorizontal = false;
  const THRESHOLD = 60;

  const onStart = (x, y) => {
    startX = x; startY = y; currentX = 0;
    isSwiping = true; isHorizontal = false;
    wrap.classList.add("swiping");
  };

  const onMove = (x, y) => {
    if (!isSwiping) return;
    const dx = x - startX, dy = y - startY;

    if (!isHorizontal) {
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) {
        isSwiping = false;
        wrap.classList.remove("swiping");
        return;
      }
      if (Math.abs(dx) > 8) isHorizontal = true;
    }

    if (dx < 0 && Math.abs(dx) < 100) {
      currentX = dx;
      wrap.style.transform = `translateX(${dx}px)`;
      wrap.classList.toggle("swipe-ready", Math.abs(dx) > THRESHOLD);
    }
  };

  const onEnd = () => {
    if (!isSwiping) {
      wrap.style.transform = "";
      wrap.classList.remove("swiping", "swipe-ready");
      return;
    }
    if (Math.abs(currentX) > THRESHOLD) {
      wrap.dataset.swiped = "true";
      try { if (navigator.vibrate) navigator.vibrate(15); } catch (e) {}
      const authorName = msg.uid === currentUser.uid ? "Вы"
        : (currentPeer && currentPeer.name) || "Собеседник";
      replyTo = { text: (msg.text || "").slice(0, 80), uid: msg.uid, name: authorName };
      showReplyPreview(authorName, msg.text);
      inputEl.focus();
    }
    wrap.style.transform = "";
    setTimeout(() => wrap.classList.remove("swiping", "swipe-ready"), 50);
    isSwiping = false; isHorizontal = false; currentX = 0;
  };

  wrap.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1) return;
    onStart(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });

  wrap.addEventListener("touchmove", (e) => {
    if (e.touches.length !== 1) return;
    onMove(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });

  wrap.addEventListener("touchend", onEnd);
  wrap.addEventListener("touchcancel", onEnd);
}

// ============ УТИЛИТА: сжатие изображения ============
function resizeImageToBase64(file, maxSize, quality) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > height && width > maxSize) {
          height = Math.round((height * maxSize) / width);
          width = maxSize;
        } else if (height > maxSize) {
          width = Math.round((width * maxSize) / height);
          height = maxSize;
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => reject(new Error("Не удалось загрузить"));
      img.src = ev.target.result;
    };
    reader.onerror = () => reject(new Error("Ошибка чтения"));
    reader.readAsDataURL(file);
  });
}

// ============ СОЗДАНИЕ ГРУППЫ / КАНАЛА ============
function openCreateMenu() {
  createMenuOverlay.classList.add("open");
  createMenu.classList.add("open");
}
function closeCreateMenu() {
  createMenuOverlay.classList.remove("open");
  createMenu.classList.remove("open");
}

createBtn.addEventListener("click", openCreateMenu);
createMenuOverlay.addEventListener("click", closeCreateMenu);
createCancel.addEventListener("click", closeCreateMenu);

createGroupBtn.addEventListener("click", () => {
  closeCreateMenu();
  openCreatePage("group");
});
createChannelBtn.addEventListener("click", () => {
  closeCreateMenu();
  openCreatePage("channel");
});

function openCreatePage(type) {
  createType = type;
  createPageTitle.textContent = type === "group" ? "Новая группа" : "Новый канал";
  createAvatarPreview.textContent = type === "group" ? "👥" : "📢";
  createAvatarPreview.style.backgroundImage = "";
  createAvatarPreview.style.background = "";
  createNameInput.value = "";
  createNameStatus.textContent = "";
  createMembersStatus.textContent = "";
  createSelectedMembers = {};
  createAvatarBase64 = null;
  createSubmitBtn.disabled = true;
  createSubmitBtn.textContent = "Создать";

  createMembers.innerHTML = `<div class="search-empty">Загрузка…</div>`;
  createPage.classList.add("open");

  renderCreateMembersAsync();
}
function closeCreatePage() {
  createPage.classList.remove("open");
}
createBackBtn.addEventListener("click", closeCreatePage);

async function renderCreateMembersAsync() {
  const groups = Object.keys(myChats).filter(id => !myChats[id].deleted && !isPrivateChatId(id));
  try {
    await Promise.all(groups.map(async id => {
      if (!chatInfoCache[id]) {
        const info = (await db.ref("chats/" + id + "/info").once("value")).val();
        if (info) chatInfoCache[id] = {...info, avatarBase64: safeAvatar(info.avatarBase64)};
      }
    }));
    const ids = new Set(groups.flatMap(id => Object.keys(chatInfoCache[id]?.members || {})));
    await Promise.all([...ids].filter(uid => uid !== currentUser.uid && !allUsers[uid])
      .map(async uid => { allUsers[uid] = await readProfile(uid); }));
    renderCreateMembers();
  } catch { createMembers.textContent = "Не удалось загрузить участников"; }
}

function renderCreateMembers() {
  createMembers.innerHTML = "";

  // Собираем uid'ы тех, с кем уже есть чат (личный или общий)
  const allowedUids = new Set();

  Object.entries(myChats).forEach(([chatId, chat]) => {
    if (chat.deleted) return;

    if (isPrivateChatId(chatId)) {
      // Личный чат — берём uid собеседника
      const peerUid = getPeerUidFromPrivateChatId(chatId);
      if (peerUid && peerUid !== currentUser.uid) {
        allowedUids.add(peerUid);
      }
    } else {
      // Группа/канал — берём всех участников из info
      const info = chatInfoCache[chatId];
      if (info && info.members) {
        Object.keys(info.members).forEach(uid => {
          if (uid !== currentUser.uid) allowedUids.add(uid);
        });
      }
    }
  });

  // Если никого нет — сообщение
  if (allowedUids.size === 0) {
    createMembers.innerHTML = `<div class="search-empty">Сначала начни чат с кем-нибудь</div>`;
    return;
  }

  // Рисуем только разрешённых
  allowedUids.forEach(uid => {
    const u = allUsers[uid];
    if (!u) return;

    const displayName = u.nick || u.email || "?";
    const letter = displayName[0].toUpperCase();
    const hue = [...uid].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;

    const avatarStyle = u.avatarBase64
      ? `background-image:url(${u.avatarBase64}); background-size:cover; background-position:center;`
      : `background:linear-gradient(135deg,hsl(${hue},70%,55%),hsl(${(hue+40)%360},70%,45%));`;
    const avatarText = u.avatarBase64 ? "" : letter;

    const div = document.createElement("div");
    div.className = "create-member";
    if (createSelectedMembers[uid]) div.classList.add("selected");
    div.dataset.uid = uid;

    div.innerHTML = `
      <div class="create-member-check"></div>
      <div class="create-member-avatar" style="${avatarStyle}">${escapeHtml(avatarText)}</div>
      <div class="create-member-name">${escapeHtml(displayName)}</div>
    `;

    div.addEventListener("click", () => {
      if (createSelectedMembers[uid]) {
        delete createSelectedMembers[uid];
        div.classList.remove("selected");
      } else {
        createSelectedMembers[uid] = true;
        div.classList.add("selected");
      }
      updateCreateSubmit();
    });

    createMembers.appendChild(div);
  });
}

createNameInput.addEventListener("input", updateCreateSubmit);
function updateCreateSubmit() {
  const hasName = createNameInput.value.trim().length >= 2;
  const hasMembers = Object.keys(createSelectedMembers).length > 0;
  createSubmitBtn.disabled = !(hasName && hasMembers);
}

createAvatarBtn.addEventListener("click", () => createAvatarInput.click());
createAvatarInput.addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) return;
  if (file.size > 8 * 1024 * 1024) { alert("Файл больше 8 МБ"); return; }

  try {
    const base64 = await resizeImageToBase64(file, 300, 0.75);
    createAvatarBase64 = base64;
    createAvatarPreview.style.backgroundImage = `url(${base64})`;
    createAvatarPreview.style.backgroundSize = "cover";
    createAvatarPreview.style.backgroundPosition = "center";
    createAvatarPreview.textContent = "";
  } catch (err) {
    alert("Ошибка загрузки: " + err.message);
  }
});

createSubmitBtn.addEventListener("click", async () => {
  const name = createNameInput.value.trim();
  const members = Object.keys(createSelectedMembers);

  if (name.length < 2) {
    createNameStatus.style.color = "#f87171";
    createNameStatus.textContent = "Название слишком короткое";
    return;
  }
  if (members.length === 0) {
    createMembersStatus.style.color = "#f87171";
    createMembersStatus.textContent = "Выбери хотя бы одного участника";
    return;
  }

  createSubmitBtn.disabled = true;
  createSubmitBtn.textContent = "Создаём…";

  try {
    const chatId = db.ref("chats").push().key;
    const membersMap = {};
    membersMap[currentUser.uid] = true;
    members.forEach(uid => { membersMap[uid] = true; });

    const adminsMap = {};
    adminsMap[currentUser.uid] = true;

    const chatInfo = {
      type: createType,
      name: name,
      avatarBase64: createAvatarBase64 || null,
      members: membersMap,
      admins: adminsMap,
      createdBy: currentUser.uid,
      createdAt: Date.now()
    };

    const updates = {["chats/" + chatId + "/info"]: chatInfo};
    Object.keys(membersMap).forEach(uid => {
      updates["users/" + uid + "/chats/" + chatId] = {
        lastMessage: "",
        lastTime: Date.now(),
        unread: 0,
        chatType: createType,
        chatName: name
      };
    });

    await db.ref().update(updates);

    closeCreatePage();
    alert(`✅ ${createType === "group" ? "Группа" : "Канал"} "${name}" создан${createType === "group" ? "а" : ""}!`);

  } catch (err) {
    console.error(err);
    createNameStatus.style.color = "#f87171";
    createNameStatus.textContent = "Ошибка: " + err.message;
    createSubmitBtn.disabled = false;
    createSubmitBtn.textContent = "Создать";
  }
});
// ============ ССЫЛКИ В ТЕКСТЕ ============
function linkify(text) {
  // Сначала экранируем HTML-теги (защита от XSS)
  const escaped = escapeHtml(text);

  // Регулярка ловит http:// https:// www. telegram и т.п.
  const urlRegex = /((https?:\/\/|www\.)[^\s<]+)/gi;

  return escaped.replace(urlRegex, (url) => {
    // Убираем хвостовые точки, запятые и скобки
    let clean = url.replace(/[.,;:!?)\]}]+$/, "");
    let trailing = url.slice(clean.length);

    // Если без http:// — добавим для href, но покажем как есть
    const href = clean.startsWith("http") ? clean : "https://" + clean;

    return `<a href="${href}" target="_blank" rel="noopener noreferrer" class="msg-link">${clean}</a>${trailing}`;
  });
}
// ============ ПРИСОЕДИНЕНИЕ ПО ССЫЛКЕ ============
async function joinChatById(chatId) {
  if (!currentUser || !chatId) return;

  try {
    const infoSnap = await db.ref("chats/" + chatId + "/info").once("value");
    if (!infoSnap.exists()) {
      alert("Чат не найден. Возможно, ссылка устарела.");
      cleanJoinParam();
      return;
    }

    const info = infoSnap.val();
    info.avatarBase64 = safeAvatar(info.avatarBase64);
    chatInfoCache[chatId] = info;
    const members = info.members || {};

    // Уже участник?
    if (members[currentUser.uid]) {
      if (myChats[chatId]?.deleted) {
        await db.ref("users/" + currentUser.uid + "/chats/" + chatId + "/deleted").remove();
      }
      openChatById(chatId, false);
      cleanJoinParam();
      return;
    }

    // Спрашиваем подтверждение
    const typeName = info.type === "channel" ? "канал" : "группу";
    const ok = confirm(`Вступить в ${typeName} «${info.name}»?`);
    if (!ok) {
      cleanJoinParam();
      return;
    }

    await db.ref().update({
      ["chats/" + chatId + "/info/members/" + currentUser.uid]: true,
      ["users/" + currentUser.uid + "/chats/" + chatId]: {
        lastMessage: "Вы вступили в чат", lastTime: Date.now(), unread: 0,
        chatType: info.type, chatName: info.name
      }
    });
    info.members = {...members, [currentUser.uid]: true};

    alert(`✅ Вы вступили в ${typeName} «${info.name}»`);
    cleanJoinParam();

    // Открываем чат
    openChatById(chatId, false);

  } catch (err) {
    console.error("Ошибка присоединения:", err);
    alert("Не удалось присоединиться: " + err.message);
    cleanJoinParam();
  }
}

function cleanJoinParam() {
  // Убираем ?join=... из URL
  if (window.history.replaceState) {
    const url = window.location.origin + window.location.pathname;
    window.history.replaceState({}, document.title, url);
  }
}
// ============ УДАЛЕНИЕ СООБЩЕНИЯ ============
async function deleteMessage(msgId, msg) {
  if (!messagesRef) return;

  const isMine = msg.uid === currentUser.uid;
  if (!isMine) {
    alert("Можно удалять только свои сообщения.");
    return;
  }

  // Спрашиваем — удалить у всех или только у себя
  const isGroup = currentPeer && !currentPeer.isPrivate;
  let choice = "self";

  if (isGroup) {
    const forAll = confirm(
      "Удалить сообщение?\n\n" +
      "OK — удалить у ВСЕХ участников\n" +
      "Отмена — удалить только у себя"
    );
    choice = forAll ? "all" : "self";
  } else {
    const forAll = confirm(
      "Удалить сообщение?\n\n" +
      "OK — удалить у всех\n" +
      "Отмена — удалить только у себя"
    );
    choice = forAll ? "all" : "self";
  }

  try {
    if (choice === "all") {
      const changes = {["messages/" + msgId]: null};
      if (msg.hasCircle) changes["media/" + msgId] = null;
      await messagesRef.parent.update(changes);
    } else {
      await messagesRef.child(msgId + "/deletedFor/" + currentUser.uid).set(true);
    }
  } catch (err) {
    console.error(err);
    alert("Ошибка удаления: " + err.message);
  }
}

// ============ ВЫБОР ЧАТА ДЛЯ ПЕРЕСЫЛКИ ============
function openForwardPicker(msg, msgId) {
  const sourceId = currentPeer.chatId;
  // Удаляем старое окно, если есть
  document.querySelectorAll(".forward-modal").forEach(el => el.remove());

  const modal = document.createElement("div");
  modal.className = "forward-modal";

  const overlay = document.createElement("div");
  overlay.className = "forward-modal-overlay";

  const box = document.createElement("div");
  box.className = "forward-modal-box";

  const title = document.createElement("div");
  title.className = "forward-modal-title";
  title.textContent = "Переслать в...";
  box.appendChild(title);

  const list = document.createElement("div");
  list.className = "forward-modal-list";

  // Собираем список чатов
  const chatEntries = Object.entries(myChats)
    .filter(([cid, chat]) => !chat.deleted)
    .sort((a, b) => (b[1].lastTime || 0) - (a[1].lastTime || 0));

  if (chatEntries.length === 0) {
    list.innerHTML = `<div class="forward-modal-empty">Пока нет чатов</div>`;
  }

  chatEntries.forEach(([cid, chat]) => {
    const isPrivate = isPrivateChatId(cid);

    let displayName = "?";
    let avatarStyle = "";
    let avatarText = "";

    if (isPrivate) {
      const peerUid = getPeerUidFromPrivateChatId(cid);
      const peer = allUsers[peerUid] || {};
      displayName = peer.nick || peer.email || "?";
      const letter = displayName[0].toUpperCase();
      const hue = [...peerUid].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
      avatarStyle = peer.avatarBase64
        ? `background-image:url(${peer.avatarBase64}); background-size:cover; background-position:center;`
        : `background:linear-gradient(135deg,hsl(${hue},70%,55%),hsl(${(hue+40)%360},70%,45%));`;
      avatarText = peer.avatarBase64 ? "" : letter;
    } else {
      const info = chatInfoCache[cid] || {};
      displayName = info.name || chat.chatName || "Группа";
      const letter = displayName[0].toUpperCase();
      const hue = [...cid].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
      avatarStyle = info.avatarBase64
        ? `background-image:url(${info.avatarBase64}); background-size:cover; background-position:center;`
        : `background:linear-gradient(135deg,hsl(${hue},70%,55%),hsl(${(hue+40)%360},70%,45%));`;
      avatarText = info.avatarBase64 ? "" : letter;
    }

    const item = document.createElement("div");
    item.className = "forward-modal-item";
    item.innerHTML = `
      <div class="avatar small" style="${avatarStyle}">${escapeHtml(avatarText)}</div>
      <div class="forward-modal-name">${escapeHtml(displayName)}</div>
    `;

    item.addEventListener("click", async () => {
      try {
        if (modal.dataset.busy) return;
        modal.dataset.busy = "1";
        const media = msg.circle || (msg.hasCircle && (await db.ref("chats/" + sourceId + "/media/" + msgId).once("value")).val());
        if (msg.hasCircle && !media) throw new Error("Видео не найдено");
        await publish(cid, {text: msg.text || "", forwarded: true}, media);
        modal.remove();
      } catch (err) {
        console.error(err);
        delete modal.dataset.busy;
        alert("Ошибка пересылки: " + err.message);
      }
    });

    list.appendChild(item);
  });

  box.appendChild(list);

  // Кнопка отмены
  const cancel = document.createElement("button");
  cancel.className = "forward-modal-cancel";
  cancel.textContent = "Отмена";
  cancel.addEventListener("click", () => modal.remove());
  box.appendChild(cancel);

  modal.appendChild(overlay);
  modal.appendChild(box);
  document.body.appendChild(modal);

  overlay.addEventListener("click", () => modal.remove());
}

// Видео-кружки загружаются только по нажатию.
let previewUrl;
circleBtn.addEventListener("click", openCircleModal);
circleOverlay.addEventListener("click", closeCircleModal);
circleCancel.addEventListener("click", closeCircleModal);
circleRecord.addEventListener("click", toggleRecording);
circleSend.addEventListener("click", sendCircle);

async function openCircleModal() {
  if (!currentPeer || !messagesRef) {
    alert("Открой чат сначала");
    return;
  }

  try {
    // Запрашиваем камеру и микрофон (фронтальная)
    const peer = currentPeer;
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: 480, height: 480 },
      audio: true
    });

    if (peer !== currentPeer || mediaStream) {
      stream.getTracks().forEach(t => t.stop());
      return;
    }
    mediaStream = stream;
    circleVideo.srcObject = mediaStream;
    circleVideo.muted = true;

    circleModal.classList.add("open");
    resetCircleUI();
  } catch (err) {
    console.error(err);
    alert("Не удалось получить доступ к камере: " + err.message);
  }
}

function closeCircleModal() {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = null;
  circleVideo.removeAttribute("src");
  circleVideo.loop = false;
  if (mediaRecorder) mediaRecorder.onstop = mediaRecorder.ondataavailable = null;
  // Останавливаем запись
  if (mediaRecorder && mediaRecorder.state !== "inactive") {
    mediaRecorder.stop();
  }

  // Останавливаем камеру
  if (mediaStream) {
    mediaStream.getTracks().forEach(t => t.stop());
    mediaStream = null;
  }

  // Чистим таймер
  if (recordTimerInterval) {
    clearInterval(recordTimerInterval);
    recordTimerInterval = null;
  }

  circleVideo.srcObject = null;
  circleModal.classList.remove("open");
  resetCircleUI();
}

function resetCircleUI() {
  circleRecord.classList.remove("recording");
  circleRecord.style.display = "grid";
  circleHint.style.display = "block";
  circleHint.textContent = "Нажми, чтобы записать";
  circlePreviewControls.style.display = "none";
  circleTimer.textContent = "0:00 / 0:15";
  recordedChunks = [];
  recordedBlob = null;
  recordStartTime = 0;
}

function toggleRecording() {
  // Если уже пишем — стоп
  if (mediaRecorder && mediaRecorder.state === "recording") {
    stopRecording();
    return;
  }

  startRecording();
}

function startRecording() {
  if (!mediaStream) return;

  recordedChunks = [];

  try {
    const mimeType = ["video/mp4", "video/webm;codecs=vp8,opus", "video/webm"].find(t => MediaRecorder.isTypeSupported(t));
    mediaRecorder = new MediaRecorder(mediaStream, {
      ...(mimeType && {mimeType}),
      videoBitsPerSecond: 300000,  // 300 Кбит/с — маленький размер
      audioBitsPerSecond: 32000
    });
  } catch (err) {
    console.error(err);
    alert("Запись видео не поддерживается: " + err.message);
    return;
  }

  mediaRecorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) recordedChunks.push(e.data);
  };

  mediaRecorder.onstop = () => {
    recordedBlob = new Blob(recordedChunks, { type: mediaRecorder.mimeType.split(";")[0] || "video/webm" });
    showPreview();
  };

  try { mediaRecorder.start(); }
  catch { closeCircleModal(); alert("Не удалось начать запись"); return; }
  recordStartTime = Date.now();

  circleRecord.classList.add("recording");
  circleHint.textContent = "Запись идёт... Нажми ещё раз, чтобы остановить";

  // Таймер
  recordTimerInterval = setInterval(() => {
    const elapsed = Math.floor((Date.now() - recordStartTime) / 1000);
    const mm = Math.floor(elapsed / 60);
    const ss = String(elapsed % 60).padStart(2, "0");
    circleTimer.textContent = `${mm}:${ss} / 0:15`;

    // Автостоп через 15 секунд
    if (elapsed >= MAX_RECORD_SECONDS) {
      stopRecording();
    }
  }, 200);
}

function stopRecording() {
  if (mediaRecorder && mediaRecorder.state === "recording") {
    mediaRecorder.stop();
  }

  if (recordTimerInterval) {
    clearInterval(recordTimerInterval);
    recordTimerInterval = null;
  }

  circleRecord.classList.remove("recording");
  circleRecord.style.display = "none";
  circleHint.style.display = "none";
}

function showPreview() {
  if (!recordedBlob) return;

  // Показываем превью кружка
  previewUrl = URL.createObjectURL(recordedBlob);
  circleVideo.srcObject = null;
  circleVideo.src = previewUrl;
  circleVideo.muted = true;
  circleVideo.loop = true;
  circleVideo.play().catch(() => {});

  circlePreviewControls.style.display = "flex";
  circleTimer.textContent = "Проверь и отправь";

  // Освобождаем камеру (она уже не нужна)
  if (mediaStream) {
    mediaStream.getTracks().forEach(t => t.stop());
    mediaStream = null;
  }
}

async function sendCircle() {
  if (!recordedBlob) {
    alert("Сначала запиши кружок");
    return;
  }

  if (recordedBlob.size > 770000) {
    alert("Кружок слишком большой. Попробуй короче.");
    return;
  }

  circleSend.disabled = true;
  circleSend.textContent = "Отправка...";

  try {
    const peer = currentPeer;
    const blob = recordedBlob;
    const base64 = await blobToBase64(blob);
    if (peer !== currentPeer || blob !== recordedBlob) return;
    const data = {text: "", mimeType: blob.type};
    if (replyTo) data.replyTo = {...replyTo};
    await publish(peer.chatId, data, base64);
    if (peer === currentPeer && blob === recordedBlob) {
      hideReplyPreview();
      closeCircleModal();
    }
  } catch (err) {
    console.error(err);
    alert("Ошибка отправки: " + err.message);
  } finally {
    circleSend.disabled = false;
    circleSend.textContent = "Отправить";
  }
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
