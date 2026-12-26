// Профиль читается по полям, без списка чатов и чужих превью.
const profileFields = ["nick", "email", "avatarBase64", "lastSeen"];

function validUid(uid) {
  return typeof uid === "string" && /^[a-zA-Z0-9]{28}$/.test(uid);
}

function safeAvatar(value) {
  return typeof value === "string" && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value) ? value : null;
}

async function readProfile(uid, fields = profileFields) {
  if (!validUid(uid)) return {};
  const data = {};
  await Promise.all(fields.map(async field => {
    if (field === "email" && uid !== auth.currentUser?.uid) return;
    const value = (await db.ref("users/" + uid + "/" + field).once("value")).val();
    data[field] = field === "avatarBase64" ? safeAvatar(value) : value;
  }));
  return data;
}

async function directory(user, data) {
  const token = await user.getIdToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);
  try {
    const response = await fetch("https://jewkotrmmiqosqcddgwg.supabase.co/functions/v1/directory", {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify(data), signal: controller.signal, cache: "no-store"
    });
    if (!response.ok) throw new Error("Поиск недоступен (" + response.status + ")");
    return await response.json();
  } finally { clearTimeout(timer); }
}

function syncDirectory(user, nick) {
  const key = "directory:" + user.uid;
  const version = JSON.stringify([user.email, nick || ""]);
  if (sessionStorage.getItem(key) === version) return;
  directory(user, { action: "sync", nick: nick || "" })
    .then(() => sessionStorage.setItem(key, version))
    .catch(() => console.warn("Поиск обновится при следующем входе"));
}

auth.onAuthStateChanged(user => {
  if (!user) {
    const join = new URLSearchParams(location.search).get("join");
    if (join) localStorage.setItem("pendingJoin", join);
    location.replace("index.html");
    return;
  }
  window.__user = user;
  db.ref("users/" + user.uid).update({
    email: user.email, lastSeen: firebase.database.ServerValue.TIMESTAMP
  }).catch(console.warn);

  window.myProfile = readProfile(user.uid, ["nick", "avatarBase64"]);
  window.myProfile.then(data => {
    const display = data.nick || user.email || "?";
    const name = document.getElementById("drawerEmail");
    const avatar = document.getElementById("drawerAvatar");
    if (name) name.textContent = display;
    if (avatar) {
      avatar.style.backgroundImage = data.avatarBase64 ? "url(" + data.avatarBase64 + ")" : "";
      avatar.textContent = data.avatarBase64 ? "" : display[0].toUpperCase();
    }
    syncDirectory(user, data.nick);
  }).catch(console.warn);
});

// Drawer: открытие/закрытие
const drawerEl = document.getElementById("drawer");
const drawerOverlayEl = document.getElementById("drawerOverlay");
const menuBtnEl = document.getElementById("menuBtn");

function openDrawer() {
  if (drawerEl) drawerEl.classList.add("open");
  if (drawerOverlayEl) drawerOverlayEl.classList.add("open");
}

function closeDrawer() {
  if (drawerEl) drawerEl.classList.remove("open");
  if (drawerOverlayEl) drawerOverlayEl.classList.remove("open");
}

if (menuBtnEl) menuBtnEl.addEventListener("click", openDrawer);
if (drawerOverlayEl) drawerOverlayEl.addEventListener("click", closeDrawer);

// Выход
const logoutBtnEl = document.getElementById("drawerLogout");

if (logoutBtnEl) {
  logoutBtnEl.addEventListener("click", () => {
    const u = window.__user;
    if (u) {
      db.ref("users/" + u.uid).update({ lastSeen: Date.now() });
    }
    if (u) sessionStorage.removeItem("directory:" + u.uid);
    if (window.OneSignal?.logout) window.OneSignal.logout().catch(console.warn);
    auth.signOut();
  });
}
