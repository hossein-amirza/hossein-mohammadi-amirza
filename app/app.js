(() => {
  "use strict";

  /* =====================================================
     HOJREH — APPLICATION CORE
     Product of Jahan Nab
     Compatible with existing hojreh_data_v1 storage
     ===================================================== */

  const CONFIG = Object.freeze({
    DB_KEY: "hojreh_data_v1",
    ICON_PATH: "./icon.png",
    MAX_BACKUP_SIZE: 2 * 1024 * 1024,
    MAX_BOOTHS: 10000,
    MAX_LISTINGS: 50000,
    SEARCH_DEBOUNCE_MS: 180,
    TOAST_DURATION_MS: 3500,
    MOBILE_BREAKPOINT: 760,
    MAX_OWNER_LENGTH: 80,
    MAX_BOOTH_NAME_LENGTH: 100,
    MAX_BOOTH_BIO_LENGTH: 500,
    MAX_PHONE_LENGTH: 20,
    MAX_LISTING_TITLE_LENGTH: 140,
    MAX_LISTING_DESCRIPTION_LENGTH: 1200
  });

  const $ = (id) => document.getElementById(id);

  const elements = {
    menuToggle: $("menuToggle"),
    mainNav: $("mainNav"),

    boothForm: $("boothForm"),
    listingForm: $("listingForm"),

    ownerName: $("ownerName"),
    boothName: $("boothName"),
    boothKind: $("boothKind"),
    boothBio: $("boothBio"),
    boothPhone: $("boothPhone"),

    listingBooth: $("listingBooth"),
    listingTitle: $("listingTitle"),
    listingType: $("listingType"),
    listingCategory: $("listingCategory"),
    listingDescription: $("listingDescription"),
    listingPrice: $("listingPrice"),
    listingMode: $("listingMode"),

    marketSearch: $("marketSearch"),
    marketType: $("marketType"),
    marketCategory: $("marketCategory"),
    marketGrid: $("marketGrid"),
    marketStatus: $("marketStatus"),

    boothGrid: $("boothGrid"),
    boothStatus: $("boothStatus"),

    myListings: $("myListings"),
    myListingsStatus: $("myListingsStatus"),

    membershipState: $("membershipState"),
    demoMembershipBtn: $("demoMembershipBtn"),

    exportBtn: $("exportBtn"),
    importBtn: $("importBtn"),
    importFile: $("importFile"),

    toast: $("toast")
  };

  let data;
  let toastTimer = null;
  let searchTimer = null;
  let previousFocus = null;
  let previousBodyOverflow = "";

  /* =====================================================
     DATA MODEL
     ===================================================== */

  function emptyData() {
    return {
      booths: [],
      listings: [],
      membership: {
        demoActive: false,
        demoActivatedAt: null
      }
    };
  }

  function isPlainObject(value) {
    return (
      value !== null &&
      typeof value === "object" &&
      !Array.isArray(value)
    );
  }

  function toSafeString(value, maxLength = 2000) {
    if (value === null || value === undefined) {
      return "";
    }

    if (
      typeof value !== "string" &&
      typeof value !== "number" &&
      typeof value !== "boolean"
    ) {
      return "";
    }

    return String(value).trim().slice(0, maxLength);
  }

  function makeId() {
    if (
      window.crypto &&
      typeof window.crypto.randomUUID === "function"
    ) {
      return window.crypto.randomUUID();
    }

    return (
      Date.now().toString(36) +
      Math.random().toString(36).slice(2, 12)
    );
  }

  function uniqueId(candidate, usedIds) {
    let id = toSafeString(candidate, 100);

    if (!id || usedIds.has(id)) {
      do {
        id = makeId();
      } while (usedIds.has(id));
    }

    usedIds.add(id);
    return id;
  }

  function normalizeDigits(value) {
    return String(value ?? "")
      .replace(/[۰-۹]/g, (digit) =>
        String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))
      )
      .replace(/[٠-٩]/g, (digit) =>
        String("٠١٢٣٤٥٦٧٨٩".indexOf(digit))
      );
  }

  function normalizeSearch(value) {
    return normalizeDigits(value)
      .toLowerCase()
      .replace(/ي/g, "ی")
      .replace(/ك/g, "ک")
      .replace(/[ۀة]/g, "ه")
      .replace(/\u200c/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function normalizePhone(value) {
    return normalizeDigits(value)
      .replace(/[۰-۹٠-٩]/g, (digit) =>
        normalizeDigits(digit)
      )
      .trim();
  }

  function normalizePrice(value) {
    const raw = normalizeDigits(value)
      .replace(/[٬,،\s]/g, "")
      .trim();

    if (!raw) return "";

    if (normalizeSearch(raw) === "توافقی") {
      return "توافقی";
    }

    if (!/^\d+(\.\d{1,2})?$/.test(raw)) {
      return "";
    }

    const number = Number(raw);

    if (!Number.isFinite(number) || number < 0) {
      return "";
    }

    return raw;
  }

  function normalizeData(source) {
    if (!isPlainObject(source)) {
      return emptyData();
    }

    const rawBooths = Array.isArray(source.booths)
      ? source.booths.slice(0, CONFIG.MAX_BOOTHS)
      : [];

    const rawListings = Array.isArray(source.listings)
      ? source.listings.slice(0, CONFIG.MAX_LISTINGS)
      : [];

    const rawMembership = isPlainObject(source.membership)
      ? source.membership
      : {};

    const usedBoothIds = new Set();

    const booths = rawBooths
      .filter(isPlainObject)
      .map((booth) => ({
        id: uniqueId(booth.id, usedBoothIds),
        owner: toSafeString(
          booth.owner,
          CONFIG.MAX_OWNER_LENGTH
        ),
        name: toSafeString(
          booth.name,
          CONFIG.MAX_BOOTH_NAME_LENGTH
        ),
        kind: toSafeString(booth.kind, 80) || "کسب‌وکار",
        bio: toSafeString(
          booth.bio,
          CONFIG.MAX_BOOTH_BIO_LENGTH
        ),
        phone: normalizePhone(
          toSafeString(booth.phone, CONFIG.MAX_PHONE_LENGTH)
        ),
        createdAt: toSafeString(booth.createdAt, 50)
      }));

    const usedListingIds = new Set();

    const listings = rawListings
      .filter(isPlainObject)
      .map((listing) => ({
        id: uniqueId(listing.id, usedListingIds),
        boothId: toSafeString(listing.boothId, 100),
        title: toSafeString(
          listing.title,
          CONFIG.MAX_LISTING_TITLE_LENGTH
        ),
        type: toSafeString(listing.type, 80) || "محصول",
        category: toSafeString(listing.category, 100) || "سایر",
        description: toSafeString(
          listing.description,
          CONFIG.MAX_LISTING_DESCRIPTION_LENGTH
        ),
        price: toSafeString(listing.price, 60),
        mode: toSafeString(listing.mode, 80) || "هر دو",
        createdAt: toSafeString(listing.createdAt, 50)
      }));

    return {
      booths,
      listings,
      membership: {
        demoActive: rawMembership.demoActive === true,
        demoActivatedAt:
          typeof rawMembership.demoActivatedAt === "string"
            ? rawMembership.demoActivatedAt.slice(0, 50)
            : null
      }
    };
  }

  /* =====================================================
     STORAGE
     ===================================================== */

  function loadData() {
    try {
      const raw = localStorage.getItem(CONFIG.DB_KEY);

      if (!raw) {
        return emptyData();
      }

      return normalizeData(JSON.parse(raw));

    } catch (error) {
      console.error("خطا در خواندن اطلاعات حجره:", error);
      return emptyData();
    }
  }

  data = loadData();

  function saveData(nextData) {
    try {
      const normalized = normalizeData(nextData);
      const serialized = JSON.stringify(normalized);

      localStorage.setItem(CONFIG.DB_KEY, serialized);

      data = normalized;
      return true;

    } catch (error) {
      console.error("خطا در ذخیره اطلاعات حجره:", error);

      showToast(
        "ذخیره اطلاعات انجام نشد. فضای ذخیره‌سازی مرورگر را بررسی کنید."
      );

      return false;
    }
  }

  function handleStorageChange(event) {
    if (event.key !== CONFIG.DB_KEY) return;

    if (!event.newValue) {
      data = emptyData();
    } else {
      try {
        data = normalizeData(JSON.parse(event.newValue));
      } catch (error) {
        console.error("اطلاعات تب دیگر قابل خواندن نیست:", error);
        return;
      }
    }

    renderAll();
    showToast("اطلاعات از تب دیگر به‌روزرسانی شد.");
  }

  /* =====================================================
     GENERAL UTILITIES
     ===================================================== */

  function debounce(fn, delay = CONFIG.SEARCH_DEBOUNCE_MS) {
    return (...args) => {
      window.clearTimeout(searchTimer);

      searchTimer = window.setTimeout(() => {
        fn(...args);
      }, delay);
    };
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);
  }

  function buildBoothMap() {
    return new Map(
      data.booths.map((booth) => [booth.id, booth.name])
    );
  }

  function getBoothName(boothId, boothMap = buildBoothMap()) {
    return boothMap.get(boothId) || "حجره حذف‌شده";
  }

  function setStatus(element, message) {
    if (element) {
      element.textContent = message;
    }
  }

  function setBusy(element, busy) {
    if (element) {
      element.setAttribute("aria-busy", String(busy));
    }
  }

  function setButtonBusy(button, busy) {
    if (!button) return;

    button.disabled = busy;
    button.setAttribute("aria-busy", String(busy));
  }

  function formatPrice(price) {
    const raw = normalizeDigits(price)
      .replace(/[٬,،\s]/g, "")
      .trim();

    if (!raw || normalizeSearch(raw) === "توافقی") {
      return "توافقی";
    }

    if (!/^\d+(\.\d{1,2})?$/.test(raw)) {
      return escapeHTML(price);
    }

    const number = Number(raw);

    if (!Number.isFinite(number)) {
      return escapeHTML(price);
    }

    if (number === 0) {
      return "رایگان";
    }

    return (
      new Intl.NumberFormat("fa-IR", {
        maximumFractionDigits: 2
      }).format(number) + " تومان"
    );
  }

  function isValidPhone(phone) {
    if (!phone) return true;

    return /^[0-9۰-۹٠-٩+\-\s()]{7,20}$/.test(phone);
  }

  function isValidPrice(price) {
    if (!price) return true;

    const normalized = normalizePrice(price);

    return normalized !== "";
  }

  /* =====================================================
     NOTIFICATIONS
     ===================================================== */

  function showToast(message, duration = CONFIG.TOAST_DURATION_MS) {
    if (!elements.toast) return;

    elements.toast.textContent = message;
    elements.toast.classList.add("show");

    window.clearTimeout(toastTimer);

    toastTimer = window.setTimeout(() => {
      elements.toast.classList.remove("show");
    }, duration);
  }

  /* =====================================================
     BOOTHS
     ===================================================== */

  function renderBooths() {
    const grid = elements.boothGrid;

    if (!grid) {
      renderBoothOptions();
      return;
    }

    setBusy(grid, true);

    if (!data.booths.length) {
      grid.innerHTML = `
        <div class="empty">
          <span class="empty-icon" aria-hidden="true">◇</span>
          <p>هنوز حجره‌ای ثبت نشده است.</p>
        </div>
      `;
    } else {
      grid.innerHTML = data.booths.map((booth) => `
        <article class="booth-card">
          <span class="card-tag">
            ${escapeHTML(booth.kind)}
          </span>

          <h3>${escapeHTML(booth.name)}</h3>

          <p>
            ${escapeHTML(
              booth.bio || "معرفی این حجره هنوز تکمیل نشده است."
            )}
          </p>

          <small>${escapeHTML(booth.owner)}</small>
        </article>
      `).join("");
    }

    setBusy(grid, false);

    setStatus(
      elements.boothStatus,
      `${data.booths.length} حجره ثبت شده است.`
    );

    renderBoothOptions();
  }

  function renderBoothOptions() {
    const select = elements.listingBooth;

    if (!select) return;

    const current = select.value;

    select.innerHTML = `
      <option value="">انتخاب حجره</option>
      ${data.booths.map((booth) => `
        <option value="${escapeHTML(booth.id)}">
          ${escapeHTML(booth.name)}
        </option>
      `).join("")}
    `;

    if (data.booths.some((booth) => booth.id === current)) {
      select.value = current;
    }
  }

  function handleBoothSubmit(event) {
    event.preventDefault();

    const form = event.currentTarget;
    const submitButton = form.querySelector('button[type="submit"]');

    const owner = elements.ownerName?.value.trim() || "";
    const name = elements.boothName?.value.trim() || "";
    const kind = elements.boothKind?.value || "";
    const bio = elements.boothBio?.value.trim() || "";
    const phone = normalizePhone(elements.boothPhone?.value || "");

    if (!owner || !name || !kind) {
      showToast("نام صاحب حساب، نام حجره و نوع فعالیت ضروری است.");
      return;
    }

    if (
      owner.length > CONFIG.MAX_OWNER_LENGTH ||
      name.length > CONFIG.MAX_BOOTH_NAME_LENGTH ||
      bio.length > CONFIG.MAX_BOOTH_BIO_LENGTH ||
      phone.length > CONFIG.MAX_PHONE_LENGTH
    ) {
      showToast("طول یکی از اطلاعات واردشده بیش از حد مجاز است.");
      return;
    }

    if (data.booths.some(
      (booth) => normalizeSearch(booth.name) === normalizeSearch(name)
    )) {
      showToast("حجره‌ای با این نام قبلاً ثبت شده است.");
      return;
    }

    if (!isValidPhone(phone)) {
      showToast("شماره تلفن معتبر نیست.");
      return;
    }

    if (data.booths.length >= CONFIG.MAX_BOOTHS) {
      showToast("تعداد حجره‌های قابل ثبت به سقف مجاز رسیده است.");
      return;
    }

    setButtonBusy(submitButton, true);

    const booth = {
      id: makeId(),
      owner,
      name,
      kind,
      bio,
      phone,
      createdAt: new Date().toISOString()
    };

    const saved = saveData({
      ...data,
      booths: [...data.booths, booth]
    });

    if (!saved) {
      setButtonBusy(submitButton, false);
      return;
    }

    form.reset();

    renderBooths();
    setButtonBusy(submitButton, false);
    showToast("حجره با موفقیت ثبت شد.");
  }

  /* =====================================================
     MARKET
     ===================================================== */

  function renderMarket() {
    const grid = elements.marketGrid;

    if (!grid) return;

    setBusy(grid, true);

    const search = normalizeSearch(
      elements.marketSearch?.value || ""
    );

    const type = elements.marketType?.value || "";
    const category = elements.marketCategory?.value || "";

    const boothMap = buildBoothMap();

    const filtered = data.listings.filter((listing) => {
      const boothName = getBoothName(listing.boothId, boothMap);

      const searchable = normalizeSearch([
        listing.title,
        listing.description,
        listing.category,
        listing.type,
        boothName
      ].join(" "));

      return (
        (!search || searchable.includes(search)) &&
        (!type || listing.type === type) &&
        (!category || listing.category === category)
      );
    });

    if (!filtered.length) {
      grid.innerHTML = `
        <div class="empty">
          <span class="empty-icon" aria-hidden="true">◇</span>
          <p>
            ${data.listings.length
              ? "موردی با این مشخصات پیدا نشد."
              : "هنوز محصول یا خدمتی ثبت نشده است."}
          </p>
        </div>
      `;
    } else {
      grid.innerHTML = filtered.map((listing) => `
        <article class="market-card">

          <span class="card-tag">
            ${escapeHTML(listing.type)}
          </span>

          <h3>${escapeHTML(listing.title)}</h3>

          <p>
            ${escapeHTML(
              listing.description || "توضیحاتی برای این آگهی ثبت نشده است."
            )}
          </p>

          <small>
            ${escapeHTML(getBoothName(listing.boothId, boothMap))}
          </small>

          <p>${escapeHTML(listing.category)}</p>

          <div class="card-price">
            ${formatPrice(listing.price)}
          </div>

          <div class="card-actions">
            <span class="status-pill">
              ${escapeHTML(listing.mode)}
            </span>
          </div>

        </article>
      `).join("");
    }

    setBusy(grid, false);

    setStatus(
      elements.marketStatus,
      `${filtered.length} آگهی در بازار نمایش داده می‌شود.`
    );
  }

  /* =====================================================
     MY LISTINGS
     ===================================================== */

  function renderMyListings() {
    const container = elements.myListings;

    if (!container) return;

    setBusy(container, true);

    if (!data.listings.length) {
      container.innerHTML = `
        <div class="empty">
          <span class="empty-icon" aria-hidden="true">◇</span>
          <p>هنوز آگهی‌ای ثبت نکرده‌اید.</p>
        </div>
      `;
    } else {
      const boothMap = buildBoothMap();

      container.innerHTML = data.listings.map((listing) => `
        <article class="my-listing">

          <div>
            <strong>${escapeHTML(listing.title)}</strong>

            <p>
              ${escapeHTML(getBoothName(listing.boothId, boothMap))}
            </p>

            <small>
              ${escapeHTML(listing.type)}
              |
              ${escapeHTML(listing.category)}
            </small>
          </div>

          <button
            class="danger-btn"
            type="button"
            data-delete-listing="${escapeHTML(listing.id)}"
            aria-label="حذف آگهی ${escapeHTML(listing.title)}"
          >
            حذف
          </button>

        </article>
      `).join("");
    }

    setBusy(container, false);

    setStatus(
      elements.myListingsStatus,
      `${data.listings.length} آگهی ثبت شده است.`
    );
  }

  function handleListingSubmit(event) {
    event.preventDefault();

    const form = event.currentTarget;
    const submitButton = form.querySelector('button[type="submit"]');

    const boothId = elements.listingBooth?.value || "";
    const title = elements.listingTitle?.value.trim() || "";
    const type = elements.listingType?.value || "";
    const category = elements.listingCategory?.value || "";
    const description =
      elements.listingDescription?.value.trim() || "";
    const rawPrice = elements.listingPrice?.value.trim() || "";
    const mode = elements.listingMode?.value || "";

    if (!boothId || !title || !type || !category || !mode) {
      showToast("لطفاً اطلاعات ضروری آگهی را کامل کنید.");
      return;
    }

    if (!data.booths.some((booth) => booth.id === boothId)) {
      showToast("حجره انتخاب‌شده معتبر نیست.");
      return;
    }

    if (
      title.length > CONFIG.MAX_LISTING_TITLE_LENGTH ||
      description.length > CONFIG.MAX_LISTING_DESCRIPTION_LENGTH
    ) {
      showToast("عنوان یا توضیحات بیش از حد مجاز است.");
      return;
    }

    if (!isValidPrice(rawPrice)) {
      showToast("قیمت را به‌صورت عدد یا عبارت توافقی وارد کنید.");
      return;
    }

    if (data.listings.length >= CONFIG.MAX_LISTINGS) {
      showToast("تعداد آگهی‌های قابل ثبت به سقف مجاز رسیده است.");
      return;
    }

    setButtonBusy(submitButton, true);

    const listing = {
      id: makeId(),
      boothId,
      title,
      type,
      category,
      description,
      price: normalizePrice(rawPrice),
      mode,
      createdAt: new Date().toISOString()
    };

    const saved = saveData({
      ...data,
      listings: [...data.listings, listing]
    });

    if (!saved) {
      setButtonBusy(submitButton, false);
      return;
    }

    form.reset();

    if (elements.listingBooth) {
      elements.listingBooth.value = boothId;
    }

    renderMarket();
    renderMyListings();

    setButtonBusy(submitButton, false);
    showToast("آگهی با موفقیت ثبت شد.");
  }

  function deleteListing(id) {
    const listing = data.listings.find(
      (item) => item.id === id
    );

    if (!listing) return;

    const accepted = window.confirm(
      `آگهی «${listing.title}» حذف شود؟`
    );

    if (!accepted) return;

    const saved = saveData({
      ...data,
      listings: data.listings.filter(
        (item) => item.id !== id
      )
    });

    if (!saved) return;

    renderMarket();
    renderMyListings();
    showToast("آگهی حذف شد.");
  }

  /* =====================================================
     MEMBERSHIP
     ===================================================== */

  function renderMembership() {
    const state = elements.membershipState;

    if (!state) return;

    if (data.membership.demoActive) {
      state.textContent =
        "عضویت تجاری آزمایشی فعال است؛ پرداخت واقعی انجام نشده است.";
    } else {
      state.textContent =
        "عضویت پایه؛ دسترسی تجاری فعال نیست.";
    }
  }

  function activateDemoMembership() {
    const accepted = window.confirm(
      "این فقط یک آزمایش نمایشی است؛ هیچ پرداختی انجام نمی‌شود و دسترسی تجاری واقعی ایجاد نمی‌کند. ادامه می‌دهید؟"
    );

    if (!accepted) return;

    const saved = saveData({
      ...data,
      membership: {
        demoActive: true,
        demoActivatedAt: new Date().toISOString()
      }
    });

    if (!saved) return;

    renderMembership();

    showToast(
      "وضعیت آزمایشی فعال شد؛ پرداخت واقعی انجام نشده است."
    );
  }

  /* =====================================================
     BACKUP EXPORT
     ===================================================== */

  function exportData() {
    try {
      const backup = {
        ...data,
        backupVersion: 1,
        exportedAt: new Date().toISOString()
      };

      const content = JSON.stringify(backup, null, 2);

      const blob = new Blob([content], {
        type: "application/json;charset=utf-8"
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      const date = new Date().toISOString().slice(0, 10);

      link.href = url;
      link.download = `hojreh-backup-${date}.json`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 1500);

      showToast("فایل پشتیبان آماده دریافت است.");

    } catch (error) {
      console.error("خطا در تهیه پشتیبان:", error);
      showToast("تهیه فایل پشتیبان انجام نشد.");
    }
  }

  /* =====================================================
     BACKUP VALIDATION & IMPORT
     ===================================================== */

  function validateBackup(source) {
    if (!isPlainObject(source)) {
      throw new Error("ساختار فایل پشتیبان معتبر نیست.");
    }

    if (
      !Array.isArray(source.booths) ||
      !Array.isArray(source.listings)
    ) {
      throw new Error("اطلاعات حجره‌ها یا آگهی‌ها معتبر نیست.");
    }

    if (
      source.booths.length > CONFIG.MAX_BOOTHS ||
      source.listings.length > CONFIG.MAX_LISTINGS
    ) {
      throw new Error("تعداد اطلاعات فایل بیش از حد مجاز است.");
    }

    const boothIds = new Set();

    for (const booth of source.booths) {
      if (!isPlainObject(booth)) {
        throw new Error("اطلاعات یکی از حجره‌ها نامعتبر است.");
      }

      if (
        toSafeString(booth.name).length > CONFIG.MAX_BOOTH_NAME_LENGTH ||
        toSafeString(booth.owner).length > CONFIG.MAX_OWNER_LENGTH ||
        toSafeString(booth.bio).length > CONFIG.MAX_BOOTH_BIO_LENGTH ||
        toSafeString(booth.phone).length > CONFIG.MAX_PHONE_LENGTH
      ) {
        throw new Error("اطلاعات یکی از حجره‌ها بیش از حد مجاز است.");
      }

      if (!toSafeString(booth.name)) {
        throw new Error("یکی از حجره‌ها نام ندارد.");
      }

      if (!isValidPhone(toSafeString(booth.phone))) {
        throw new Error("شماره تلفن یکی از حجره‌ها معتبر نیست.");
      }

      const id = toSafeString(booth.id, 100);

      if (!id || boothIds.has(id)) {
        throw new Error("شناسه حجره‌ها تکراری یا نامعتبر است.");
      }

      boothIds.add(id);
    }

    const listingIds = new Set();

    for (const listing of source.listings) {
      if (!isPlainObject(listing)) {
        throw new Error("اطلاعات یکی از آگهی‌ها نامعتبر است.");
      }

      if (
        toSafeString(listing.title).length > CONFIG.MAX_LISTING_TITLE_LENGTH ||
        toSafeString(listing.description).length > CONFIG.MAX_LISTING_DESCRIPTION_LENGTH
      ) {
        throw new Error("اطلاعات یکی از آگهی‌ها بیش از حد مجاز است.");
      }

      if (!toSafeString(listing.title)) {
        throw new Error("یکی از آگهی‌ها عنوان ندارد.");
      }

      const id = toSafeString(listing.id, 100);

      if (!id || listingIds.has(id)) {
        throw new Error("شناسه آگهی‌ها تکراری یا نامعتبر است.");
      }

      listingIds.add(id);

      const boothId = toSafeString(listing.boothId, 100);

      if (!boothIds.has(boothId)) {
        throw new Error(
          "یکی از آگهی‌ها به حجره معتبر متصل نیست."
        );
      }

      if (!isValidPrice(toSafeString(listing.price, 60))) {
        throw new Error("قیمت یکی از آگهی‌ها معتبر نیست.");
      }
    }

    if (
      source.membership !== undefined &&
      !isPlainObject(source.membership)
    ) {
      throw new Error("اطلاعات عضویت در فایل پشتیبان نامعتبر است.");
    }

    return normalizeData(source);
  }

  async function importData(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    try {
      if (file.size > CONFIG.MAX_BACKUP_SIZE) {
        throw new Error("حجم فایل پشتیبان بیشتر از ۲ مگابایت است.");
      }

      if (
        file.type &&
        file.type !== "application/json" &&
        !file.name.toLowerCase().endsWith(".json")
      ) {
        throw new Error("فقط فایل پشتیبان JSON قابل بازیابی است.");
      }

      const fileText = await file.text();
      const parsed = JSON.parse(fileText);
      const importedData = validateBackup(parsed);

      const accepted = window.confirm(
        "با بازیابی این فایل، اطلاعات فعلی حجره جایگزین می‌شود. پیش از ادامه از اطلاعات فعلی پشتیبان بگیرید. آیا ادامه می‌دهید؟"
      );

      if (!accepted) return;

      if (!saveData(importedData)) return;

      renderAll();

      showToast("اطلاعات با موفقیت بازیابی شد.");

    } catch (error) {
      console.error("خطا در بازیابی اطلاعات:", error);

      showToast(
        error instanceof SyntaxError
          ? "فایل پشتیبان معتبر نیست."
          : error.message || "فایل پشتیبان قابل بازیابی نیست."
      );

    } finally {
      event.target.value = "";
    }
  }

  /* =====================================================
     MOBILE NAVIGATION
     ===================================================== */

  function setNavigationState(open, returnFocus = false) {
    const toggle = elements.menuToggle;
    const nav = elements.mainNav;

    if (!toggle || !nav) return;

    const currentlyOpen =
      toggle.getAttribute("aria-expanded") === "true";

    if (open === currentlyOpen) return;

    nav.classList.toggle("active", open);

    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute(
      "aria-label",
      open ? "بستن منو" : "باز کردن منو"
    );

    if (open) {
      previousFocus = document.activeElement;
      previousBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";

      const firstLink = nav.querySelector("a");

      if (firstLink && window.innerWidth <= CONFIG.MOBILE_BREAKPOINT) {
        firstLink.focus();
      }
    } else {
      document.body.style.overflow = previousBodyOverflow;

      if (
        returnFocus &&
        previousFocus &&
        typeof previousFocus.focus === "function"
      ) {
        previousFocus.focus();
      }

      previousFocus = null;
    }
  }

  function setupNavigation() {
    const toggle = elements.menuToggle;
    const nav = elements.mainNav;

    if (!toggle || !nav) return;

    toggle.addEventListener("click", () => {
      const isOpen =
        toggle.getAttribute("aria-expanded") === "true";

      setNavigationState(!isOpen);
    });

    nav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        setNavigationState(false);
      });
    });

    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;

      const isOpen =
        toggle.getAttribute("aria-expanded") === "true";

      if (isOpen) {
        setNavigationState(false, true);
      }
    });

    document.addEventListener("click", (event) => {
      const isOpen =
        toggle.getAttribute("aria-expanded") === "true";

      if (
        isOpen &&
        !nav.contains(event.target) &&
        !toggle.contains(event.target)
      ) {
        setNavigationState(false);
      }
    });

    window.addEventListener("resize", () => {
      const isOpen =
        toggle.getAttribute("aria-expanded") === "true";

      if (isOpen && window.innerWidth > CONFIG.MOBILE_BREAKPOINT) {
        setNavigationState(false);
      }
    });
  }

  /* =====================================================
     EVENT REGISTRATION
     ===================================================== */

  function setupEvents() {
    elements.boothForm?.addEventListener(
      "submit",
      handleBoothSubmit
    );

    elements.listingForm?.addEventListener(
      "submit",
      handleListingSubmit
    );

    elements.marketSearch?.addEventListener(
      "input",
      debounce(renderMarket)
    );

    elements.marketType?.addEventListener(
      "change",
      renderMarket
    );

    elements.marketCategory?.addEventListener(
      "change",
      renderMarket
    );

    elements.myListings?.addEventListener(
      "click",
      (event) => {
        const button = event.target.closest(
          "[data-delete-listing]"
        );

        if (button) {
          deleteListing(button.dataset.deleteListing);
        }
      }
    );

    elements.exportBtn?.addEventListener(
      "click",
      exportData
    );

    elements.importBtn?.addEventListener(
      "click",
      () => elements.importFile?.click()
    );

    elements.importFile?.addEventListener(
      "change",
      importData
    );

    elements.demoMembershipBtn?.addEventListener(
      "click",
      activateDemoMembership
    );

    window.addEventListener("storage", handleStorageChange);

    setupNavigation();
  }

  /* =====================================================
     SERVICE WORKER
     ===================================================== */

  function registerServiceWorker() {
    if (
      !("serviceWorker" in navigator) ||
      location.protocol === "file:"
    ) {
      return;
    }

    window.addEventListener("load", () => {
      navigator.serviceWorker
        .register("./sw.js")
        .catch((error) => {
          console.warn(
            "ثبت Service Worker انجام نشد:",
            error
          );
        });
    });
  }

  /* =====================================================
     APPLICATION RENDERING
     ===================================================== */

  function renderAll() {
    renderBooths();
    renderMarket();
    renderMyListings();
    renderMembership();
  }

  /* =====================================================
     INITIALIZATION
     ===================================================== */

  function init() {
    setupEvents();
    renderAll();
    registerServiceWorker();
  }

  init();

})();
