// Push is optional. Do not fetch the SDK on browsers without a push API.
(() => {
  const webPush = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const safariPush = typeof window.safari?.pushNotification?.permission === "function";
  if (!webPush && !safariPush) return;

  window.OneSignalDeferred = window.OneSignalDeferred || [];
  window.OneSignalDeferred.push(async sdk => {
    try {
      await sdk.init({
        appId: "2d956226-2dc7-44d7-bcaa-55bb7ec14fb9",
        allowLocalhostAsSecureOrigin: true,
        serviceWorkerPath: new URL("push/OneSignalSDKWorker.js", location.href).pathname.slice(1),
        serviceWorkerParam: { scope: new URL("push/", location.href).pathname },
        notifyButton: { enable: false }
      });
      if (document.getElementById("screenChats")) {
        auth.onAuthStateChanged(user => {
          if (user) sdk.login(user.uid).catch(console.warn);
        });
      }
    } catch (error) {
      console.warn("Уведомления недоступны", error);
    }
  });
  const script = document.createElement("script");
  script.src = "https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js";
  document.head.append(script);
})();
