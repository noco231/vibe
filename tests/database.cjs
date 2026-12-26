// Run against an isolated Realtime Database emulator on 127.0.0.1:9195.
// npm install --no-save firebase@10.12.0 && node --test tests/database.cjs
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const firebase = require("firebase/compat/app");
require("firebase/compat/database");

const ns = "demo-vibe-rules";
async function seed(path, data) {
  const response = await fetch(
    "http://127.0.0.1:9195/" + path + ".json?ns=" + ns,
    {
      method: "PUT",
      headers: { Authorization: "Bearer owner" },
      body: JSON.stringify(data),
    },
  );
  assert.equal(response.status, 200, await response.text());
}

test("Vibe access rules and atomic fan-out", { timeout: 20000 }, async (t) => {
  const a = "A".repeat(28),
    b = "B".repeat(28),
    c = "C".repeat(28);
  const chat = a + "_" + b;
  const group = "-" + "G".repeat(19);
  const channel = "-" + "H".repeat(19);
  await seed(
    ".settings/rules",
    JSON.parse(fs.readFileSync("database.rules.json")),
  );
  await seed("", { users: { [a]: { nick: "A" }, [b]: { nick: "B" } } });
  function client(uid) {
    const app = firebase.initializeApp(
      { projectId: ns, databaseURL: "https://" + ns + ".firebaseio.com" },
      uid,
    );
    const db = app.database();
    db.useEmulator("127.0.0.1", 9195, {
      mockUserToken: { sub: uid, email: uid + "@example.test" },
    });
    t.after(() => app.delete());
    return db.ref();
  }
  const alice = client(a),
    bob = client(b),
    outsider = client(c);
  const message = { text: "Hello", timestamp: 100, uid: a };
  const path = "chats/" + chat + "/messages/m1";
  await alice.update({
    [path]: message,
    ["users/" + b + "/chats/" + chat]: {
      lastId: "m1",
      lastTime: 100,
      lastMessage: "Hello",
      unread: 1,
    },
  });
  assert.equal((await bob.child(path).once("value")).val().text, "Hello");
  const denied = (promise) => assert.rejects(promise, /permission.denied/i);
  await denied(outsider.child(path).once("value"));
  await denied(outsider.child("users/" + b + "/chats").once("value"));
  await denied(outsider.child("users/" + b + "/nick").set("Someone else"));
  await denied(bob.child(path).remove());
  await denied(bob.child(path + "/text").set("changed"));
  await denied(bob.child(path + "/readBy/" + a).set(true));
  await bob.child(path + "/readBy/" + b).set(true);
  await bob.child(path + "/reactions/" + b).set(true);
  await bob.child(path + "/reactions/" + b).remove();
  await alice.child(path).remove();

  for (const id of [group, channel]) {
    const type = id === channel ? "channel" : "group";
    await alice.update({
      ["chats/" + id + "/info"]: {
        type,
        name: "Test",
        createdBy: a,
        admins: { [a]: true },
        members: { [a]: true, [b]: true },
      },
      ["users/" + b + "/chats/" + id]: { chatType: type, unread: 0 },
    });
    const target = "chats/" + id + "/messages/msg";
    await alice.child(target).set(message);
    await denied(outsider.child(target).once("value"));
    await denied(bob.child("chats/" + id + "/info/admins/" + b).set(true));
    await denied(bob.child("chats/" + id).remove());
    const send = bob.child(target + "2").set({ ...message, uid: b });
    if (id === channel) await denied(send);
    else await send;
    await denied(outsider.child("chats/" + id + "/info/members/" + c).set(true));
    await denied(outsider.child(target).once("value"));
    await alice.child("chats/" + id + "/info/members/" + c).set(true);
    assert.equal((await outsider.child(target).once("value")).val().uid, a);
    await alice.update({
      ["chats/" + id]: null,
      ["users/" + b + "/chats/" + id]: null,
    });
  }
});
