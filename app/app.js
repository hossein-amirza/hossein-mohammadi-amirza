
/* ============================================================
   جهان ناب — منطق اصلی اپلیکیشن
   نسخه ۴.۰ — مدیریت کتابخانه آثار با IndexedDB
   ============================================================ */

(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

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
     پیام‌های کوتاه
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
    menuToggle.setAttribute(
      "aria-label",
      open ? "بستن منو" : "باز کردن منو"
    );
    menuToggle.textContent = open ? "×" : "☰";
  }

  function closeMenu() {
    setMenuState(false);
  }

  if (menuToggle && mainNav) {
    menuToggle.addEventListener("click", () => {
      setMenuState(!mainNav.classList.contains("open"));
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
      // استفاده از روش جایگزین
    }

    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.cssText = "position:fixed;top:-9999px;opacity:0;";
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand("copy");
      textarea.remove();
      return copied;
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
      showToast(
        copied
          ? "پیوند جهان ناب کپی شد."
          : "نشانی صفحه را از مرورگر کپی کنید."
      );
    });
  }

  /* ------------------------------------------------------------
     نصب اپلیکیشن
     ------------------------------------------------------------ */

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installPrompt = event;

    if (installSection) installSection.hidden = false;
  });

  if (installBtn) {
    installBtn.addEventListener("click", async () => {
      if (!installPrompt) {
        showToast("از گزینه افزودن به صفحه اصلی مرورگر استفاده کنید.");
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
     هایلایت بخش فعال منو
     ------------------------------------------------------------ */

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

    const spyObserver = new IntersectionObserver(entries => {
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

    sections.forEach(section => spyObserver.observe(section));
  }

  /* ------------------------------------------------------------
     انیمیشن ورود بخش‌ها
     ------------------------------------------------------------ */

  if (!prefersReducedMotion && "IntersectionObserver" in window) {
    const targets = $$(".section-block, .channel-card, .category-card");

    const revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;

        entry.target.classList.add("is-visible");
        revealObserver.unobserve(entry.target);
      });
    }, { threshold: 0.12 });

    targets.forEach(el => {
      el.classList.add("reveal-ready");
      revealObserver.observe(el);
    });
  }

  /* ------------------------------------------------------------
     کتابخانه آثار — پایگاه داده محلی
     ------------------------------------------------------------ */

  const DB_NAME = "JahanNabLibrary";
  const DB_VERSION = 1;
  const STORE_NAME = "works";

  const workForm = $("#workForm");
  const workList = $("#workList");
  const workSearch = $("#workSearch");
  const workTitle = $("#workTitle");
  const workCategory = $("#workCategory");
  const workDescription = $("#workDescription");
  const workFile = $("#workFile");
  const workStatus = $("#workStatus");

  let database = null;
  let allWorks = [];

  function openDatabase() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) {
        reject(new Error("مرورگر از IndexedDB پشتیبانی نمی‌کند."));
        return;
      }

      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = event => {
        const db = event.target.result;

        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, {
            keyPath: "id"
          });

          store.createIndex("createdAt", "createdAt", {
            unique: false
          });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  function databaseRequest(mode, action) {
    return new Promise((resolve, reject) => {
      if (!database) {
        reject(new Error("پایگاه داده آماده نیست."));
        return;
      }

      const transaction = database.transaction(STORE_NAME, mode);
      const store = transaction.objectStore(STORE_NAME);
      const request = action(store);

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  function getAllWorks() {
    return databaseRequest("readonly", store => store.getAll());
  }

  function saveWork(work) {
    return databaseRequest("readwrite", store => store.put(work));
  }

  function removeWork(id) {
    return databaseRequest("readwrite", store => store.delete(id));
  }

  function makeId() {
    if (window.crypto && crypto.randomUUID) {
      return crypto.randomUUID();
    }

    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function formatDate(timestamp) {
    try {
      return new Intl.DateTimeFormat("fa-IR", {
        year: "numeric",
        month: "long",
        day: "numeric"
      }).format(new Date(timestamp));
    } catch {
      return new Date(timestamp).toLocaleDateString();
    }
  }

  function createElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;

    return element;
  }

  /* ------------------------------------------------------------
     نمایش آثار
     ------------------------------------------------------------ */

  function renderWorks(query = "") {
    if (!workList) return;

    workList.replaceChildren();

    const normalizedQuery = query.trim().toLocaleLowerCase("fa");

    const filteredWorks = allWorks.filter(work => {
      const searchableText = [
        work.title,
        work.category,
        work.description,
        work.status
      ].join(" ").toLocaleLowerCase("fa");

      return searchableText.includes(normalizedQuery);
    });

    if (!filteredWorks.length) {
      const message = allWorks.length
        ? "اثری با این مشخصات پیدا نشد."
        : "هنوز اثری ثبت نشده است.";

      workList.append(
        createElement("p", "empty-library", message)
      );
      return;
    }

    filteredWorks.sort((a, b) => b.createdAt - a.createdAt);

    filteredWorks.forEach(work => {
      const card = createElement("article", "work-card");
      const content = createElement("div", "work-card-content");
      const title = createElement("h4", "work-card-title", work.title);
      const category = createElement(
        "span",
        "work-card-category",
        work.category
      );
      const description = createElement(
        "p",
        "work-card-description",
        work.description || "توضیحی برای این اثر ثبت نشده است."
      );
      const meta = createElement(
        "small",
        "work-card-date",
        `تاریخ ثبت: ${formatDate(work.createdAt)}`
      );

      const statusLabel = createElement(
        "span",
        `work-status status-${work.status === "منتشرشده" ? "published" :
          work.status === "آماده انتشار" ? "ready" : "draft"}`,
        work.status
      );

      content.append(title, category, description, meta, statusLabel);

      const actions = createElement("div", "work-card-actions");

      const statusSelect = document.createElement("select");
      statusSelect.className = "work-status-select";
      statusSelect.setAttribute("aria-label", `تغییر وضعیت ${work.title}`);

      [
        "پیش‌نویس",
        "آماده انتشار",
        "منتشرشده"
      ].forEach(status => {
        const option = document.createElement("option");
        option.value = status;
        option.textContent = status;
        option.selected = status === work.status;
        statusSelect.append(option);
      });

      statusSelect.addEventListener("change", async () => {
        try {
          work.status = statusSelect.value;
          await saveWork(work);
          await refreshWorks();
          showToast("وضعیت اثر تغییر کرد.");
        } catch (error) {
          console.error(error);
          showToast("تغییر وضعیت انجام نشد.");
        }
      });

      actions.append(statusSelect);

      if (work.fileBlob && work.fileName) {
        const downloadButton = createElement(
          "button",
          "work-download-btn",
          "دریافت فایل"
        );

        downloadButton.type = "button";

        downloadButton.addEventListener("click", () => {
          const url = URL.createObjectURL(work.fileBlob);
          const link = document.createElement("a");

          link.href = url;
          link.download = work.fileName;
          document.body.appendChild(link);
          link.click();
          link.remove();

          setTimeout(() => URL.revokeObjectURL(url), 1000);
        });

        actions.append(downloadButton);
      }

      const deleteButton = createElement(
        "button",
        "work-delete-btn",
        "حذف اثر"
      );

      deleteButton.type = "button";

      deleteButton.addEventListener("click", async () => {
        const confirmed = window.confirm(
          `آیا از حذف «${work.title}» مطمئن هستی؟`
        );

        if (!confirmed) return;

        try {
          await removeWork(work.id);
          await refreshWorks();
          showToast("اثر از کتابخانه حذف شد.");
        } catch (error) {
          console.error(error);
          showToast("حذف اثر انجام نشد.");
        }
      });

      actions.append(deleteButton);
      card.append(content, actions);
      workList.append(card);
    });
  }

  async function refreshWorks() {
    allWorks = await getAllWorks();
    renderWorks(workSearch ? workSearch.value : "");
  }

  /* ------------------------------------------------------------
     ثبت اثر جدید
     ------------------------------------------------------------ */

  if (workForm) {
    workForm.addEventListener("submit", async event => {
      event.preventDefault();

      if (!database) {
        showToast("پایگاه داده هنوز آماده نیست.");
        return;
      }

      const title = workTitle.value.trim();
      const category = workCategory.value;
      const description = workDescription.value.trim();
      const status = workStatus.value;
      const selectedFile = workFile.files[0] || null;

      if (!title || !category) {
        showToast("عنوان و دسته‌بندی اثر را وارد کن.");
        return;
      }

      if (selectedFile && selectedFile.size > 15 * 1024 * 1024) {
        showToast("حجم فایل نباید بیشتر از ۱۵ مگابایت باشد.");
        return;
      }

      const work = {
        id: makeId(),
        title,
        category,
        description,
        status,
        fileName: selectedFile ? selectedFile.name : "",
        fileType: selectedFile ? selectedFile.type : "",
        fileBlob: selectedFile,
        createdAt: Date.now()
      };

      const submitButton = $('button[type="submit"]', workForm);
      if (submitButton) submitButton.disabled = true;

      try {
        await saveWork(work);
        await refreshWorks();
        workForm.reset();
        showToast("اثر با موفقیت در کتابخانه ثبت شد.");
      } catch (error) {
        console.error("Saving work failed:", error);
        showToast("ذخیره انجام نشد؛ ممکن است فضای ذخیره‌سازی کافی نباشد.");
      } finally {
        if (submitButton) submitButton.disabled = false;
      }
    });
  }

  if (workSearch) {
    workSearch.addEventListener("input", () => {
      renderWorks(workSearch.value);
    });
  }

  /* ------------------------------------------------------------
     راه‌اندازی کتابخانه
     ------------------------------------------------------------ */

  async function initializeLibrary() {
    if (!workForm || !workList) return;

    try {
      database = await openDatabase();
      await refreshWorks();
    } catch (error) {
      console.error("Library initialization failed:", error);
      workList.replaceChildren(
        createElement(
          "p",
          "empty-library",
          "ذخیره‌سازی در این مرورگر در دسترس نیست. لطفاً از مرورگر به‌روز استفاده کن."
        )
      );
      showToast("راه‌اندازی کتابخانه با مشکل روبه‌رو شد.");
    }
  }

  initializeLibrary();

  /* ------------------------------------------------------------
     بازگشت به بالای صفحه
     ------------------------------------------------------------ */

  if (backToTop) {
    const toggleBackToTop = () => {
      backToTop.hidden = window.scrollY < 400;
    };

    window.addEventListener("scroll", toggleBackToTop, {
      passive: true
    });

    toggleBackToTop();

    backToTop.addEventListener("click", () => {
      window.scrollTo({
        top: 0,
        behavior: prefersReducedMotion ? "auto" : "smooth"
      });
    });
  }

  /* ------------------------------------------------------------
     سال جاری
     ------------------------------------------------------------ */

  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }

})();
/* =========================================
   JAHAN NAB - WORK LIBRARY
   Local storage with IndexedDB
========================================= */

(() => {
  "use strict";

  const form = document.getElementById("workForm");
  const list = document.getElementById("workList");
  const search = document.getElementById("workSearch");

  if (!form || !list) return;

  const DB_NAME = "JahanNabLibrary";
  const STORE_NAME = "works";
  let db;

  function openDatabase() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);

      request.onupgradeneeded = () => {
        const database = request.result;

        if (!database.objectStoreNames.contains(STORE_NAME)) {
          database.createObjectStore(STORE_NAME, {
            keyPath: "id",
            autoIncrement: true
          });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  function showMessage(message) {
    const toast = document.getElementById("toast");

    if (toast) {
      toast.textContent = message;
      toast.classList.add("show");

      setTimeout(() => {
        toast.classList.remove("show");
      }, 3000);
    } else {
      alert(message);
    }
  }

  function getAllWorks() {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).getAll();

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  function saveWork(work) {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readwrite");
      const request = transaction.objectStore(STORE_NAME).add(work);

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  function deleteWork(id) {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readwrite");
      const request = transaction.objectStore(STORE_NAME).delete(id);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  function createElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;

    return element;
  }

  async function renderWorks() {
    const works = await getAllWorks();
    const keyword = (search?.value || "").trim().toLowerCase();

    list.replaceChildren();

    const filtered = works.filter(work => {
      const searchable = [
        work.title,
        work.category,
        work.description,
        work.status
      ].join(" ").toLowerCase();

      return searchable.includes(keyword);
    });

    if (!filtered.length) {
      list.appendChild(
        createElement(
          "p",
          "empty-library",
          works.length
            ? "اثری با این عبارت پیدا نشد."
            : "هنوز اثری در کتابخانه ثبت نشده است."
        )
      );
      return;
    }

    filtered.sort((a, b) => b.createdAt - a.createdAt);

    filtered.forEach(work => {
      const card = createElement("article", "work-item");
      const heading = createElement("h3", "work-item-title", work.title);
      const category = createElement("p", "work-item-category", "دسته: " + work.category);
      const status = createElement("p", "work-item-status", "وضعیت: " + work.status);
      const description = createElement("p", "work-item-description", work.description || "بدون توضیحات");

      card.append(heading, category, status, description);

      if (work.file) {
        const download = createElement("a", "work-download", "دریافت فایل اثر");
        const fileUrl = URL.createObjectURL(work.file);

        download.href = fileUrl;
        download.download = work.fileName || "work-file";
        download.addEventListener("click", () => {
          setTimeout(() => URL.revokeObjectURL(fileUrl), 60000);
        });

        card.appendChild(download);
      }

      const removeButton = createElement("button", "work-delete", "حذف اثر");
      removeButton.type = "button";

      removeButton.addEventListener("click", async () => {
        if (!confirm("آیا از حذف این اثر مطمئن هستی؟")) return;

        try {
          await deleteWork(work.id);
          await renderWorks();
          showMessage("اثر از کتابخانه این مرورگر حذف شد.");
        } catch {
          showMessage("حذف اثر انجام نشد.");
        }
      });

      card.appendChild(removeButton);
      list.appendChild(card);
    });
  }

  async function initialize() {
    try {
      db = await openDatabase();
      await renderWorks();
    } catch (error) {
      console.error("Jahan Nab database error:", error);
      showMessage("ذخیره‌سازی کتابخانه در این مرورگر فعال نشد.");
    }
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();

    if (!db) {
      showMessage("پایگاه داده هنوز آماده نیست.");
      return;
    }

    const title = document.getElementById("workTitle")?.value.trim();
    const category = document.getElementById("workCategory")?.value;
    const description = document.getElementById("workDescription")?.value.trim();
    const fileInput = document.getElementById("workFile");
    const status = document.getElementById("workStatus")?.value;
    const file = fileInput?.files?.[0];

    if (!title || !category || !status) {
      showMessage("لطفاً عنوان، دسته‌بندی و وضعیت اثر را وارد کن.");
      return;
    }

    if (file && file.size > 20 * 1024 * 1024) {
      showMessage("حجم فایل نباید بیشتر از ۲۰ مگابایت باشد.");
      return;
    }

    const work = {
      title,
      category,
      description,
      status,
      file: file || null,
      fileName: file?.name || "",
      createdAt: Date.now()
    };

    try {
      await saveWork(work);
      form.reset();
      await renderWorks();
      showMessage("اثر با موفقیت در کتابخانه این مرورگر ثبت شد.");
    } catch (error) {
      console.error("Save error:", error);
      showMessage("ذخیره اثر انجام نشد. فضای ذخیره‌سازی را بررسی کن.");
    }
  });

  search?.addEventListener("input", renderWorks);

  initialize();
})();

