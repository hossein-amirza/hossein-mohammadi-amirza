
/* ============================================================
   جهان ناب — فایل اصلی برنامه
   نسخه یکپارچه: مدیریت کتابخانه، اشتراک‌گذاری و نصب
   ============================================================ */

(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const prefersReducedMotion = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : false;

  const menuToggle = $("#menuToggle");
  const mainNav = $("#mainNav");
  const shareBtn = $("#shareBtn");
  const toastEl = $("#toast");
  const installSection = $("#installSection");
  const installBtn = $("#installBtn");
  const backToTop = $("#backToTop");
  const yearEl = $("#year");

  let toastTimer = null;
  let installPrompt = null;

  function showToast(message, duration = 2800) {
    if (!toastEl) return;

    toastEl.textContent = message;
    toastEl.classList.add("show");
    toastEl.setAttribute("role", "status");
    toastEl.setAttribute("aria-live", "polite");

    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastEl.classList.remove("show");
    }, duration);
  }

  /* منوی موبایل */
  function setMenuState(open) {
    if (!menuToggle || !mainNav) return;

    mainNav.classList.toggle("open", open);
    menuToggle.setAttribute("aria-expanded", String(open));
    menuToggle.setAttribute("aria-label", open ? "بستن منو" : "باز کردن منو");
    menuToggle.textContent = open ? "×" : "☰";
  }

  if (menuToggle && mainNav) {
    menuToggle.addEventListener("click", () => {
      setMenuState(!mainNav.classList.contains("open"));
    });

    $$("a", mainNav).forEach(link => {
      link.addEventListener("click", () => setMenuState(false));
    });

    document.addEventListener("click", event => {
      if (!mainNav.classList.contains("open")) return;
      if (mainNav.contains(event.target) || menuToggle.contains(event.target)) return;
      setMenuState(false);
    });

    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && mainNav.classList.contains("open")) {
        setMenuState(false);
        menuToggle.focus();
      }
    });
  }

  /* اشتراک‌گذاری صفحه */
  const shareData = {
    title: "جهان ناب",
    text: "به جهان ناب خوش آمدید؛ خانه داستان، شعر، تاریخ، فرهنگ و اندیشه.",
    url: window.location.href
  };

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (error) {}

    let textarea;

    try {
      textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.cssText = "position:fixed;top:-9999px;opacity:0;";
      document.body.appendChild(textarea);
      textarea.select();
      return document.execCommand("copy");
    } catch (error) {
      return false;
    } finally {
      if (textarea) textarea.remove();
    }
  }

  if (shareBtn) {
    shareBtn.addEventListener("click", async () => {
      if (navigator.share) {
        try {
          await navigator.share(shareData);
          return;
        } catch (error) {
          if (error && error.name === "AbortError") return;
        }
      }

      const copied = await copyText(shareData.url);

      showToast(
        copied
          ? "پیوند جهان ناب کپی شد."
          : "کپی پیوند انجام نشد؛ نشانی صفحه را از مرورگر کپی کنید."
      );
    });
  }

  /* نصب نسخه وب‌اپ */
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installPrompt = event;

    if (installSection) installSection.hidden = false;
  });

  if (installBtn) {
    installBtn.addEventListener("click", async () => {
      if (!installPrompt) {
        showToast("از منوی مرورگر گزینه افزودن به صفحه اصلی را انتخاب کنید.");
        return;
      }

      try {
        installPrompt.prompt();

        const choice = await installPrompt.userChoice;

        if (choice && choice.outcome === "accepted") {
          showToast("درخواست نصب پذیرفته شد.");
        } else {
          showToast("نصب انجام نشد؛ هر زمان خواستید دوباره امتحان کنید.");
        }
      } catch (error) {
        console.error("Install prompt error:", error);
        showToast("درخواست نصب با خطا روبه‌رو شد.");
      } finally {
        installPrompt = null;
        if (installSection) installSection.hidden = true;
      }
    });
  }

  window.addEventListener("appinstalled", () => {
    if (installSection) installSection.hidden = true;
    showToast("جهان ناب نصب شد.");
  });

  /* راه‌اندازی Service Worker */
  if ("serviceWorker" in navigator && window.isSecureContext) {
    window.addEventListener("load", async () => {
      try {
        await navigator.serviceWorker.register("./sw.js");
      } catch (error) {
        console.error("Service Worker registration error:", error);
      }
    });
  }

  /* مشخص‌کردن بخش فعال منو */
  const navLinks = $$("#mainNav a[href^='#']:not(.header-cta)");

  if (navLinks.length && "IntersectionObserver" in window) {
    const linkById = new Map(
      navLinks.map(link => [
        link.getAttribute("href").slice(1),
        link
      ])
    );

    const sections = [...linkById.keys()]
      .map(id => document.getElementById(id))
      .filter(Boolean);

    let activeLink = null;

    const navObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;

        const link = linkById.get(entry.target.id);
        if (!link || link === activeLink) return;

        if (activeLink) activeLink.classList.remove("active");

        link.classList.add("active");
        activeLink = link;
      });
    }, {
      rootMargin: "-45% 0px -50% 0px",
      threshold: 0
    });

    sections.forEach(section => navObserver.observe(section));
  }

  /* انیمیشن ملایم ورود بخش‌ها */
  if (!prefersReducedMotion && "IntersectionObserver" in window) {
    const targets = $$(".section-block, .channel-card, .category-card");

    const revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;

        entry.target.classList.add("is-visible");
        revealObserver.unobserve(entry.target);
      });
    }, { threshold: 0.12 });

    targets.forEach(element => {
      element.classList.add("reveal-ready");
      revealObserver.observe(element);
    });
  }
