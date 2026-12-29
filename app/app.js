
/* =====================================================
   جهان ناب | فایل اصلی اپلیکیشن
   نسخه ۳ — پایدارتر و سازگار با صفحه فعلی
   ===================================================== */

(() => {
  "use strict";

  /* ابزارهای DOM */
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  /* عناصر صفحه */
  const menuToggle = $("#menuToggle");
  const mainNav = $("#mainNav");
  const shareBtn = $("#shareBtn");
  const toastEl = $("#toast");
  const installSection = $("#installSection");
  const installBtn = $("#installBtn");
  const iosInstallHint = $("#iosInstallHint");
  const iosHintClose = $("#iosHintClose");

  const workForm = $("#workForm");
  const workIdInput = $("#workId");
  const workTitle = $("#workTitle");
  const workCategory = $("#workCategory");
  const workDescription = $("#workDescription");
  const workFile = $("#workFile");
  const workStatus = $("#workStatus");
  const workSubmitBtn = $("#workSubmitBtn");
  const workCancelBtn = $("#workCancelBtn");

  const workSearch = $("#workSearch");
  const filterCategory = $("#filterCategory");
  const filterStatus = $("#filterStatus");
  const sortBy = $("#sortBy");
  const workList = $("#workList");

  const exportBtn = $("#exportBtn");
  const importBtn = $("#importBtn");
  const importFile = $("#importFile");

  const confirmDialog = $("#confirmDialog");
  const confirmMessage = $("#confirmMessage");

  const backToTop = $("#backToTop");
  const yearElement = $("#year");

  /* ثابت‌ها */
  const DB_NAME = "JahanNabLibrary";
  const DB_VERSION = 2;
  const STORE_NAME = "works";
  const MAX_FILE_SIZE = 15 * 1024 * 1024;
  const SEARCH_DEBOUNCE = 250;

  const STATUS_VALUES = [
    "پیش‌نویس",
    "آماده انتشار",
    "منتشرشده"
  ];

  const CATEGORY_VALUES = [
    "کتاب و رمان",
    "داستان و شعر",
    "پژوهش تاریخی",
    "فیلمنامه و نمایش"
  ];

  const ALLOWED_EXTENSIONS = ["pdf", "doc", "docx", "txt"];

  const ALLOWED_MIMES = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "text/plain"
  ];

  const dateFormatter = new Intl.DateTimeFormat("fa-IR", {
    year: "numeric",
    month: "long",
    day: "numeric"
  });

  /* وضعیت برنامه */
  const state = {
    works: null,
    editingId: null,
    searchTerm: "",
    filterCategory: "",
    filterStatus: "",
    sortBy: "newest",
    lastDeleted: null,
    db: null,
    dbPromise: null,
    saveInProgress: false
  };

  /* مدیریت خطا */
  function reportError(context, error, userMessage) {
    console.error(`[${context}]`, error);
    if (userMessage) showToast(userMessage);
  }

  /* پیام‌های کوتاه */
  let toastTimer = null;

  function showToast(message, options = {}) {
    if (!toastEl) return;

    const {
      duration = 3000,
      actionLabel = null,
      onAction = null
    } = options;

    toastEl.replaceChildren();
    toastEl.classList.add("show");

    const text = document.createElement("span");
    text.textContent = message;
    toastEl.appendChild(text);

    if (actionLabel && typeof onAction === "function") {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "toast-action";
      button.textContent = actionLabel;

      button.addEventListener("click", async () => {
        toastEl.classList.remove("show");
        window.clearTimeout(toastTimer);
        await onAction();
      });

      toastEl.appendChild(button);
    }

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
    menuToggle.setAttribute(
      "aria-label",
      open ? "بستن منو" : "باز کردن منو"
    );
    menuToggle.textContent = open ? "×" : "☰";
  }

  if (menuToggle && mainNav) {
    menuToggle.addEventListener("click", () => {
      setMenuState(!mainNav.classList.contains("open"));
    });

    $$("#mainNav a").forEach(link => {
      link.addEventListener("click", () => setMenuState(false));
    });

    document.addEventListener("click", event => {
      if (!mainNav.classList.contains("open")) return;

      if (
        mainNav.contains(event.target) ||
        menuToggle.contains(event.target)
      ) {
        return;
      }

      setMenuState(false);
    });

    document.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        setMenuState(false);
      }
    });
  }

  /* اشتراک‌گذاری */
  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (error) {
      console.warn("Clipboard API unavailable:", error);
    }

    let textarea;

    try {
      textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.top = "-9999px";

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
      const shareData = {
        title: "جهان ناب",
        text: "به جهان ناب خوش آمدید؛ خانه داستان، شعر، تاریخ، فرهنگ و اندیشه.",
        url: window.location.href
      };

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
          : "کپی انجام نشد؛ نشانی صفحه را از مرورگر کپی کنید."
      );
    });
  }

  /* نصب اپلیکیشن */
  let installPrompt = null;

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
        showToast(
          "از منوی مرورگر گزینه افزودن به صفحه اصلی را انتخاب کنید."
        );
        return;
      }

      try {
        installPrompt.prompt();

        const choice = await installPrompt.userChoice;

        showToast(
          choice && choice.outcome === "accepted"
            ? "درخواست نصب پذیرفته شد."
            : "نصب انجام نشد؛ هر زمان خواستید دوباره امتحان کنید."
        );
      } catch (error) {
        reportError(
          "install",
          error,
          "درخواست نصب با خطا روبه‌رو شد."
        );
      } finally {
        installPrompt = null;

        if (installSection) {
          installSection.hidden = true;
        }
      }
    });
  }

  window.addEventListener("appinstalled", () => {
    if (installSection) installSection.hidden = true;
    showToast("جهان ناب نصب شد.");
  });

  /* راهنمای نصب iOS */
  function isIOS() {
    return (
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (
        navigator.platform === "MacIntel" &&
        navigator.maxTouchPoints > 1
      )
    );
  }

  function isStandalone() {
    return (
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true
    );
  }

  if (iosInstallHint && isIOS() && !isStandalone()) {
    let dismissed = false;

    try {
      dismissed = localStorage.getItem("iosHintDismissed") === "1";
    } catch (error) {
      console.warn("Local storage unavailable:", error);
    }

    if (!dismissed) {
      iosInstallHint.hidden = false;
    }
  }

  if (iosHintClose) {
    iosHintClose.addEventListener("click", () => {
      if (iosInstallHint) iosInstallHint.hidden = true;

      try {
        localStorage.setItem("iosHintDismissed", "1");
      } catch (error) {
        console.warn("Could not save iOS hint preference:", error);
      }
    });
  }

  /* راه‌اندازی Service Worker */
  if ("serviceWorker" in navigator && window.isSecureContext) {
    window.addEventListener("load", async () => {
      try {
        await navigator.serviceWorker.register("./sw.js");
      } catch (error) {
        reportError("serviceWorker", error);
      }
    });
  }

  /* مشخص‌کردن بخش فعال منو */
  const navLinks = $$("#mainNav a[href^='#']");

  if (navLinks.length && "IntersectionObserver" in window) {
    const linkMap = new Map();

    navLinks.forEach(link => {
      const id = link.getAttribute("href").slice(1);
      linkMap.set(id, link);
    });

    const sections = [...linkMap.keys()]
      .map(id => document.getElementById(id))
      .filter(Boolean);

    const navObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;

        navLinks.forEach(link => {
          link.classList.remove("active");
        });

        const activeLink = linkMap.get(entry.target.id);

        if (activeLink) {
          activeLink.classList.add("active");
        }
      });
    }, {
      rootMargin: "-40% 0px -50% 0px"
    });

    sections.forEach(section => {
      navObserver.observe(section);
    });
  }

  /* انیمیشن ورود بخش‌ها */
  const reduceMotion =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (!reduceMotion && "IntersectionObserver" in window) {
    const targets = $$(".section-block, .channel-card, .category-card");

    const revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;

        entry.target.classList.add("is-visible");
        revealObserver.unobserve(entry.target);
      });
    }, {
      threshold: 0.12
    });

    targets.forEach(element => {
      element.classList.add("reveal-ready");
      revealObserver.observe(element);
    });
  }
