
/* ==========================================
   RAINBOW CLASSES - SERVICE WORKER
   Version: v2
   ========================================== */

const CACHE_NAME = "rainbow-classes-v2";
const CACHE_PREFIX = "rainbow-classes-";

/* ==========================================
   CORE APP SHELL
   ========================================== */

const APP_SHELL = [
  "/",
  "/index.html",
  "/style.css",
  "/script.js",
  "/manifest.json",

  // Main module pages
  "/modules/dpp/index.html",
  "/modules/quiz/index.html",
  "/modules/community/index.html",

  // App logo and navigation icons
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

/* ==========================================
   VERIFICATION API
   ========================================== */

const VERIFICATION_HOST =
  "rainbow-classes-api.rainbowclasses9934.workers.dev";

function isVerificationRequest(url) {
  return (
    url.hostname === VERIFICATION_HOST ||
    (
      url.origin === self.location.origin &&
      url.pathname.startsWith("/api/")
    )
  );
}

/* ==========================================
   CACHE HELPERS
   ========================================== */

async function saveToCache(request, response) {
  if (
    !response ||
    !response.ok ||
    response.type !== "basic"
  ) {
    return;
  }

  const cache = await caches.open(CACHE_NAME);
  await cache.put(request, response.clone());
}

async function getCached(request) {
  const cache = await caches.open(CACHE_NAME);

  // Ignore query parameters for offline page fallback.
  return await cache.match(request, {
    ignoreSearch: true
  });
}

/* ==========================================
   NETWORK FIRST
   HTML, JAVASCRIPT, JSON AND CSS
   ========================================== */

async function networkFirst(request) {
  try {
    const response = await fetch(request, {
      cache: "no-store"
    });

    if (response.ok && response.type === "basic") {
      await saveToCache(request, response);
    }

    return response;

  } catch (error) {
    const cached = await getCached(request);

    if (cached) {
      return cached;
    }

    return new Response(
      "यह फाइल अभी ऑफलाइन उपलब्ध नहीं है। इंटरनेट कनेक्शन जांचें।",
      {
        status: 503,
        statusText: "Offline",
        headers: {
          "Content-Type": "text/plain; charset=utf-8"
        }
      }
    );
  }
}

/* ==========================================
   CACHE FIRST
   IMAGES AND OTHER STATIC ASSETS
   ========================================== */

async function cacheFirst(request) {
  const cached = await getCached(request);

  if (cached) {
    return cached;
  }

  try {
    const response = await fetch(request);

    if (response.ok && response.type === "basic") {
      await saveToCache(request, response);
    }

    return response;

  } catch (error) {
    return new Response(
      "यह फाइल अभी ऑफलाइन उपलब्ध नहीं है।",
      {
        status: 503,
        statusText: "Offline",
        headers: {
          "Content-Type": "text/plain; charset=utf-8"
        }
      }
    );
  }
}

/* ==========================================
   INSTALL EVENT
   ========================================== */

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);

    await Promise.all(
      APP_SHELL.map(async path => {
        try {
          const url = new URL(
            path,
            self.location.origin
          ).href;

          const response = await fetch(url, {
            cache: "reload"
          });

          if (
            response.ok &&
            response.type === "basic"
          ) {
            await cache.put(url, response);
          }

        } catch (error) {
          // Skip missing optional files safely.
        }
      })
    );

    await self.skipWaiting();

  })());
});

/* ==========================================
   ACTIVATE EVENT
   ========================================== */

self.addEventListener("activate", event => {
  event.waitUntil((async () => {

    const keys = await caches.keys();

    // Remove old Rainbow Classes caches.
    await Promise.all(
      keys.map(async key => {
        if (
          key.startsWith(CACHE_PREFIX) &&
          key !== CACHE_NAME
        ) {
          await caches.delete(key);
        }
      })
    );

    // Activate the new worker for existing clients.
    await self.clients.claim();

  })());
});

/* ==========================================
   FETCH EVENT
   ========================================== */

self.addEventListener("fetch", event => {

  const request = event.request;

  // Only handle GET requests.
  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);

  // Ignore requests from other websites and CDNs.
  if (url.origin !== self.location.origin) {
    return;
  }

  // Verification API must always use the network.
  if (isVerificationRequest(url)) {
    event.respondWith(
      fetch(request, {
        cache: "no-store"
      })
    );
    return;
  }

  // IMPORTANT:
  // All page navigation uses Network First.
  // This includes DPP, Quiz, Community and Home.
  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
    return;
  }

  const path = url.pathname.toLowerCase();

  // JavaScript, modules and JSON always prefer fresh network data.
  if (
    /\.(js|mjs|json)$/.test(path)
  ) {
    event.respondWith(networkFirst(request));
    return;
  }

  // CSS also prefers the latest version.
  if (path.endsWith(".css")) {
    event.respondWith(networkFirst(request));
    return;
  }

  // Images, icons and other static files use Cache First.
  event.respondWith(cacheFirst(request));

});

/* ==========================================
   END SERVICE WORKER
   ========================================== */
