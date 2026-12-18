
/* ==========================================
   RAINBOW CLASSES - SERVICE WORKER
   Version: v1
   ========================================== */

// Change v1 to v2 whenever the app structure changes.

const CACHE_NAME = "rainbow-classes-v1";

const CACHE_PREFIX = "rainbow-classes-";

const APP_SHELL = [

    // Main application
    "/",
    "/index.html",
    "/style.css",
    "/script.js",

    // PWA manifest
    "/manifest.json",

    // DPP module
    "/modules/dpp/index.html",
    "/modules/dpp/style.css",

    // Community module
    "/modules/community/index.html",

    // Quiz module
    "/modules/quiz/index.html",
    "/modules/quiz/style.css",

    // Application icons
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

    // Banners
    "/icons/banner1.jpg",
    "/icons/banner2.jpg",
    "/icons/banner3.jpg"
];


/* ==========================================
   UPDATE DETECTION
   ========================================== */

let shouldReloadClients = false;


/* ==========================================
   INSTALL
   ========================================== */

self.addEventListener("install", event => {

    event.waitUntil((async () => {

        // Detect an older Rainbow Classes version.
        const existingCaches = await caches.keys();

        shouldReloadClients = existingCaches.some(
            name =>
                name.startsWith(CACHE_PREFIX) &&
                name !== CACHE_NAME
        );

        const cache = await caches.open(CACHE_NAME);

        // Download the complete application shell.
        await cache.addAll(APP_SHELL);

        // Activate the new version immediately.
        await self.skipWaiting();

    })());

});


/* ==========================================
   ACTIVATE
   ========================================== */

self.addEventListener("activate", event => {

    event.waitUntil((async () => {

        // Remove outdated Rainbow Classes caches.
        const existingCaches = await caches.keys();

        await Promise.all(
            existingCaches.map(cacheName => {

                if (
                    cacheName.startsWith(CACHE_PREFIX) &&
                    cacheName !== CACHE_NAME
                ) {
                    return caches.delete(cacheName);
                }

                return Promise.resolve(false);

            })
        );

        // Take control of open application pages.
        await self.clients.claim();

        // Reload existing tabs only during an update.
        // First installation will not force a reload.
        if (shouldReloadClients) {

            const windows = await self.clients.matchAll({
                type: "window",
                includeUncontrolled: true
            });

            await Promise.all(
                windows.map(client => {

                    if (
                        new URL(client.url).origin ===
                        self.location.origin
                    ) {
                        return client.navigate(client.url);
                    }

                    return Promise.resolve();
                })
            );

        }

    })());

});


/* ==========================================
   REQUEST HELPERS
   ========================================== */

function isSameOrigin(url) {

    return url.origin === self.location.origin;

}


function isVerificationRequest(url) {

    // Cloudflare student verification API.
    if (
        url.hostname ===
        "rainbow-classes-api.rainbowclasses9934.workers.dev"
    ) {
        return true;
    }

    // Keep same-origin API routes network-only too.
    if (
        url.origin === self.location.origin &&
        url.pathname.startsWith("/api/")
    ) {
        return true;
    }

    return false;

}


function isNetworkFirstRequest(url) {

    const pathname = url.pathname;

    // Every JSON file except manifest.json.
    if (
        pathname.toLowerCase().endsWith(".json") &&
        pathname !== "/manifest.json"
    ) {
        return true;
    }

    // Dynamic JavaScript content.
    // New JS files added under these directories
    // will automatically follow Network First.
    if (
        /\.(js|mjs)$/i.test(pathname) &&
        (
            pathname.startsWith("/dpp/") ||
            pathname.startsWith("/quiz/") ||
            pathname.startsWith("/content/") ||
            pathname.startsWith("/modules/dpp/") ||
            pathname.startsWith("/modules/quiz/") ||
            pathname.startsWith("/modules/content/")
        )
    ) {
        return true;
    }

    return false;

}


/* ==========================================
   NETWORK FIRST
   ========================================== */

async function networkFirst(request) {

    const cache = await caches.open(CACHE_NAME);

    try {

        const response = await fetch(request);

        // Only save successful same-origin responses.
        if (
            response &&
            response.ok &&
            response.type === "basic"
        ) {

            await cache.put(
                request,
                response.clone()
            );

        }

        return response;

    } catch (error) {

        // Offline fallback.
        const cachedResponse = await cache.match(request);

        if (cachedResponse) {
            return cachedResponse;
        }

        return new Response(
            "यह फाइल ऑफलाइन उपलब्ध नहीं है। कृपया इंटरनेट कनेक्शन जांचें।",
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
   ========================================== */

async function cacheFirst(request) {

    const cache = await caches.open(CACHE_NAME);

    const cachedResponse = await cache.match(request);

    if (cachedResponse) {
        return cachedResponse;
    }

    try {

        const response = await fetch(request);

        if (
            response &&
            response.ok &&
            response.type === "basic"
        ) {

            await cache.put(
                request,
                response.clone()
            );

        }

        return response;

    } catch (error) {

        return new Response(
            "यह पेज अभी ऑफलाइन उपलब्ध नहीं है।",
            {
                status: 503,
                headers: {
                    "Content-Type": "text/plain; charset=utf-8"
                }
            }
        );

    }

}


/* ==========================================
   FETCH HANDLER
   ========================================== */

self.addEventListener("fetch", event => {

    const request = event.request;

    const url = new URL(request.url);

    // Only handle GET requests.
    // POST uploads and other methods bypass caching.
    if (request.method !== "GET") {
        return;
    }

    // Never intercept cross-origin requests.
    // Firebase, Google APIs, CDN resources,
    // uploads and external services remain untouched.
    if (!isSameOrigin(url)) {

        // Verification API is the exception:
        // explicitly network-only.
        if (isVerificationRequest(url)) {

            event.respondWith(fetch(request));

        }

        return;
    }


    // Verification must NEVER use cached data.
    if (isVerificationRequest(url)) {

        event.respondWith(fetch(request));

        return;
    }


    // JSON and dynamic question/content JavaScript.
    if (isNetworkFirstRequest(url)) {

        event.respondWith(
            networkFirst(request)
        );

        return;
    }


    // Pre-cached application shell.
    event.respondWith(
        cacheFirst(request)
    );

});


/* ==========================================
   FUTURE ONESIGNAL INTEGRATION
   ========================================== */

// OneSignal push notification integration
// can be added here in a future version.
// Do not intercept notification or subscription
// API requests with caching.
