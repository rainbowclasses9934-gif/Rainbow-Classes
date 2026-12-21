importScripts("https://www.gstatic.com/firebasejs/12.17.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/12.17.1/firebase-messaging-compat.js");

const FIREBASE_WEB_CONFIG = {
  apiKey: "AIzaSyA0lTykwwEoaP7-Sp2pIJ5JJYkJxolsEoM",
  authDomain: "rainbowclassescommunity.firebaseapp.com",
  databaseURL: "https://rainbowclassescommunity-default-rtdb.firebaseio.com",
  projectId: "rainbowclassescommunity",
  storageBucket: "rainbowclassescommunity.firebasestorage.app",
  messagingSenderId: "908561934606",
  appId: "1:908561934606:web:9835e2475f6d59bf020f5f"
};

if (!firebase.apps.length) {
  firebase.initializeApp(FIREBASE_WEB_CONFIG);
}

const messaging = firebase.messaging();

function resolveSafeTargetUrl(rawUrl) {
  try {
    const resolved = new URL(rawUrl || "/", self.location.origin);
    if (resolved.protocol === "http:" || resolved.protocol === "https:") {
      return resolved.href;
    }
  } catch (_) {
    // Fallback below
  }
  return new URL("/", self.location.origin).href;
}

messaging.onBackgroundMessage((payload) => {
  const notificationData = payload && payload.notification ? payload.notification : {};
  const data = payload && payload.data ? payload.data : {};

  const title = notificationData.title || data.title || "Rainbow Classes";
  const body = notificationData.body || data.body || "";
  const icon = notificationData.icon || data.icon || "/icons/rainbowclasses-192.png";
  const image = notificationData.image || data.image || "";
  const targetUrl = resolveSafeTargetUrl(
    data.url || (payload && payload.fcmOptions && payload.fcmOptions.link) || "/"
  );

  const options = {
    body,
    icon,
    data: {
      ...data,
      url: targetUrl
    }
  };

  if (image) {
    options.image = image;
  }

  return self.registration.showNotification(title, options);
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const rawUrl = (event.notification && event.notification.data && event.notification.data.url) || "/";
  const targetUrl = resolveSafeTargetUrl(rawUrl);

  event.waitUntil((async () => {
    const windowClients = await self.clients.matchAll({
      type: "window",
      includeUncontrolled: true
    });

    for (const client of windowClients) {
      if (client.url === targetUrl && "focus" in client) {
        return client.focus();
      }
    }

    for (const client of windowClients) {
      try {
        if (new URL(client.url).origin === self.location.origin && "focus" in client) {
          if ("navigate" in client && client.url !== targetUrl) {
            await client.navigate(targetUrl);
          }
          return client.focus();
        }
      } catch (_) {
        // Ignore malformed client URLs
      }
    }

    if (self.clients.openWindow) {
      return self.clients.openWindow(targetUrl);
    }
  })());
});
