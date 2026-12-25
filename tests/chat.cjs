// UI test with synthetic messages. Requires Chrome, playwright-core, firebase@10.12.0
// and a local Realtime Database emulator on 127.0.0.1:9195.
// Run from repository root with node tests/chat.cjs.
const { chromium, webkit } = require("playwright-core"),
  fs = require("fs"),
  path = require("path"),
  assert = require("node:assert/strict");
const me = "A".repeat(28),
  other = "B".repeat(28),
  third = "C".repeat(28),
  chat = me + "_" + other;
const group = "-" + "x".repeat(19);
const sdkRoot = path.resolve(
  require.resolve("firebase/compat/app"),
  "../../../..",
);
const rules = JSON.parse(fs.readFileSync("database.rules.json"));
const base = "http://127.0.0.1:9195/";
async function admin(p, body) {
  const res = await fetch(base + p + ".json?ns=demo-vibe-ui", {
    method: body === undefined ? "GET" : "PUT",
    headers: { Authorization: "Bearer owner" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw Error(await res.text());
  return res.json();
}
const profile = (nick, uid) => ({
  nick,
  email: uid + "@test.example",
  chats: { [chat]: { lastTime: 200, lastMessage: "hi" } },
});
const messages = Object.fromEntries(
  Array.from({ length: 1000 }, (_, i) => [
    "-0x" + String(i).padStart(6, "0"),
    {
      uid: other,
      text: "test " + i + " https://example.com",
      timestamp: i + 1,
      readBy: { [me]: true },
    },
  ]),
);
async function run(browser) {
  const root = process.cwd();
  await admin(".settings/rules", rules);
  await admin("", {
    users: { [me]: profile("Me", me), [other]: profile("Other", other) },
    chats: { [chat]: { messages } },
  });
  const page = await browser.newPage({
    viewport: { width: 393, height: 852 },
    hasTouch: true,
    isMobile: true,
    serviceWorkers: "block",
  });
  if (browser.browserType() === chromium)
    await page.context().grantPermissions(["local-network-access"], {
      origin: "http://localhost:5555",
    });
  const errors = [];
  page.on("pageerror", (err) => {
    errors.push(err.message);
    console.log("error", err.message);
  });
  page.on("console", (m) => {
    if (["warning", "error"].includes(m.type()))
      console.log(m.text().slice(0, 200));
  });
  page.on("dialog", async (d) => {
    console.log("DIALOG", d.message());
    await d.accept();
  });
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url()),
      file = url.pathname.slice(1);
    if (url.host === "www.gstatic.com")
      return route.fulfill({ path: path.join(sdkRoot, path.basename(file)) });
    if (url.host.includes("supabase"))
      return route.fulfill({
        json: [],
        headers: { "Access-Control-Allow-Origin": "*" },
      });
    if (url.host === "127.0.0.1:9195") return route.continue();
    if (url.host !== "localhost:5555")
      return route.fulfill({ body: "", contentType: "text/javascript" });
    if (file === "scripts/firebase-config.js")
      return route.fulfill({
        contentType: "text/javascript",
        body: `
     firebase.initializeApp({projectId:'demo-vibe-ui',databaseURL:'https://demo-vibe-ui.firebaseio.com'});
     const testUser={uid:'${me}',email:'${me}@test.example',providerData:[], getIdToken:async()=>'dummy'};
     window.auth={isSignInWithEmailLink:()=>false,onAuthStateChanged:f=>setTimeout(()=>f(location.pathname==="/index.html"?null:testUser),0),currentUser:testUser};
     if (firebase.database) window.db=firebase.database();
     if (firebase.database) db.useEmulator('127.0.0.1',9195,{mockUserToken:{sub:testUser.uid,email:testUser.email}});
   `,
      });
    return route.fulfill({ path: path.join(root, file) });
  });
  page.setDefaultTimeout(7500);
  await page.goto("http://localhost:5555/chat.html");
  await page.waitForSelector("#chatList .chat-item");
  await page.waitForFunction(
    () => document.querySelector(".chat-name").textContent === "Other",
  );
  const measurement = await page.evaluate(async () => {
    const start = performance.now();
    document.querySelector("#chatList .chat-item").click();
    await new Promise((resolve) => {
      const observer = new MutationObserver(() => {
        if (document.querySelectorAll(".message-wrap").length >= 40) {
          observer.disconnect();
          resolve();
        }
      });
      observer.observe(document.querySelector("#messages"), {
        childList: true,
      });
      setTimeout(resolve, 8000);
    });
    await new Promise((r) =>
      requestAnimationFrame(() => requestAnimationFrame(r)),
    );
    return {
      ms: Math.round(performance.now() - start),
      count: document.querySelectorAll(".message-wrap").length,
    };
  });
  console.log("First page", measurement);
  assert.equal(measurement.count, 40);
  assert.equal(await page.locator(".message-wrap.arriving").count(), 0);
  assert.equal(
    await page.locator(".message-wrap .text").first().textContent(),
    "test 960 https://example.com",
  );
  await page.evaluate(() => {
    messagesEl.dispatchEvent(new WheelEvent("wheel", { deltaY: -120 }));
    messagesEl.scrollTop = 1;
  });
  await page.waitForFunction(
    () => document.querySelectorAll(".message-wrap").length === 80,
  );
  await page.fill("#messageInput", "Hello!");
  await page.press("#messageInput", "Enter");
  await page.waitForTimeout(500);
  await page.waitForFunction(() =>
    document.querySelector("#messages").textContent.includes("Hello!"),
  );
  assert.equal(await page.locator(".arriving.mine .text").last().textContent(), "Hello!");
  assert.equal(await admin("users/" + other + "/chats/" + chat + "/unread"), 1);
  await page.evaluate(
    async ({ chat, group, me, other, third }) => {
      await publish(chat, { text: "forward", forwarded: true });
      await publish(chat, { text: "" }, "data:video/mp4;base64,AAAA");
      await db.ref().update({
        ["chats/" + group + "/info"]: {
          name: "Example",
          type: "group",
          createdBy: me,
          members: { [me]: true, [other]: true },
          admins: { [me]: true },
        },
        ["users/" + me + "/chats/" + group]: {
          chatType: "group",
          chatName: "Example",
          lastTime: 10,
          unread: 0,
        },
        ["users/" + other + "/chats/" + group]: {
          chatType: "group",
          chatName: "Example",
          lastTime: 10,
          unread: 0,
        },
      });
    },
    { chat, group, me, other, third },
  );
  await page.waitForFunction((group) => !!chatInfoCache[group], group);
  await page.evaluate(async (id) => {
    openChatById(id, false);
    await publish(id, { text: "hello group" });
  }, group);
  assert.equal(
    await admin("users/" + other + "/chats/" + group + "/unread"),
    1,
  );
  await page.locator("#backBtn").click();
  await page.evaluate((id) => openChatById(id, true), chat);
  await page.waitForSelector(".message-wrap");
  await admin("chats/" + chat + "/messages/-zzz", {
    text: "new",
    uid: other,
    timestamp: 2000,
  });
  await page.waitForFunction(() =>
    document.querySelector("#messages").textContent.includes("new"),
  );
  await page.waitForTimeout(300);
  assert.equal(
    await admin("chats/" + chat + "/messages/-zzz/readBy/" + me),
    true,
  );
  await page.evaluate(() => runChatSearch("example"));
  assert.equal(await page.locator('a[href="https://example.com"]').count(), 36);
  await page.evaluate(() => {
    closeChatSearch();
    openChatSearch();
  });
  await page.fill("#chatSearchInput", "test 930");
  await page.getByText("Ранее", { exact: true }).click();
  await page.waitForTimeout(500);
  assert.equal(await page.locator("#messages .msg-highlight").count(), 1);
  await page.evaluate(() => closeChatSearch());
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [430, 932],
    [844, 390],
    [393, 852],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(100);
    const layout = await page.evaluate(() => {
      const area = (el) => el.getBoundingClientRect();
      return {
        back: area(backBtn).width,
        right: area(sendBtn).right,
        bottom: area(sendBtn).bottom,
        field: area(inputEl).width,
        overflow: messagesEl.scrollWidth - messagesEl.clientWidth,
        size: getComputedStyle(inputEl).fontSize,
      };
    });

    assert.ok(
      layout.back >= 40 && layout.right <= width && layout.bottom <= height,
    );
    assert.ok(
      layout.field > 120 && layout.overflow === 0 && layout.size === "16px",
    );
  }
  await page.evaluate(() => {
    messagesEl.scrollTop = messagesEl.scrollHeight;
    inputEl.focus();
  });
  await page.waitForTimeout(100);
  await page.evaluate(() => {
    Object.defineProperty(visualViewport, "height", {
      value: 470,
      configurable: true,
    });
    visualViewport.dispatchEvent(new Event("resize"));
  });
  await page.waitForTimeout(150);
  assert.ok(
    await page.evaluate(
      () =>
        sendBtn.getBoundingClientRect().bottom <= 470 &&
        messagesEl.scrollHeight -
          messagesEl.clientHeight -
          messagesEl.scrollTop <
          3,
    ),
  );
  await page.evaluate(() => {
    delete visualViewport.height;
    visualViewport.dispatchEvent(new Event("resize"));
    inputEl.blur();
  });
  await page.waitForTimeout(150);
  await page.locator("#chatMenuBtn").tap();
  await page.waitForTimeout(300);
  assert.ok(
    await page.evaluate(
      () => menuCancel.getBoundingClientRect().bottom < innerHeight,
    ),
  );
  await page.locator("#menuCancel").tap();
  await page.waitForTimeout(300);
  await page.evaluate(async () => {
    const row = messagesEl.querySelector(".message-wrap:last-child .message");
    async function swipe(x, y, endX, endY, finish = "touchend") {
      for (const [type, clientX, clientY] of [
        ["touchstart", x, y],
        ["touchmove", endX, endY],
        [finish, endX, endY],
      ]) {
        const event = new Event(type, { bubbles: true });
        Object.defineProperty(event, "touches", {
          value: [{ clientX, clientY }],
        });
        row.dispatchEvent(event);
        if (type === "touchmove") await new Promise(requestAnimationFrame);
      }
    }
    await swipe(220, 300, 150, 302, "touchcancel");
    await swipe(220, 300, 150, 100);
    if (replyTo) throw Error("Cancelled/vertical swipe");
    await swipe(220, 300, 140, 302);
    if (!replyTo) throw Error("Missing reply");
    inputEl.value = "draft";
    await swipe(50, 300, 180, 302);
  });
  await page.waitForFunction(() => !currentPeer && !screenChatsEl.classList.contains("peeking"));
  await page.locator('#chatList [data-chat-id="' + chat + '"]').tap();
  assert.equal(await page.inputValue("#messageInput"), "draft");
  console.log("PASS phone layouts, keyboard resize, menu, swipe and draft");
  await page.setViewportSize({ width: 320, height: 568 });
  for (const file of [
    "index.html",
    "profile.html",
    "settings.html",
    "about.html",
    "user.html?uid=" + other,
    "group.html?id=" + group,
  ]) {
    await page.goto("http://localhost:5555/" + file);
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement)
      .getPropertyValue("--phone-glass").trim()), "1");
    if (file === "index.html") {
      await page.evaluate(() => {
        window.flashes = 0;
        document.addEventListener("animationstart", event => {
          if (event.animationName === "flash") window.flashes++;
        });
      });
      await page.locator('[data-tab="password"].auth-tab').tap();
      await page.waitForFunction(() => window.flashes > 0);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.waitForSelector(".glass-flash", { state: "detached" });
      const count = await page.evaluate(() => window.flashes);
      await page.locator('[data-tab="link"].auth-tab').tap();
      await page.waitForTimeout(100);
      assert.equal(await page.evaluate(() => window.flashes), count);
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.locator('[data-tab="password"].auth-tab').tap();
    }
    await page.waitForTimeout(200);
    const overflow = await page.evaluate(() =>
      [
        ...document.querySelectorAll(
          "input:not([type=hidden]),button,.form-block,.auth-box,.page-header",
        ),
      ]
        .filter(
          (el) =>
            el.offsetWidth &&
            (el.getBoundingClientRect().right > innerWidth + 1 ||
              getComputedStyle(el).opacity === "0"),
        )
        .map((el) => el.id || el.className),
    );

    assert.deepEqual(overflow, []);
  }
  assert.deepEqual(errors, []);
  console.log("PASS page, history, send, group, receipts, link search");
  await page.close();

  const desktop = await browser.newPage({ serviceWorkers: "block" });
  await desktop.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.host !== "localhost:5555" || url.pathname.startsWith("/scripts/") && url.pathname !== "/scripts/glass.js")
      return route.fulfill({ contentType: "text/javascript", body: "" });
    return route.fulfill({ path: path.join(root, url.pathname.slice(1)) });
  });
  for (const width of [1366, 390]) {
    await desktop.setViewportSize({ width, height: 844 });
    await desktop.goto("http://localhost:5555/index.html");
    assert.equal(await desktop.evaluate(() => getComputedStyle(document.documentElement)
      .getPropertyValue("--phone-glass")), "");
  }
  await desktop.close();
  console.log("PASS glass only on touch phones, reduced motion and desktop isolation");
}
(async () => {
  const browser = process.argv.includes("--webkit")
    ? await webkit.launch()
    : await chromium.launch({ channel: "chrome" });
  try {
    await run(browser);
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
