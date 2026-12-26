/* ============================================================
   جهان ناب — منطق اصلی
   نسخه ۳.۰ | بازنویسی و ارتقایافته
   ============================================================ */

(() => {
  "use strict";

  /* ------------------------------------------------------------
     ابزارهای کمکی
     ------------------------------------------------------------ */

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  /* ------------------------------------------------------------
     عناصر
     ------------------------------------------------------------ */

  const menuToggle = $("#menuToggle");
  const mainNav = $("#mainNav");
  const shareBtn = $("#shareBtn");
  const toastEl = $("#toast");
  const installSection = $("#installSection");
  const installBtn = $("#installBtn");
  const backToTop = $("#backToTop");
  const yearEl = $("#year");

  let installPrompt = null;
  let toastTimer = null;

  /* ------------------------------------------------------------
     Toast
     ------------------------------------------------------------ */

  function showToast(message, duration = 2800) {
    if (!toastEl) return;

    toastEl.textContent = message;
    toastEl.classList.add("show");
    toastEl.setAttribute("role", "status");
    toastEl.setAttribute("aria-live", "polite");

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove("show");
    }, duration);
  }

  /* ------------------------------------------------------------
     منوی موبایل
     ------------------------------------------------------------ */

  function setMenuState(open) {
    if (!mainNav || !menuToggle) return;

    mainNav.classList.toggle("open", open);
    menuToggle.setAttribute("aria-expanded", String(open));
    menuToggle.setAttribute("aria-label", open ? "بستن منو" : "باز کردن منو");
    menuToggle.textContent = open ? "×" : "☰";
  }

  function closeMenu() {
    setMenuState(false);
  }

  if (menuToggle && mainNav) {
    menuToggle.addEventListener("click", () => {
      const isOpen = mainNav.classList.contains("open");
      setMenuState(!isOpen);
    });

    $$("a", mainNav).forEach(link => {
      link.addEventListener("click", closeMenu);
    });

    document.addEventListener("click", event => {
      if (!mainNav.classList.contains("open")) return;
      if (mainNav.contains(event.target) || menuToggle.contains(event.target)) {
        return;
      }
      closeMenu();
    });

    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && mainNav.classList.contains("open")) {
        closeMenu();
        menuToggle.focus();
      }
    });
  }

  /* ------------------------------------------------------------
     اشتراک‌گذاری
     ------------------------------------------------------------ */

  const SHARE_DATA = {
    title: "جهان ناب",
    text: "به جهان ناب خوش آمدید؛ خانه داستان، شعر، تاریخ، فرهنگ و اندیشه.",
    url: window.location.href
  };

  async function copyToClipboard(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      /* ادامه به fallback */
    }

    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.cssText = "position:fixed;top:-9999px;opacity:0;";
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand("copy");
      textarea.remove();
      return ok;
    } catch {
      return false;
    }
  }

  if (shareBtn) {
    shareBtn.addEventListener("click", async () => {
      if (navigator.share) {
        try {
          await navigator.share(SHARE_DATA);
          return;
        } catch (error) {
          if (error.name === "AbortError") return;
        }
      }

      const copied = await copyToClipboard(SHARE_DATA.url);
      if (copied) {
        showToast("پیوند جهان ناب کپی شد.");
      } else {
        showToast("برای اشتراک‌گذاری، نشانی صفحه را از مرورگر کپی کنید.");
      }
    });
  }

  /* ------------------------------------------------------------
     PWA — نصب
     ------------------------------------------------------------ */

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installPrompt = event;

    if (installSection) {
      installSection.hidden = false;
    }
  });

  if (installBtn) {
    installBtn.addEventListener("click", async () => {
      if (!installPrompt) {
        showToast("برای نصب، از گزینه «افزودن به صفحه اصلی» مرورگر استفاده کنید.");
        return;
      }

      installPrompt.prompt();

      try {
        const result = await installPrompt.userChoice;
        if (result.outcome === "accepted") {
          showToast("درخواست نصب پذیرفته شد.");
        }
      } catch (error) {
        console.error("Install prompt failed:", error);
      } finally {
        installPrompt = null;
        if (installSection) installSection.hidden = true;
      }
    });
  }

  window.addEventListener("appinstalled", () => {
    if (installSection) installSection.hidden = true;
    showToast("جهان ناب با موفقیت نصب شد.");
  });

  /* ------------------------------------------------------------
     Service Worker
     ------------------------------------------------------------ */

  if ("serviceWorker" in navigator && window.isSecureContext) {
    window.addEventListener("load", async () => {
      try {
        await navigator.serviceWorker.register("./sw.js");
      } catch (error) {
        console.error("Service Worker registration failed:", error);
      }
    });
  }

  /* ------------------------------------------------------------
     اسکرول‌اسپای — هایلایت لینک فعال منو
     ------------------------------------------------------------ */

  const navLinks = $$("#mainNav a[href^='#']:not(.header-cta)");

  if (navLinks.length && "IntersectionObserver" in window) {
    const linkById = new Map(
      navLinks.map(link => [link.getAttribute("href").slice(1), link])
    );

    const sections = [...linkById.keys()]
      .map(id => document.getElementById(id))
      .filter(Boolean);

    let activeLink = null;

    const spyObserver = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;

          const link = linkById.get(entry.target.id);
          if (!link || link === activeLink) return;

          if (activeLink) activeLink.classList.remove("active");
          link.classList.add("active");
          activeLink = link;
        });
      },
      {
        rootMargin: "-45% 0px -50% 0px",
        threshold: 0
      }
    );

    sections.forEach(section => spyObserver.observe(section));
  }

  /* ------------------------------------------------------------
     انیمیشن ورود بخش‌ها
     ------------------------------------------------------------ */

  if (!prefersReducedMotion && "IntersectionObserver" in window) {
    const revealTargets = $$(".section-block, .channel-card, .category-card");

    revealTargets.forEach(el => {
      el.style.opacity = "0";
      el.style.transform = "translateY(18px)";
      el.style.transition = "opacity .5s ease, transform .5s ease";
    });

    const revealObserver = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          entry.target.style.opacity = "1";
          entry.target.style.transform = "translateY(0)";
          revealObserver.unobserve(entry.target);
        });
      },
      { threshold: 0.12 }
    );

    revealTargets.forEach(el => revealObserver.observe(el));
  }

  /* ------------------------------------------------------------
     دکمه بازگشت به بالا
     ------------------------------------------------------------ */

  if (backToTop) {
    const toggleBackToTop = () => {
      backToTop.hidden = window.scrollY < 400;
    };

    window.addEventListener("scroll", toggleBackToTop, { passive: true });
    toggleBackToTop();

    backToTop.addEventListener("click", () => {
      window.scrollTo({
        top: 0,
        behavior: prefersReducedMotion ? "auto" : "smooth"
      });
    });
  }

  /* ------------------------------------------------------------
     سال جاری در فوتر
     ------------------------------------------------------------ */

  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }
})();
