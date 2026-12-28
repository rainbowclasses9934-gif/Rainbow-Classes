/* ==========================================
   RAINBOW CLASSES - SELECTIVE SERVICE WORKER
   Strict Allowlist Caching + Safe Updates
   ========================================== */

const LISTED_CACHE_PREFIX = "rainbow-listed-files-";
const STAGING_CACHE_PREFIX = "rainbow-listed-files-staging-";
const DEFAULT_INITIAL_CACHE = "rainbow-listed-files-initial";
const META_CACHE_NAME = "rainbow-listed-meta";
const META_RECORD_URL = "/__rainbow_listed_meta__";
const RECOVERY_PIN_SENTINEL = "__rainbow_recovery_network_only__";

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

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isValidPinValue(value) {
  return (
    typeof value === "string" &&
    (value === RECOVERY_PIN_SENTINEL || value.startsWith(LISTED_CACHE_PREFIX))
  );
}

function getCanonicalAllowlistUrls() {
  return CACHE_FILES.map((allowlistPath) =>
    new URL(allowlistPath, self.location.origin).href
  );
}

function getListedCacheKeysFromSet(keySet, excludeName) {
  const out = [];
  for (const key of keySet) {
    if (key.startsWith(LISTED_CACHE_PREFIX) && key !== excludeName) {
      out.push(key);
    }
  }
  return out;
}

function buildDefaultMeta(clientPins = {}) {
  return {
    activeCacheName: DEFAULT_INITIAL_CACHE,
    activeVersion: "",
    updatedAt: 0,
    clientPins: { ...clientPins },
    recoveryPending: false
  };
}

function pinMapsEqual(a, b) {
  const keysA = Object.keys(a || {});
  const keysB = Object.keys(b || {});
  if (keysA.length !== keysB.length) return false;
  for (const key of keysA) {
    if (!Object.prototype.hasOwnProperty.call(b, key) || a[key] !== b[key]) {
      return false;
    }
  }
  return true;
}

function cloneMeta(meta) {
  return {
    activeCacheName: meta.activeCacheName,
    activeVersion: meta.activeVersion,
    updatedAt: meta.updatedAt,
    clientPins: { ...(meta.clientPins || {}) },
    recoveryPending: Boolean(meta.recoveryPending)
  };
}

/* Unlocked helper: never calls withMetaLock() */
async function readMetaWithStatus() {
  let metaCache;
  let res;
  try {
    metaCache = await caches.open(META_CACHE_NAME);
    res = await metaCache.match(META_RECORD_URL);
  } catch (err) {
    return { status: "error", meta: null, error: err };
  }

  if (!res) {
    return { status: "missing", meta: null };
  }

  try {
    const parsed = await res.json();
    if (!isPlainObject(parsed)) {
      return { status: "corrupted", meta: null };
    }
    if (
      typeof parsed.activeCacheName !== "string" ||
      !parsed.activeCacheName.startsWith(LISTED_CACHE_PREFIX)
    ) {
      return { status: "corrupted", meta: null };
    }
    if (typeof parsed.activeVersion !== "string") {
      return { status: "corrupted", meta: null };
    }
    if (
      parsed.updatedAt !== undefined &&
      (typeof parsed.updatedAt !== "number" || !Number.isFinite(parsed.updatedAt))
    ) {
      return { status: "corrupted", meta: null };
    }
    if (!isPlainObject(parsed.clientPins)) {
      return { status: "corrupted", meta: null };
    }
    const validatedPins = {};
    for (const [clientId, pinVal] of Object.entries(parsed.clientPins)) {
      if (!clientId || !isValidPinValue(pinVal)) {
        return { status: "corrupted", meta: null };
      }
      validatedPins[clientId] = pinVal;
    }
    if (
      parsed.recoveryPending !== undefined &&
      typeof parsed.recoveryPending !== "boolean"
    ) {
      return { status: "corrupted", meta: null };
    }

    return {
      status: "ok",
      meta: {
        activeCacheName: parsed.activeCacheName,
        activeVersion: parsed.activeVersion,
        updatedAt: parsed.updatedAt !== undefined ? parsed.updatedAt : 0,
        clientPins: validatedPins,
        recoveryPending: parsed.recoveryPending === true
      }
    };
  } catch (_) {
    return { status: "corrupted", meta: null };
  }
}

/* Unlocked helper: never calls withMetaLock() */
async function readMetaRaw() {
  const state = await readMetaWithStatus();
  if (state.status === "ok" && state.meta) {
    return cloneMeta(state.meta);
  }
  return buildDefaultMeta();
}

/* Unlocked helper: never calls withMetaLock() */
async function writeMetaRaw(meta) {
  const metaCache = await caches.open(META_CACHE_NAME);
  const normalized = {
    activeCacheName: meta.activeCacheName,
    activeVersion: String(meta.activeVersion || ""),
    updatedAt: Number.isFinite(Number(meta.updatedAt)) ? Number(meta.updatedAt) : Date.now(),
    clientPins: isPlainObject(meta.clientPins) ? { ...meta.clientPins } : {},
    recoveryPending: Boolean(meta.recoveryPending)
  };
  const payload = JSON.stringify(normalized);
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

/* Top-level locked entry point: resolves safe cache plan without nesting locks */
async function resolveClientCachePlan(event) {
  const request = event.request;
  const isNavigate = request.mode === "navigate";
  // Per W3C FetchEvent spec: for navigate requests, ONLY event.resultingClientId
  // identifies the new document. Never fall back to event.clientId (which may be
  // the previous page's ID). For subresources, event.clientId is the exact tab.
  const targetClientId = isNavigate
    ? event.resultingClientId || ""
    : event.clientId || "";

  try {
    return await withMetaLock(async () => {
      const metaState = await readMetaWithStatus();
      const existingKeys = await caches.keys();
      const keySet = new Set(existingKeys);

      if (metaState.status === "corrupted" || metaState.status === "error") {
        return { mode: "network_only", cacheName: "" };
      }

      if (metaState.status === "missing") {
        const listedKeys = getListedCacheKeysFromSet(keySet, null);
        // Existing listed caches with missing metadata => suspected Metadata Loss
        if (listedKeys.length > 0) {
          return { mode: "network_only", cacheName: "" };
        }

        // Verified Fresh Install: open DEFAULT_INITIAL_CACHE BEFORE writing meta
        // so subsequent subresource fetches always see it in caches.keys().
        let openedInit = false;
        try {
          await caches.open(DEFAULT_INITIAL_CACHE);
          openedInit = true;
          const initialMeta = {
            activeCacheName: DEFAULT_INITIAL_CACHE,
            activeVersion: "",
            updatedAt: Date.now(),
            clientPins: targetClientId
              ? { [targetClientId]: DEFAULT_INITIAL_CACHE }
              : {},
            recoveryPending: false
          };
          await writeMetaRaw(initialMeta);
          const verify = await readMetaWithStatus();
          const verifyKeys = new Set(await caches.keys());
          if (
            verify.status !== "ok" ||
            verify.meta.activeCacheName !== DEFAULT_INITIAL_CACHE ||
            !verifyKeys.has(DEFAULT_INITIAL_CACHE)
          ) {
            throw new Error("FRESH_INIT_VERIFY_FAILED");
          }
          return { mode: "cache_first", cacheName: DEFAULT_INITIAL_CACHE };
        } catch (_) {
          // Clean up empty orphan cache ONLY if meta is still missing and cache has 0 keys
          if (openedInit) {
            try {
              const freshAfter = await readMetaWithStatus();
              if (freshAfter.status === "missing") {
                const initCache = await caches.open(DEFAULT_INITIAL_CACHE);
                const initKeys = await initCache.keys();
                if (initKeys.length === 0) {
                  await caches.delete(DEFAULT_INITIAL_CACHE);
                }
              }
            } catch (_) {
              // Safe fallback to network_only
            }
          }
          return { mode: "network_only", cacheName: "" };
        }
      }

      const meta = metaState.meta;
      const activeExists = keySet.has(meta.activeCacheName);

      if (isNavigate) {
        if (!activeExists) {
          return { mode: "network_only", cacheName: "" };
        }
        if (targetClientId) {
          try {
            const updatedMeta = cloneMeta(meta);
            updatedMeta.clientPins[targetClientId] = meta.activeCacheName;
            await writeMetaRaw(updatedMeta);
            return { mode: "cache_first", cacheName: meta.activeCacheName };
          } catch (_) {
            if (meta.recoveryPending === true) {
              return { mode: "network_only", cacheName: "" };
            }
            // Non-fatal in healthy state: still serve from verified active cache
            return { mode: "cache_first", cacheName: meta.activeCacheName };
          }
        }
        if (meta.recoveryPending === true) {
          return { mode: "network_only", cacheName: "" };
        }
        return { mode: "cache_first", cacheName: meta.activeCacheName };
      }

      // Subresource request (CSS/JS)
      if (targetClientId) {
        const pinned = meta.clientPins[targetClientId];
        if (pinned === RECOVERY_PIN_SENTINEL) {
          return { mode: "network_only", cacheName: "" };
        }
        if (pinned) {
          if (keySet.has(pinned)) {
            return { mode: "cache_first", cacheName: pinned };
          }
          // Pinned cache missing => avoid version mixing with another cache
          return { mode: "network_only", cacheName: "" };
        }
        // Unpinned subresource client
        if (!activeExists || meta.recoveryPending === true) {
          return { mode: "network_only", cacheName: "" };
        }
        try {
          const updatedMeta = cloneMeta(meta);
          updatedMeta.clientPins[targetClientId] = meta.activeCacheName;
          await writeMetaRaw(updatedMeta);
        } catch (_) {
          // Non-fatal: still serve from verified healthy active cache
        }
        return { mode: "cache_first", cacheName: meta.activeCacheName };
      }

      if (!activeExists || meta.recoveryPending === true) {
        return { mode: "network_only", cacheName: "" };
      }
      return { mode: "cache_first", cacheName: meta.activeCacheName };
    });
  } catch (_) {
    return { mode: "network_only", cacheName: "" };
  }
}

/* Top-level locked entry point: never overwrites RECOVERY_PIN_SENTINEL or missing pin */
async function registerClientPin(clientId) {
  if (!clientId) return;
  try {
    await withMetaLock(async () => {
      const metaState = await readMetaWithStatus();
      if (metaState.status !== "ok" || !metaState.meta) {
        return;
      }
      const meta = metaState.meta;
      const keySet = new Set(await caches.keys());
      if (!keySet.has(meta.activeCacheName)) {
        return;
      }
      const existingPin = meta.clientPins[clientId];
      if (existingPin === RECOVERY_PIN_SENTINEL) {
        return;
      }
      if (existingPin) {
        // Keep valid existing pin and do not silently remap a missing pin to a newer cache
        return;
      }
      if (meta.recoveryPending === true) {
        // Do not guess-pin an unknown live tab while recovery uncertainty is active
        return;
      }
      const updatedMeta = cloneMeta(meta);
      updatedMeta.clientPins[clientId] = meta.activeCacheName;
      await writeMetaRaw(updatedMeta);
    });
  } catch (_) {
    // Non-fatal best-effort pin registration
  }
}

/* ==========================================
   MULTI-TAB SAFE DEFERRED CLEANUP
   Only deletes unpinned superseded caches
   matching LISTED_CACHE_PREFIX. Never touches
   rainbow-classes-*, meta, or other storage.
   ========================================== */

async function cleanupUnusedCaches() {
  if (updateInFlight) return;

  try {
    await withMetaLock(async () => {
      if (updateInFlight) return;

      const metaState = await readMetaWithStatus();
      if (metaState.status !== "ok" || !metaState.meta) {
        return;
      }

      const initialMeta = metaState.meta;
      const initialKeys = new Set(await caches.keys());
      if (!initialKeys.has(initialMeta.activeCacheName)) {
        return;
      }

      let liveClients;
      try {
        liveClients = await self.clients.matchAll({
          type: "window",
          includeUncontrolled: true
        });
      } catch (_) {
        // Abort completely when live tabs cannot be confirmed
        return;
      }

      const liveClientIds = new Set(liveClients.map((client) => client.id));
      const prunedPins = {};
      const pinnedCacheNames = new Set();
      let hasLiveRecoverySentinel = false;
      let hasLiveOtherCachePin = false;

      for (const [id, cacheName] of Object.entries(initialMeta.clientPins)) {
        if (liveClientIds.has(id) && isValidPinValue(cacheName)) {
          prunedPins[id] = cacheName;
          if (cacheName === RECOVERY_PIN_SENTINEL) {
            hasLiveRecoverySentinel = true;
          } else {
            pinnedCacheNames.add(cacheName);
            if (cacheName !== initialMeta.activeCacheName) {
              hasLiveOtherCachePin = true;
            }
          }
        }
      }

      const pinsChanged = !pinMapsEqual(initialMeta.clientPins, prunedPins);
      let effectiveMeta = cloneMeta(initialMeta);
      effectiveMeta.clientPins = prunedPins;

      // Persistent recoveryPending clear rule (only here under withMetaLock)
      if (initialMeta.recoveryPending === true) {
        if (
          !hasLiveRecoverySentinel &&
          !hasLiveOtherCachePin &&
          initialKeys.has(initialMeta.activeCacheName)
        ) {
          effectiveMeta.recoveryPending = false;
          await writeMetaRaw(effectiveMeta);
          const verifyCleared = await readMetaWithStatus();
          if (
            verifyCleared.status !== "ok" ||
            verifyCleared.meta.recoveryPending !== false ||
            verifyCleared.meta.activeCacheName !== initialMeta.activeCacheName
          ) {
            return;
          }
        } else {
          if (pinsChanged) {
            effectiveMeta.recoveryPending = true;
            await writeMetaRaw(effectiveMeta);
          }
          // Preserve all old caches until recovery uncertainty is fully cleared
          return;
        }
      } else if (pinsChanged) {
        await writeMetaRaw(effectiveMeta);
      }

      const candidateKeys = getListedCacheKeysFromSet(initialKeys, null).filter(
        (key) => {
          if (key === effectiveMeta.activeCacheName) return false;
          if (activeStagingCacheName && key === activeStagingCacheName) return false;
          if (pinnedCacheNames.has(key)) return false;
          return true;
        }
      );

      for (const key of candidateKeys) {
        // Re-verify state immediately before EVERY individual cache deletion
        if (updateInFlight) return;
        if (activeStagingCacheName && key === activeStagingCacheName) continue;

        const verifyMeta = await readMetaWithStatus();
        if (
          verifyMeta.status !== "ok" ||
          !verifyMeta.meta ||
          verifyMeta.meta.recoveryPending === true
        ) {
          return;
        }

        const verifyKeys = new Set(await caches.keys());
        if (!verifyKeys.has(verifyMeta.meta.activeCacheName)) {
          return;
        }
        if (key === verifyMeta.meta.activeCacheName) continue;
        if (Object.values(verifyMeta.meta.clientPins).includes(key)) continue;

        try {
          await caches.delete(key);
        } catch (_) {
          // Best-effort cleanup; safe to retry on next launch
        }
      }
    });
  } catch (_) {
    // Never break app startup if cleanup fails
  }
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

  const plan = await resolveClientCachePlan(event);
  const canUseCache = plan && plan.mode === "cache_first" && Boolean(plan.cacheName);
  const targetCacheName = canUseCache ? plan.cacheName : "";

  // 1. Check active/pinned cache first (skipped in Recovery / network_only mode)
  if (canUseCache) {
    try {
      const cache = await caches.open(targetCacheName);
      const cached = await cache.match(cacheKeyUrl, { ignoreSearch: true });
      if (cached) {
        return cached;
      }
    } catch (_) {
      // Proceed cleanly to normal network fallback
    }
  }

  // 2. Normal cache miss or Recovery mode — fetch from network
  try {
    const networkResponse = await fetch(request);

    if (!canUseCache || !validateListedResponse(networkResponse, allowlistPath)) {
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
    // 3. Offline AND missing from cache (or Recovery mode while offline)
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
      requestId,
      reason: "busy"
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
  let preCommitStatus = null;
  let previousMeta = null;
  let wasVerifiedFreshInstall = false;
  let isUncertainRecovery = false;
  let pointerWriteAttempted = false;
  let pointerCommitted = false;
  let rollbackVerified = false;
  const sourceClientId = sourceClient && sourceClient.id ? sourceClient.id : null;
  const normalizedTargetVersion = String(targetVersion || "");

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

    // Phase A completeness check: verify EVERY expected canonical URL exists
    const storedRequests = await stagingCache.keys();
    const storedUrlSet = new Set(storedRequests.map((req) => req.url));
    const expectedUrls = getCanonicalAllowlistUrls();
    const missingCanonicalUrls = expectedUrls.filter(
      (expectedUrl) => !storedUrlSet.has(expectedUrl)
    );
    if (missingCanonicalUrls.length > 0) {
      const err = new Error("INCOMPLETE_STAGING");
      err.diagnostic = {
        filePath: "(staging-check)",
        expectedUrl: missingCanonicalUrls[0],
        finalUrl: null,
        status: null,
        contentType: null,
        expectedCanonicalPath: String(totalFiles),
        actualCanonicalPath: String(storedRequests.length),
        missingCanonicalUrls,
        reason: "incomplete_staging_cache"
      };
      throw err;
    }

    // Phase B: Serialized pointer swap, read-back verification, and rollback
    await withMetaLock(async () => {
      const before = await readMetaWithStatus();
      preCommitStatus = before.status;

      const preKeys = new Set(await caches.keys());
      // Always exclude the current stagingCacheName when checking for pre-existing caches
      const otherListedKeys = getListedCacheKeysFromSet(preKeys, stagingCacheName);
      wasVerifiedFreshInstall =
        preCommitStatus === "missing" && otherListedKeys.length === 0;
      isUncertainRecovery =
        preCommitStatus === "corrupted" ||
        preCommitStatus === "error" ||
        (preCommitStatus === "missing" && otherListedKeys.length > 0);

      if (preCommitStatus === "ok" && before.meta) {
        previousMeta = cloneMeta(before.meta);
        if (!preKeys.has(before.meta.activeCacheName)) {
          // Active cache was evicted from storage => treat as uncertain recovery
          isUncertainRecovery = true;
        }
      }

      if (!preKeys.has(stagingCacheName)) {
        const err = new Error("ACTIVATION_FAILED");
        err.diagnostic = { reason: "staging_cache_missing_before_commit" };
        throw err;
      }

      let nextPins = {};
      let nextRecoveryPending = false;

      if (isUncertainRecovery) {
        let liveClients;
        try {
          liveClients = await self.clients.matchAll({
            type: "window",
            includeUncontrolled: true
          });
        } catch (_) {
          const err = new Error("ACTIVATION_FAILED");
          err.diagnostic = { reason: "recovery_deferred_clients_unconfirmed" };
          throw err;
        }

        const otherClients = liveClients.filter(
          (client) => !sourceClientId || client.id !== sourceClientId
        );
        if (otherClients.length > 0) {
          const err = new Error("ACTIVATION_FAILED");
          err.diagnostic = {
            reason: "recovery_deferred_other_tabs_open",
            otherTabCount: otherClients.length
          };
          throw err;
        }

        const requestingTabAlive =
          Boolean(sourceClientId) &&
          liveClients.some((client) => client.id === sourceClientId);
        nextPins = requestingTabAlive
          ? { [sourceClientId]: RECOVERY_PIN_SENTINEL }
          : {};
        nextRecoveryPending = true;
      } else if (preCommitStatus === "ok" && previousMeta) {
        nextPins = { ...previousMeta.clientPins };
        // Only cleanupUnusedCaches() may clear recoveryPending after verifying live tabs
        nextRecoveryPending = Boolean(previousMeta.recoveryPending);
      }

      const nextMeta = {
        activeCacheName: stagingCacheName,
        activeVersion: normalizedTargetVersion,
        updatedAt: Date.now(),
        clientPins: nextPins,
        recoveryPending: nextRecoveryPending
      };

      pointerWriteAttempted = true;
      let commitReadBackOk = false;

      try {
        await writeMetaRaw(nextMeta);
        const verified = await readMetaWithStatus();
        const postKeys = new Set(await caches.keys());
        commitReadBackOk =
          verified.status === "ok" &&
          verified.meta.activeCacheName === stagingCacheName &&
          verified.meta.activeVersion === normalizedTargetVersion &&
          verified.meta.recoveryPending === nextRecoveryPending &&
          postKeys.has(stagingCacheName);
      } catch (_) {
        commitReadBackOk = false;
      }

      if (!commitReadBackOk) {
        // Attempt verified rollback while preserving latest live clientPins
        if (preCommitStatus === "ok" && previousMeta) {
          try {
            const currentForMerge = await readMetaWithStatus();
            const livePins =
              currentForMerge.status === "ok" && currentForMerge.meta
                ? currentForMerge.meta.clientPins
                : {};
            const mergedPins = {
              ...previousMeta.clientPins,
              ...livePins
            };
            const restoreMeta = {
              activeCacheName: previousMeta.activeCacheName,
              activeVersion: previousMeta.activeVersion,
              updatedAt: previousMeta.updatedAt,
              clientPins: mergedPins,
              recoveryPending: Boolean(previousMeta.recoveryPending)
            };
            await writeMetaRaw(restoreMeta);
            const rb = await readMetaWithStatus();
            rollbackVerified =
              rb.status === "ok" &&
              rb.meta.activeCacheName === previousMeta.activeCacheName &&
              rb.meta.activeVersion === previousMeta.activeVersion;
          } catch (_) {
            rollbackVerified = false;
          }
        } else if (wasVerifiedFreshInstall) {
          try {
            const metaCache = await caches.open(META_CACHE_NAME);
            await metaCache.delete(META_RECORD_URL);
            const rb = await readMetaWithStatus();
            rollbackVerified = rb.status === "missing";
          } catch (_) {
            rollbackVerified = false;
          }
        } else {
          // Uncertain pre-commit metadata: never invent or restore an unknown pointer
          rollbackVerified = false;
        }

        const err = new Error("ACTIVATION_FAILED");
        err.diagnostic = {
          reason: rollbackVerified
            ? "activation_readback_failed_rolled_back"
            : "activation_readback_failed_rollback_unverified"
        };
        throw err;
      }

      pointerCommitted = true;
      activeStagingCacheName = null;
      updateInFlight = false;
    });
  } catch (error) {
    // Only run failure handling and safe deletion guard if pointer was NOT committed
    if (!pointerCommitted) {
      console.error(
        "[Rainbow SW] Update failed:",
        error && error.diagnostic
          ? error.diagnostic
          : {
              reason: error && error.message ? error.message : "unknown_error",
              targetVersion
            }
      );

      await withMetaLock(async () => {
        try {
          const fresh = await readMetaWithStatus();
          const currentKeys = new Set(await caches.keys());
          const otherListedKeys = getListedCacheKeysFromSet(
            currentKeys,
            stagingCacheName
          );
          const isPinned =
            fresh.status === "ok" &&
            fresh.meta &&
            Object.values(fresh.meta.clientPins).includes(stagingCacheName);

          const baseConditionsOk =
            !pointerCommitted &&
            stagingCacheOpened &&
            currentKeys.has(stagingCacheName) &&
            !isPinned &&
            fresh.status !== "corrupted" &&
            fresh.status !== "error";

          let branchVerified = false;
          if (baseConditionsOk) {
            if (!pointerWriteAttempted) {
              // Branch 1: pointer write was never attempted
              const branch1a =
                fresh.status === "ok" &&
                fresh.meta.activeCacheName !== stagingCacheName &&
                currentKeys.has(fresh.meta.activeCacheName);
              const branch1b =
                fresh.status === "missing" && otherListedKeys.length === 0;
              branchVerified = branch1a || branch1b;
            } else if (rollbackVerified === true) {
              // Branch 2: pointer write attempted => rollbackVerified === true is MANDATORY
              const branch2a =
                preCommitStatus === "ok" &&
                Boolean(previousMeta) &&
                fresh.status === "ok" &&
                fresh.meta.activeCacheName === previousMeta.activeCacheName &&
                fresh.meta.activeVersion === previousMeta.activeVersion &&
                fresh.meta.activeCacheName !== stagingCacheName &&
                currentKeys.has(previousMeta.activeCacheName);
              const branch2b =
                preCommitStatus === "missing" &&
                wasVerifiedFreshInstall === true &&
                fresh.status === "missing" &&
                otherListedKeys.length === 0;
              branchVerified = branch2a || branch2b;
            }
          }

          if (branchVerified) {
            try {
              await caches.delete(stagingCacheName);
            } catch (_) {
              // Safe to leave for next verified cleanup
            }
          } else if (stagingCacheOpened && currentKeys.has(stagingCacheName)) {
            console.warn("[Rainbow SW] Preserved staging cache due to uncertain state:", {
              stagingCacheName,
              freshStatus: fresh.status,
              pointerWriteAttempted,
              rollbackVerified,
              isPinned
            });
          }
        } catch (_) {
          // Never delete on unexpected inspection error
        } finally {
          activeStagingCacheName = null;
          updateInFlight = false;
        }
      });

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
      return;
    }
  }

  // Phase C: Post-commit notifications and cleanup (isolated from rollback/deletion)
  if (pointerCommitted) {
    try {
      const totalLoaded = progressState.reduce((sum, item) => sum + item.loaded, 0);
      await postToClient(sourceClient, {
        type: "UPDATE_PROGRESS",
        requestId,
        mode: "determinate",
        loadedBytes: totalLoaded,
        totalBytes: totalLoaded,
        percent: 100
      });

      await postToClient(sourceClient, {
        type: "UPDATE_COMPLETE",
        requestId,
        version: normalizedTargetVersion,
        cacheName: stagingCacheName
      });

      if (!isUncertainRecovery) {
        cleanupUnusedCaches().catch(() => {});
      }
    } catch (_) {
      // Post-commit messaging errors must never roll back or delete active cache
    }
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
        let info = { activeVersion: "", activeCacheName: "" };
        try {
          info = await withMetaLock(async () => {
            const metaState = await readMetaWithStatus();
            // 1. Metadata status must be "ok"
            if (metaState.status !== "ok" || !metaState.meta) {
              return { activeVersion: "", activeCacheName: "" };
            }
            const meta = metaState.meta;
            // 2. activeCacheName must be a string with LISTED_CACHE_PREFIX
            if (
              typeof meta.activeCacheName !== "string" ||
              !meta.activeCacheName.startsWith(LISTED_CACHE_PREFIX)
            ) {
              return { activeVersion: "", activeCacheName: "" };
            }
            // 3. Must not point to an uncommitted in-flight staging cache
            if (
              activeStagingCacheName &&
              meta.activeCacheName === activeStagingCacheName
            ) {
              return { activeVersion: "", activeCacheName: "" };
            }
            // 4. activeCacheName must actually exist in caches.keys()
            const keySet = new Set(await caches.keys());
            if (!keySet.has(meta.activeCacheName)) {
              return { activeVersion: "", activeCacheName: "" };
            }
            // 5. Persistent recovery/uncertainty check (survives SW restarts)
            if (meta.recoveryPending === true) {
              return { activeVersion: "", activeCacheName: "" };
            }
            // 6. Metadata <-> cache consistency check
            if (typeof meta.activeVersion !== "string") {
              return { activeVersion: "", activeCacheName: "" };
            }
            if (
              meta.activeCacheName === DEFAULT_INITIAL_CACHE &&
              meta.activeVersion !== ""
            ) {
              return { activeVersion: "", activeCacheName: "" };
            }
            if (
              meta.activeCacheName.startsWith(STAGING_CACHE_PREFIX) &&
              !meta.activeVersion.trim()
            ) {
              return { activeVersion: "", activeCacheName: "" };
            }
            return {
              activeVersion: meta.activeVersion,
              activeCacheName: meta.activeCacheName
            };
          });
        } catch (_) {
          info = { activeVersion: "", activeCacheName: "" };
        }
        await postToClient(sourceClient, {
          type: "ACTIVE_VERSION_INFO",
          requestId: data.requestId,
          activeVersion: info.activeVersion,
          activeCacheName: info.activeCacheName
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
