/* ==========================================
   RAINBOW CLASSES - SERVICE WORKER
   Version: v1
   ========================================== */

const CACHE_NAME = "rainbow-classes-v1";
const CACHE_PREFIX = "rainbow-classes-";

/*
 * Core app shell. Missing optional paths are skipped safely so that
 * one absent image/module file cannot cancel the entire SW installation.
 */
const APP_SHELL = [
  "/",
  "/index.html",
  "/style.css",
  "/script.js",
  "/manifest.json",

  // Main module pages and styles
  "/modules/dpp/index.html",
  "/modules/dpp/style.css",
  "/modules/community/index.html",
  "/modules/quiz/index.html",
  "/modules/quiz/style.css",

  // App logo, navigation icons and banners
  "/icons/rainbowclasses.png",
  "/icons/home.png",
  "/icons/profile.png",
  "/icons/community.png",
  "/icons/dpp.png",
  "/icons/quiz.png",
  "/icons/physics.png",
  "/icons/chemistry.png",
  "/icons/biology.png",
  "/icons/mathematics.png",
  "/icons/hindi.png",
  "/icons/english.png",
  "/icons/notification.png",
  "/icons/progress.png",
  "/icons/downloads.png",
  "/icons/subject.png",
  "/icons/test.png",
  "/icons/test-result.png",
  "/icons/yt-classes.png",
  "/icons/more.png",
  "/icons/dpp-homework.png",
  "/icons/banner1.jpg",
  "/icons/banner2.jpg",
  "/icons/banner3.jpg"
];

/* The current Worker API used by the student-ID verification code. */
const VERIFICATION_HOST = "rainbow-classes-api.rainbowclasses9934.workers.dev";

function isVerificationRequest(url) {
  return url.hostname === VERIFICATION_HOST ||
    (url.origin === self.location.origin && url.pathname.startsWith("/api/"));
}

function isNetworkFirstRequest(url) {
  const path = url.pathname.toLowerCase();

  // All JSON data except the PWA manifest.
  if (path.endsWith(".json") && path !== "/manifest.json") return true;

  // Question/content scripts added later are covered automatically.
  if (/\.(js|mjs)$/.test(path) && (
    path.startsWith("/dpp/") ||
    path.startsWith("/quiz/") ||
    path.startsWith("/content/") ||
    path.startsWith("/modules/dpp/") ||
    path.startsWith("/modules/quiz/") ||
    path.startsWith("/modules/content/")
  )) return true;

  return false;
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);

    // Cache each path independently. A missing optional file should not
    // prevent the service worker from installing.
    await Promise.all(APP_SHELL.map(async path => {
      try {
        const assetUrl = new URL(path, self.location.origin).href;
        const response = await fetch(assetUrl, { cache: "reload" });
        if (response.ok && response.type === "basic") {
          await cache.put(assetUrl, response);
        }
      } catch (_) {
        // Optional/offline-unavailable asset: skip it.
      }
    }));

    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();

    await Promise.all(keys.map(key => {
      if (key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME) {
        return caches.delete(key);
      }
      return Promise.resolve(false);
    }));

    await self.clients.claim();

    // Reload existing same-origin tabs once when a previous RC cache existed.
    const hadPreviousVersion = keys.some(
      key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME
    );

    if (hadPreviousVersion) {
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true
      });

      await Promise.all(windows.map(client => {
        try {
          const clientUrl = new URL(client.url);
          if (clientUrl.origin === self.location.origin) {
            return client.navigate(client.url);
          }
        } catch (_) {}
        return Promise.resolve();
      }));
    }
  })());
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);

  try {
    const response = await fetch(request, { cache: "no-store" });

    if (response && response.ok && response.type === "basic") {
      await cache.put(request, response.clone());
    }
    return response;
  } catch (_) {
    const cached = await cache.match(request);
    if (cached) return cached;

    return new Response(
      "यह फाइल ऑफलाइन उपलब्ध नहीं है। कृपया इंटरनेट कनेक्शन जांचें।",
      {
        status: 503,
        statusText: "Offline",
        headers: { "Content-Type": "text/plain; charset=utf-8" }
      }
    );
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response && response.ok && response.type === "basic") {
      await cache.put(request, response.clone());
    }
    return response;
  } catch (_) {
    return new Response("यह पेज अभी ऑफलाइन उपलब्ध नहीं है।", {
      status: 503,
      statusText: "Offline",
      headers: { "Content-Type": "text/plain; charset=utf-8" }
    });
  }
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Verification API is strictly network-only; never read/write its cache.
  if (isVerificationRequest(url)) {
    event.respondWith(fetch(request, { cache: "no-store" }));
    return;
  }

  // Firebase, external CDNs and other cross-origin services are untouched.
  if (url.origin !== self.location.origin) return;

  if (isNetworkFirstRequest(url)) {
    event.respondWith(networkFirst(request));
    return;
  }

  event.respondWith(cacheFirst(request));
});

/*
 * OneSignal push/subscription integration can be added here later.
 * Push and subscription endpoints should remain network-only.
 */
