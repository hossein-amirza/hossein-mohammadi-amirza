"use strict";

/* =====================================================
   HOJREH — SERVICE WORKER v7
   Smart Network First
   Reliable Cache · Offline Resilience
   Product of Jahan Nab
   ===================================================== */

/* =====================================================
   CONFIGURATION
===================================================== */

const CACHE_PREFIX = "hojreh-cache-";
const CACHE_NAME = `${CACHE_PREFIX}v7`;

const SCOPE_URL = new URL(self.registration.scope);
const SCOPE_PATH = SCOPE_URL.pathname;

const OFFLINE_URL = new URL(
  "./index.html",
  SCOPE_URL
).href;

/*
  فایل‌های ضروری برنامه.
  نصب نسخه جدید به دریافت موفق این فایل‌ها وابسته است.
*/

const CORE_FILES = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./manifest.json",
  "./icon.png"
];

/*
  فایل‌های اختیاری.
  نبودن آن‌ها مانع نصب نمی‌شود.
*/

const OPTIONAL_FILES = [
  "./favicon.ico",
  "./icon-180.png",
  "./icon-mask.svg",
  "./og-image.jpg"
];

/* =====================================================
   URL AND REQUEST HELPERS
===================================================== */

function isInsideScope(url) {
  if (url.origin !== SCOPE_URL.origin) {
    return false;
  }

  const normalizedScope = SCOPE_PATH.endsWith("/")
    ? SCOPE_PATH
    : `${SCOPE_PATH}/`;

  return (
    url.pathname === SCOPE_PATH ||
    url.pathname.startsWith(normalizedScope)
  );
}

function shouldHandleRequest(request, url) {
  // فقط درخواست‌های GET
  if (request.method !== "GET") {
    return false;
  }

  // درخواست‌های ناقص یا Range مدیریت نمی‌شوند
  if (request.headers.has("range")) {
    return false;
  }

  // درخواست‌های دارای مجوز دسترسی کش نمی‌شوند
  if (request.headers.has("authorization")) {
    return false;
  }

  // فقط محدوده خود اپلیکیشن
  if (!isInsideScope(url)) {
    return false;
  }

  return true;
}

function shouldCacheRequest(request, response) {
  // درخواست دارای Query String ذخیره نمی‌شود
  if (new URL(request.url).search) {
    return false;
  }

  // درخواست دارای مجوز دسترسی ذخیره نمی‌شود
  if (request.headers.has("authorization")) {
    return false;
  }

  // فقط پاسخ‌های معتبر و هم‌مبدأ
  if (
    !response ||
    response.status !== 200 ||
    response.type !== "basic"
  ) {
    return false;
  }

  const cacheControl =
    response.headers.get("Cache-Control") || "";

  // جلوگیری از ذخیره پاسخ خصوصی یا غیرقابل کش
  if (/\b(no-store|private)\b/i.test(cacheControl)) {
    return false;
  }

  // پاسخ‌هایی با Vary: * قابل ذخیره نیستند
  const vary = response.headers.get("Vary") || "";

  if (vary.trim() === "*") {
    return false;
  }

  return true;
}

/* =====================================================
   CACHE HELPERS
===================================================== */

async function getCachedResponse(request) {
  try {
    const cache = await caches.open(CACHE_NAME);

    return await cache.match(request);

  } catch (error) {
    console.warn(
      "خواندن کش انجام نشد:",
      error
    );

    return null;
  }
}

async function saveToCache(request, response) {
  try {
    const cache = await caches.open(CACHE_NAME);

    await cache.put(
      request,
      response.clone()
    );

  } catch (error) {
    console.warn(
      "ذخیره پاسخ در کش انجام نشد:",
      error
    );
  }
}

async function cacheOptionalFiles(cache) {
  const results = await Promise.allSettled(
    OPTIONAL_FILES.map((file) => cache.add(file))
  );

  results.forEach((result, index) => {
    if (result.status === "rejected") {
      console.warn(
        "ذخیره فایل اختیاری انجام نشد:",
        OPTIONAL_FILES[index],
        result.reason
      );
    }
  });
}

/* =====================================================
   INSTALL
===================================================== */

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      /*
        فایل‌های اصلی باید با موفقیت
        دریافت و ذخیره شوند.
      */

      await cache.addAll(CORE_FILES);

      /*
        فایل‌های اختیاری مستقل از نصب اصلی هستند.
      */

      await cacheOptionalFiles(cache);

      /*
        فعال‌سازی نسخه جدید بدون انتظار
        برای بسته شدن تمام تب‌ها.
      */

      await self.skipWaiting();
    })()
  );
});

/* =====================================================
   ACTIVATE
===================================================== */

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();

      /*
        فقط کش‌های متعلق به حجره
        و نسخه‌های قدیمی آن حذف می‌شوند.
      */

      await Promise.all(
        cacheNames
          .filter(
            (name) =>
              name.startsWith(CACHE_PREFIX) &&
              name !== CACHE_NAME
          )
          .map((name) => caches.delete(name))
      );

      await self.clients.claim();
    })()
  );
});

/* =====================================================
   FETCH
   NETWORK FIRST + BACKGROUND CACHE
===================================================== */

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (!shouldHandleRequest(request, url)) {
    return;
  }

  /*
    درخواست شبکه فقط یک بار ساخته می‌شود.
    همین Promise هم برای پاسخ کاربر و هم
    برای عملیات ذخیره‌سازی استفاده می‌شود.
  */

  const networkPromise = fetch(request, {
    cache: "no-store"
  });

  /*
    عملیات کش از همان ابتدا به رویداد متصل می‌شود.
    بنابراین waitUntil پس از await فراخوانی نمی‌شود.
  */

  const cachePromise = networkPromise
    .then((response) => {
      if (shouldCacheRequest(request, response)) {
        return saveToCache(request, response);
      }
    })
    .catch(() => {
      // خطای شبکه در مسیر پاسخ اصلی مدیریت می‌شود.
    });

  event.waitUntil(cachePromise);

  event.respondWith(
    (async () => {
      try {
        /*
          پاسخ شبکه بدون انتظار برای تکمیل
          عملیات ذخیره کش به کاربر تحویل داده می‌شود.
        */

        return await networkPromise;

      } catch (networkError) {
        /*
          مرحله اول: نسخه ذخیره‌شده همان درخواست.
        */

        const cachedResponse =
          await getCachedResponse(request);

        if (cachedResponse) {
          return cachedResponse;
        }

        /*
          مرحله دوم: صفحه اصلی آفلاین
          برای درخواست‌های navigation.
        */

        if (request.mode === "navigate") {
          const offlinePage =
            await getCachedResponse(OFFLINE_URL);

          if (offlinePage) {
            return offlinePage;
          }
        }

        /*
          مرحله سوم: پاسخ کنترل‌شده در صورت
          نبودن محتوای ذخیره‌شده.
        */

        return new Response(
          "این محتوا در حالت آفلاین در دسترس نیست.",
          {
            status: 503,
            statusText: "Service Unavailable",
            headers: {
              "Content-Type": "text/plain; charset=utf-8",
              "Cache-Control": "no-store"
            }
          }
        );
      }
    })()
  );
});

/* =====================================================
   END OF HOJREH SERVICE WORKER
===================================================== */
