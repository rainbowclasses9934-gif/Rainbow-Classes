/* ==========================================
   RAINBOW CLASSES - SELECTIVE SERVICE WORKER
   Strict Allowlist Caching + Safe Updates
   ========================================== */

const LISTED_CACHE_PREFIX = "rainbow-listed-files-";
const STAGING_CACHE_PREFIX = "rainbow-listed-files-staging-";
const DEFAULT_INITIAL_CACHE = "rainbow-listed-files-initial";
const META_CACHE_NAME = "rainbow-listed-meta";
const META_RECORD_URL = "/__rainbow_listed_meta__";

/* ==========================================
   EXACT FILE ALLOWLIST (ONLY THESE CACHE)
   Unlisted files always stay Network Only.
   ========================================== */

const CACHE_FILES = [
  // Home Shell
  "/index.html",
  "/style.css",
  "/script.js",

  // DPP Module (UI shell only — questions.js stays Network Only)
  "/modules/dpp/index.html",
  "/modules/dpp/style.css",
  "/modules/dpp/script.js",

  // Quiz Module (UI shell only — questions/*.js stays Network Only)
  "/modules/quiz/index.html",
  "/modules/quiz/style.css",
  "/modules/quiz/script.js",

  // Community Module (self-contained single HTML)
  "/modules/community/index.html"
];

const CACHE_FILE_SET = new Set(CACHE_FILES);

/* ==========================================
   ALWAYS NETWORK ONLY ENDPOINTS
   ========================================== */

const VERIFICATION_HOST =
  "rainbow-classes-api.rainbowclasses9934.workers.dev";
const VERSION_FILE_PATH = "/app-version.json";

function isAlwaysNetworkOnly(url) {
  if (url.hostname === VERIFICATION_HOST) {
    return true;
  }
  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith("/api/")) return true;
    if (url.pathname === VERSION_FILE_PATH) return true;
  }
  return false;
}

function normalizeAllowlistPath(pathname) {
  const raw = String(pathname || "");
  // Canonicalize "/" and directory URLs ending with "/" (e.g. Cloudflare Pages
  // Pretty-URL redirects like "/modules/dpp/" -> "/modules/dpp/index.html")
  // strictly for comparison and cache key lookup.
  if (raw === "/") return "/index.html";
  if (raw.endsWith("/")) return `${raw}index.html`;
  return raw;
}

function isAllowedFile(pathname) {
  return CACHE_FILE_SET.has(normalizeAllowlistPath(pathname));
}

function expectedMimeMatches(allowlistPath, contentTypeHeader) {
  const ct = String(contentTypeHeader || "").toLowerCase();
  if (allowlistPath.endsWith(".html")) {
    return ct.includes("text/html") || ct.includes("application/xhtml+xml");
  }
  if (allowlistPath.endsWith(".css")) {
    return ct.includes("text/css");
  }
  if (allowlistPath.endsWith(".js")) {
    return (
      ct.includes("javascript") ||
      ct.includes("ecmascript")
    );
  }
  return ct.length > 0;
}

function sanitizeVersionSegment(version) {
  const cleaned = String(version || "update").replace(/[^a-zA-Z0-9._-]/g, "");
  return cleaned.slice(0, 32) || "update";
}

function concatUint8Arrays(chunks, totalLength) {
  const out = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

/* ==========================================
   SERIALIZED METADATA STORE (ACTIVE POINTER)
   Isolated in dedicated cache, never touches
   localStorage, IndexedDB, or verification.
   ========================================== */

let metaQueue = Promise.resolve();
let updateInFlight = false;
let activeStagingCacheName = null;

function withMetaLock(task) {
  const run = metaQueue.then(task, task);
  metaQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

async function readMetaRaw() {
  const metaCache = await caches.open(META_CACHE_NAME);
  const res = await metaCache.match(META_RECORD_URL);
  if (!res) {
    return {
      activeCacheName: DEFAULT_INITIAL_CACHE,
      activeVersion: "",
      updatedAt: 0,
      clientPins: {}
    };
  }
  try {
    const parsed = await res.json();
    if (!parsed || typeof parsed !== "object") {
      throw new Error("Invalid meta");
    }
    return {
      activeCacheName:
        typeof parsed.activeCacheName === "string" &&
        parsed.activeCacheName.startsWith(LISTED_CACHE_PREFIX)
          ? parsed.activeCacheName
          : DEFAULT_INITIAL_CACHE,
      activeVersion: typeof parsed.activeVersion === "string" ? parsed.activeVersion : "",
      updatedAt: Number(parsed.updatedAt) || 0,
      clientPins:
        parsed.clientPins && typeof parsed.clientPins === "object"
          ? parsed.clientPins
          : {}
    };
  } catch (_) {
    return {
      activeCacheName: DEFAULT_INITIAL_CACHE,
      activeVersion: "",
      updatedAt: 0,
      clientPins: {}
    };
  }
}

async function writeMetaRaw(meta) {
  const metaCache = await caches.open(META_CACHE_NAME);
  const payload = JSON.stringify(meta);
  await metaCache.put(
    META_RECORD_URL,
    new Response(payload, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
      }
    })
  );
}

async function resolveClientCacheName(clientId, shouldPin) {
  return withMetaLock(async () => {
    const meta = await readMetaRaw();
    const existingKeys = await caches.keys();
    const keySet = new Set(existingKeys);

    if (clientId && shouldPin) {
      const pinned = meta.clientPins[clientId];
      if (pinned && pinned.startsWith(LISTED_CACHE_PREFIX) && keySet.has(pinned)) {
        return pinned;
      }
      meta.clientPins[clientId] = meta.activeCacheName;
      await writeMetaRaw(meta);
    }

    return meta.activeCacheName;
  });
}

async function registerClientPin(clientId) {
  if (!clientId) return;
  await withMetaLock(async () => {
    const meta = await readMetaRaw();
    const existingKeys = await caches.keys();
    const pinned = meta.clientPins[clientId];
    if (pinned && existingKeys.includes(pinned)) {
      return;
    }
    meta.clientPins[clientId] = meta.activeCacheName;
    await writeMetaRaw(meta);
  });
}

/* ==========================================
   MULTI-TAB SAFE DEFERRED CLEANUP
   Only deletes unpinned superseded caches
   matching LISTED_CACHE_PREFIX. Never touches
   rainbow-classes-*, meta, or other storage.
   ========================================== */

async function cleanupUnusedCaches() {
  if (updateInFlight) return;

  const liveClients = await self.clients.matchAll({
    type: "window",
    includeUncontrolled: true
  });
  const liveClientIds = new Set(liveClients.map((client) => client.id));

  await withMetaLock(async () => {
    if (updateInFlight) return;

    const meta = await readMetaRaw();
    const prunedPins = {};
    const pinnedCacheNames = new Set();

    for (const [id, cacheName] of Object.entries(meta.clientPins)) {
      if (
        liveClientIds.has(id) &&
        typeof cacheName === "string" &&
        cacheName.startsWith(LISTED_CACHE_PREFIX)
      ) {
        prunedPins[id] = cacheName;
        pinnedCacheNames.add(cacheName);
      }
    }

    meta.clientPins = prunedPins;
    await writeMetaRaw(meta);

    const allKeys = await caches.keys();
    await Promise.all(
      allKeys.map(async (key) => {
        if (!key.startsWith(LISTED_CACHE_PREFIX)) return;
        if (key === meta.activeCacheName) return;
        if (activeStagingCacheName && key === activeStagingCacheName) return;
        if (pinnedCacheNames.has(key)) return;
        try {
          await caches.delete(key);
        } catch (_) {
          // Best-effort cleanup; safe to retry on next launch
        }
      })
    );
  });
}

/* ==========================================
   OFFLINE FALLBACK UI (LISTED HTML ONLY)
   ========================================== */

function buildOfflineHtmlResponse() {
  const html = `<!doctype html>
<html lang="hi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#ffffff">
  <title>Rainbow Classes — ऑफलाइन</title>
  <style>
    *{box-sizing:border-box}
    body{
      margin:0;
      min-height:100vh;
      min-height:100dvh;
      display:grid;
      place-items:center;
      padding:24px;
      background:#ffffff;
      color:#111827;
      font-family:Arial,Helvetica,sans-serif;
    }
    .card{
      width:min(100%,410px);
      padding:34px 26px 28px;
      border:1px solid #e7eaf0;
      border-radius:25px;
      background:#fff;
      box-shadow:0 18px 55px rgba(23,37,84,.08),0 3px 12px rgba(23,37,84,.05);
      text-align:center;
    }
    .icon{
      width:74px;
      height:74px;
      margin:0 auto 18px;
      display:grid;
      place-items:center;
      border:1px solid #e4ecfb;
      border-radius:22px;
      background:linear-gradient(145deg,#f7faff,#edf4ff);
      color:#1d5fd0;
    }
    .icon svg{width:36px;height:36px}
    .eyebrow{
      margin:0 0 10px;
      color:#64748b;
      font-size:10px;
      font-weight:800;
      letter-spacing:1.6px;
    }
    h1{
      margin:0;
      font-size:22px;
      font-weight:800;
      line-height:1.3;
      color:#17243b;
    }
    p{
      margin:13px 0 22px;
      color:#5b6678;
      font-size:14px;
      line-height:1.7;
    }
    button{
      width:100%;
      min-height:48px;
      border:0;
      border-radius:13px;
      background:#1d5fd0;
      color:#fff;
      font-size:14.5px;
      font-weight:700;
      cursor:pointer;
      box-shadow:0 6px 15px rgba(29,95,208,.22);
    }
    button:active{transform:scale(.98)}
  </style>
</head>
<body>
  <main class="card" role="main">
    <div class="icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
        <path d="M1 1l22 22"/>
        <path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55"/>
        <path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39"/>
        <path d="M10.71 5.05A16 16 0 0 1 22.58 9"/>
        <path d="M1.42 9a15.91 15.91 0 0 1 4.7-2.88"/>
        <path d="M8.53 16.11a6 6 0 0 1 6.95 0"/>
        <line x1="12" y1="20" x2="12.01" y2="20"/>
      </svg>
    </div>
    <p class="eyebrow">RAINBOW CLASSES</p>
    <h1>इंटरनेट कनेक्शन उपलब्ध नहीं है</h1>
    <p>यह पेज अभी आपके डिवाइस में उपलब्ध नहीं है। इसे खोलने के लिए कृपया इंटरनेट चालू करें और दोबारा कोशिश करें।</p>
    <button type="button" onclick="window.location.reload()">फिर से कोशिश करें</button>
  </main>
</body>
</html>`;

  return new Response(html, {
    status: 503,
    statusText: "Offline",
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

/* ==========================================
   RESPONSE VALIDATION & CACHE HELPERS
   ========================================== */

function inspectListedResponse(response, allowlistPath) {
  const expectedUrl = new URL(allowlistPath, self.location.origin).href;
  const expectedCanonicalPath = normalizeAllowlistPath(allowlistPath);
  const status = response ? response.status : null;
  const contentType = response ? response.headers.get("Content-Type") : null;
  const finalUrl = response ? response.url : null;
  let actualCanonicalPath = null;
  let responseOrigin = null;

  if (finalUrl) {
    try {
      const parsed = new URL(finalUrl);
      responseOrigin = parsed.origin;
      actualCanonicalPath = normalizeAllowlistPath(parsed.pathname);
    } catch (_) {
      actualCanonicalPath = null;
    }
  }

  const baseDetails = {
    filePath: allowlistPath,
    expectedUrl,
    finalUrl,
    status,
    contentType,
    expectedCanonicalPath,
    actualCanonicalPath
  };

  if (!response) {
    return { valid: false, reason: "missing_response", details: baseDetails };
  }
  if (!response.ok || response.status !== 200) {
    return { valid: false, reason: "http_status_not_200", details: baseDetails };
  }
  if (response.type !== "basic") {
    return {
      valid: false,
      reason: `unexpected_response_type:${response.type}`,
      details: baseDetails
    };
  }
  if (!responseOrigin || responseOrigin !== self.location.origin) {
    return { valid: false, reason: "origin_mismatch", details: baseDetails };
  }
  if (actualCanonicalPath !== expectedCanonicalPath) {
    return { valid: false, reason: "canonical_path_mismatch", details: baseDetails };
  }
  if (!expectedMimeMatches(allowlistPath, contentType)) {
    return { valid: false, reason: "mime_type_mismatch", details: baseDetails };
  }
  return { valid: true, reason: "ok", details: baseDetails };
}

function validateListedResponse(response, allowlistPath) {
  const result = inspectListedResponse(response, allowlistPath);
  if (!result.valid) {
    console.error("[Rainbow SW] Response validation failed:", {
      ...result.details,
      reason: result.reason
    });
  }
  return result.valid;
}

async function readAndValidateBody(response, allowlistPath, onChunk) {
  const encoding = (response.headers.get("Content-Encoding") || "").trim();
  const rawLength = response.headers.get("Content-Length");
  const parsedLength = rawLength ? Number(rawLength) : NaN;
  const hasReliableUncompressedLength =
    !encoding && Number.isFinite(parsedLength) && parsedLength > 0;

  if (!response.body || typeof response.body.getReader !== "function") {
    const buf = await response.arrayBuffer();
    if (!buf || buf.byteLength === 0) {
      throw new Error("EMPTY_RESPONSE");
    }
    if (hasReliableUncompressedLength && buf.byteLength !== parsedLength) {
      console.warn("[Rainbow SW] Content-Length mismatch (accepted non-empty body):", {
        filePath: allowlistPath,
        declaredLength: parsedLength,
        actualBytes: buf.byteLength
      });
    }
    if (onChunk) onChunk(buf.byteLength);
    return buildCleanCachedResponse(buf, response.headers, allowlistPath);
  }

  const reader = response.body.getReader();
  const chunks = [];
  let totalRead = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value && value.byteLength > 0) {
      chunks.push(value);
      totalRead += value.byteLength;
      if (onChunk) onChunk(value.byteLength);
    }
  }

  if (totalRead === 0) {
    throw new Error("EMPTY_RESPONSE");
  }
  if (hasReliableUncompressedLength && totalRead !== parsedLength) {
    console.warn("[Rainbow SW] Content-Length mismatch (accepted non-empty body):", {
      filePath: allowlistPath,
      declaredLength: parsedLength,
      actualBytes: totalRead
    });
  }

  const merged = concatUint8Arrays(chunks, totalRead);
  return buildCleanCachedResponse(merged.buffer, response.headers, allowlistPath);
}

function buildCleanCachedResponse(arrayBuffer, originalHeaders, allowlistPath) {
  const headers = new Headers();
  const contentType = originalHeaders.get("Content-Type");
  if (contentType) {
    headers.set("Content-Type", contentType);
  } else if (allowlistPath.endsWith(".html")) {
    headers.set("Content-Type", "text/html; charset=utf-8");
  } else if (allowlistPath.endsWith(".css")) {
    headers.set("Content-Type", "text/css; charset=utf-8");
  } else if (allowlistPath.endsWith(".js")) {
    headers.set("Content-Type", "application/javascript; charset=utf-8");
  }
  // Always set exact decoded byte length and omit Content-Encoding
  headers.set("Content-Length", String(arrayBuffer.byteLength));
  return new Response(arrayBuffer, {
    status: 200,
    headers
  });
}

/* ==========================================
   CACHE FIRST WITH NORMAL CACHE-MISS FALLBACK
   (Applies ONLY to CACHE_FILES allowlist)
   ========================================== */

async function handleListedFileRequest(event, allowlistPath) {
  const request = event.request;
  const isHtmlRequest =
    request.mode === "navigate" || allowlistPath.endsWith(".html");
  const cacheKeyUrl = new URL(allowlistPath, self.location.origin).href;

  // Pin navigation/window requests to the tab's active cache version
  const targetCacheName = await resolveClientCacheName(
    event.clientId,
    Boolean(event.clientId)
  );

  // 1. Check active/pinned cache first
  try {
    const cache = await caches.open(targetCacheName);
    const cached = await cache.match(cacheKeyUrl, { ignoreSearch: true });
    if (cached) {
      return cached;
    }
  } catch (_) {
    // Proceed cleanly to normal network fallback
  }

  // 2. Normal cache miss — fetch from network (never treated as an error)
  try {
    const networkResponse = await fetch(request);

    if (!validateListedResponse(networkResponse, allowlistPath)) {
      return networkResponse;
    }

    // Clone and save valid response into the tab's active/pinned cache
    const responseForCache = networkResponse.clone();
    event.waitUntil(
      (async () => {
        try {
          const cleanResponse = await readAndValidateBody(
            responseForCache,
            allowlistPath
          );
          const cache = await caches.open(targetCacheName);
          await cache.put(cacheKeyUrl, cleanResponse);
        } catch (_) {
          // Do not fail user display if background cache save is interrupted
        }
      })()
    );

    return networkResponse;
  } catch (_) {
    // 3. Offline AND missing from cache
    if (isHtmlRequest) {
      return buildOfflineHtmlResponse();
    }
    return new Response("Offline", {
      status: 503,
      statusText: "Offline",
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store"
      }
    });
  }
}

/* ==========================================
   CRASH-SAFE UPDATE PIPELINE
   Staging -> Validation -> Pointer Swap -> Cleanup
   ========================================== */

async function postToClient(client, message) {
  if (!client || typeof client.postMessage !== "function") return;
  try {
    client.postMessage(message);
  } catch (_) {
    // Client may have closed mid-update
  }
}

async function runSelectiveUpdate(targetVersion, requestId, sourceClient) {
  if (updateInFlight) {
    await postToClient(sourceClient, {
      type: "UPDATE_BUSY",
      requestId
    });
    return;
  }

  updateInFlight = true;
  const safeVersion = sanitizeVersionSegment(targetVersion);
  const updateId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const stagingCacheName = `${STAGING_CACHE_PREFIX}${safeVersion}-${updateId}`;
  activeStagingCacheName = stagingCacheName;

  const totalFiles = CACHE_FILES.length;
  const progressState = CACHE_FILES.map(() => ({
    loaded: 0,
    expected: null,
    reliable: false,
    headersReady: false
  }));

  let lastProgressSentAt = 0;

  function emitProgress(force) {
    const now = Date.now();
    if (!force && now - lastProgressSentAt < 80) return;
    lastProgressSentAt = now;

    const allHeadersReady = progressState.every((item) => item.headersReady);
    const allReliable =
      allHeadersReady && progressState.every((item) => item.reliable);

    if (allReliable) {
      const totalBytes = progressState.reduce((sum, item) => sum + item.expected, 0);
      const loadedBytes = progressState.reduce((sum, item) => sum + item.loaded, 0);
      const rawPercent =
        totalBytes > 0 ? Math.floor((loadedBytes / totalBytes) * 100) : 0;
      const clampedPercent = Math.min(99, Math.max(0, rawPercent));

      postToClient(sourceClient, {
        type: "UPDATE_PROGRESS",
        requestId,
        mode: "determinate",
        loadedBytes,
        totalBytes,
        percent: clampedPercent
      });
    } else {
      postToClient(sourceClient, {
        type: "UPDATE_PROGRESS",
        requestId,
        mode: "indeterminate",
        loadedBytes: progressState.reduce((sum, item) => sum + item.loaded, 0),
        totalBytes: null,
        percent: null
      });
    }
  }

  let stagingCacheOpened = false;

  try {
    await postToClient(sourceClient, {
      type: "UPDATE_STARTED",
      requestId,
      version: targetVersion
    });

    const stagingCache = await caches.open(stagingCacheName);
    stagingCacheOpened = true;

    // Fetch all allowlisted files concurrently with HTTP cache bypass
    const responses = await Promise.all(
      CACHE_FILES.map(async (allowlistPath, index) => {
        const absoluteUrl = new URL(allowlistPath, self.location.origin).href;
        let response = null;
        try {
          response = await fetch(absoluteUrl, {
            method: "GET",
            cache: "reload",
            credentials: "same-origin"
          });
        } catch (fetchErr) {
          const err = new Error("NETWORK_FETCH_FAILED");
          err.diagnostic = {
            filePath: allowlistPath,
            expectedUrl: absoluteUrl,
            finalUrl: null,
            status: null,
            contentType: null,
            expectedCanonicalPath: normalizeAllowlistPath(allowlistPath),
            actualCanonicalPath: null,
            reason: fetchErr && fetchErr.message ? fetchErr.message : "network_error"
          };
          throw err;
        }

        const check = inspectListedResponse(response, allowlistPath);
        if (!check.valid) {
          const err = new Error("VALIDATION_FAILED");
          err.diagnostic = { ...check.details, reason: check.reason };
          throw err;
        }

        const encoding = (response.headers.get("Content-Encoding") || "").trim();
        const rawLength = response.headers.get("Content-Length");
        const parsedLength = rawLength ? Number(rawLength) : NaN;
        const reliable =
          !encoding && Number.isFinite(parsedLength) && parsedLength > 0;

        progressState[index].headersReady = true;
        progressState[index].reliable = reliable;
        progressState[index].expected = reliable ? parsedLength : null;
        emitProgress(false);

        return { allowlistPath, absoluteUrl, response, index };
      })
    );

    emitProgress(true);

    // Stream, validate, and store every single file into the staging cache
    await Promise.all(
      responses.map(async ({ allowlistPath, absoluteUrl, response, index }) => {
        try {
          const cleanResponse = await readAndValidateBody(
            response,
            allowlistPath,
            (chunkBytes) => {
              progressState[index].loaded += chunkBytes;
              emitProgress(false);
            }
          );
          await stagingCache.put(absoluteUrl, cleanResponse);
        } catch (bodyErr) {
          const err = new Error(bodyErr && bodyErr.message ? bodyErr.message : "BODY_READ_FAILED");
          err.diagnostic = {
            filePath: allowlistPath,
            expectedUrl: absoluteUrl,
            finalUrl: response.url || null,
            status: response.status,
            contentType: response.headers.get("Content-Type"),
            expectedCanonicalPath: normalizeAllowlistPath(allowlistPath),
            actualCanonicalPath: response.url
              ? normalizeAllowlistPath(new URL(response.url).pathname)
              : null,
            reason: err.message
          };
          throw err;
        }
      })
    );

    // Final completeness check inside staging cache before committing pointer
    const storedKeys = await stagingCache.keys();
    if (storedKeys.length < totalFiles) {
      const err = new Error("INCOMPLETE_STAGING");
      err.diagnostic = {
        filePath: "(staging-check)",
        expectedUrl: null,
        finalUrl: null,
        status: null,
        contentType: null,
        expectedCanonicalPath: String(totalFiles),
        actualCanonicalPath: String(storedKeys.length),
        reason: "incomplete_staging_cache"
      };
      throw err;
    }

    // Atomic-style pointer swap into dedicated metadata store
    await withMetaLock(async () => {
      const meta = await readMetaRaw();
      meta.activeCacheName = stagingCacheName;
      meta.activeVersion = String(targetVersion || "");
      meta.updatedAt = Date.now();
      await writeMetaRaw(meta);

      // Read-back confirmation before considering activation successful
      const verified = await readMetaRaw();
      if (verified.activeCacheName !== stagingCacheName) {
        throw new Error("ACTIVATION_FAILED");
      }
    });

    // Clear staging marker now that this cache is officially active
    activeStagingCacheName = null;
    updateInFlight = false;

    // Emit true 100% only after every file is validated and pointer committed
    await postToClient(sourceClient, {
      type: "UPDATE_PROGRESS",
      requestId,
      mode: "determinate",
      loadedBytes: progressState.reduce((sum, item) => sum + item.loaded, 0),
      totalBytes: progressState.reduce((sum, item) => sum + item.loaded, 0),
      percent: 100
    });

    await postToClient(sourceClient, {
      type: "UPDATE_COMPLETE",
      requestId,
      version: String(targetVersion || ""),
      cacheName: stagingCacheName
    });

    // Best-effort deferred cleanup (never deletes any cache pinned by live tabs)
    cleanupUnusedCaches().catch(() => {});
  } catch (error) {
    console.error(
      "[Rainbow SW] Update failed:",
      error && error.diagnostic
        ? error.diagnostic
        : {
            reason: error && error.message ? error.message : "unknown_error",
            targetVersion
          }
    );

    // Abort safely: delete ONLY the incomplete staging cache
    if (stagingCacheOpened) {
      try {
        await caches.delete(stagingCacheName);
      } catch (_) {
        // Will be cleaned up on next safe sweep
      }
    }

    activeStagingCacheName = null;
    updateInFlight = false;

    let reason = "download_failed";
    if (!self.navigator.onLine) {
      reason = "offline";
    } else if (error && error.message === "ACTIVATION_FAILED") {
      reason = "activation_failed";
    }

    await postToClient(sourceClient, {
      type: "UPDATE_FAILED",
      requestId,
      reason
    });
  }
}

/* ==========================================
   INSTALL & ACTIVATE LIFECYCLE
   No blind precaching of unlisted assets.
   ========================================== */

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      await self.clients.claim();
      await cleanupUnusedCaches();
    })()
  );
});

/* ==========================================
   MESSAGE HANDLERS
   ========================================== */

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || typeof data !== "object") return;

  const sourceClient = event.source;
  const senderId = sourceClient && sourceClient.id ? sourceClient.id : null;

  if (data.type === "START_UPDATE") {
    event.waitUntil(
      runSelectiveUpdate(data.version, data.requestId, sourceClient)
    );
    return;
  }

  if (data.type === "GET_ACTIVE_VERSION") {
    event.waitUntil(
      (async () => {
        const meta = await withMetaLock(() => readMetaRaw());
        await postToClient(sourceClient, {
          type: "ACTIVE_VERSION_INFO",
          requestId: data.requestId,
          activeVersion: meta.activeVersion,
          activeCacheName: meta.activeCacheName
        });
      })()
    );
    return;
  }

  if (data.type === "REGISTER_CLIENT") {
    event.waitUntil(registerClientPin(senderId));
    return;
  }

  if (data.type === "CLEANUP_OLD_CACHES") {
    event.waitUntil(cleanupUnusedCaches());
  }
});

/* ==========================================
   STRICT FETCH ROUTER
   1. Verification / /api/* / /app-version.json -> Network Only
   2. Cross-origin -> bypass
   3. Exact CACHE_FILES match -> Cache First + Normal Miss Fallback
   4. Everything else -> Network Only (never cached)
   ========================================== */

self.addEventListener("fetch", (event) => {
  const request = event.request;

  // Non-GET requests always go straight to network
  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);

  // 1. Evaluate Verification Host, /api/*, and /app-version.json FIRST
  if (isAlwaysNetworkOnly(url)) {
    event.respondWith(
      fetch(request, { cache: "no-store" })
    );
    return;
  }

  // 2. Ignore all other cross-origin requests (Firebase, CDNs, Fonts, etc.)
  if (url.origin !== self.location.origin) {
    return;
  }

  // 3. Exact allowlist check (no extension-based wildcards)
  if (isAllowedFile(url.pathname)) {
    const allowlistPath = normalizeAllowlistPath(url.pathname);
    event.respondWith(handleListedFileRequest(event, allowlistPath));
    return;
  }

  // 4. All unlisted same-origin files stay strictly Network Only
});
