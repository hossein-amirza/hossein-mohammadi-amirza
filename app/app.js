
(() => {
  "use strict";

  const DB_KEY = "hojreh_data_v1";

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
    boothGrid: $("boothGrid"),
    myListings: $("myListings"),
    membershipState: $("membershipState"),
    demoMembershipBtn: $("demoMembershipBtn"),
    exportBtn: $("exportBtn"),
    toast: $("toast")
  };

  let toastTimer;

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

  function loadData() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (!raw) return emptyData();

      const parsed = JSON.parse(raw);

      return {
        booths: Array.isArray(parsed.booths) ? parsed.booths : [],
        listings: Array.isArray(parsed.listings) ? parsed.listings : [],
        membership: parsed.membership || emptyData().membership
      };
    } catch (error) {
      console.error("خطا در خواندن اطلاعات:", error);
      return emptyData();
    }
  }

  let data = loadData();

  function saveData() {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(data));
      return true;
    } catch (error) {
      console.error("خطا در ذخیره اطلاعات:", error);
      showToast("ذخیره اطلاعات انجام نشد. فضای مرورگر را بررسی کنید.");
      return false;
    }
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

  function makeId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return Date.now().toString(36) + Math.random().toString(36).slice(2);
  }

  function showToast(message) {
    if (!elements.toast) return;

    elements.toast.textContent = message;
    elements.toast.classList.add("show");

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      elements.toast.classList.remove("show");
    }, 3000);
  }

  function formatPrice(price) {
    const number = Number(price);

    if (!Number.isFinite(number) || number <= 0) {
      return "توافقی";
    }

    return new Intl.NumberFormat("fa-IR").format(number) + " تومان";
  }

  function getBoothName(boothId) {
    const booth = data.booths.find((item) => item.id === boothId);
    return booth ? booth.name : "حجره حذف‌شده";
  }

  function renderBooths() {
    if (elements.boothGrid) {
      if (!data.booths.length) {
        elements.boothGrid.innerHTML =
          '<p class="empty">هنوز حجره‌ای ثبت نشده است.</p>';
      } else {
        elements.boothGrid.innerHTML = data.booths.map((booth) => `
          <article class="booth-card">
            <span class="card-tag">${escapeHTML(booth.kind)}</span>
            <h3>${escapeHTML(booth.name)}</h3>
            <p>${escapeHTML(booth.bio || "معرفی این حجره هنوز تکمیل نشده است.")}</p>
            <small>${escapeHTML(booth.owner)}</small>
          </article>
        `).join("");
      }
    }

    if (elements.listingBooth) {
      const current = elements.listingBooth.value;

      elements.listingBooth.innerHTML =
        '<option value="">انتخاب حجره</option>' +
        data.booths.map((booth) => `
          <option value="${escapeHTML(booth.id)}">
            ${escapeHTML(booth.name)}
          </option>
        `).join("");

      if (data.booths.some((booth) => booth.id === current)) {
        elements.listingBooth.value = current;
      }
    }
  }

  function renderMarket() {
    if (!elements.marketGrid) return;

    const search = (elements.marketSearch?.value || "").trim().toLowerCase();
    const type = elements.marketType?.value || "";
    const category = elements.marketCategory?.value || "";

    const filtered = data.listings.filter((listing) => {
      const boothName = getBoothName(listing.boothId);

      const searchable = [
        listing.title,
        listing.description,
        listing.category,
        listing.type,
        boothName
      ].join(" ").toLowerCase();

      return (
        (!search || searchable.includes(search)) &&
        (!type || listing.type === type) &&
        (!category || listing.category === category)
      );
    });

    if (!filtered.length) {
      elements.marketGrid.innerHTML =
        '<p class="empty">موردی با این مشخصات پیدا نشد.</p>';
      return;
    }

    elements.marketGrid.innerHTML = filtered.map((listing) => `
      <article class="market-card">
        <span class="card-tag">${escapeHTML(listing.type)}</span>
        <h3>${escapeHTML(listing.title)}</h3>
        <p>${escapeHTML(listing.description)}</p>
        <small>${escapeHTML(getBoothName(listing.boothId))}</small>
        <p>${escapeHTML(listing.category)}</p>
        <div class="card-price">${escapeHTML(formatPrice(listing.price))}</div>
        <div class="card-actions">
          <span class="status-pill">${escapeHTML(listing.mode)}</span>
        </div>
      </article>
    `).join("");
  }

  function renderMyListings() {
    if (!elements.myListings) return;

    if (!data.listings.length) {
      elements.myListings.innerHTML =
        '<p class="empty">هنوز آگهی‌ای ثبت نکرده‌اید.</p>';
      return;
    }

    elements.myListings.innerHTML = data.listings.map((listing) => `
      <article class="my-listing">
        <div>
          <strong>${escapeHTML(listing.title)}</strong>
          <p>${escapeHTML(getBoothName(listing.boothId))}</p>
          <small>${escapeHTML(listing.type)} | ${escapeHTML(listing.category)}</small>
        </div>
        <button
          class="danger-btn"
          type="button"
          data-delete-listing="${escapeHTML(listing.id)}"
        >حذف</button>
      </article>
    `).join("");
  }

  function renderMembership() {
    if (!elements.membershipState) return;

    if (data.membership.demoActive) {
      elements.membershipState.textContent =
        "عضویت تجاری آزمایشی فعال است؛ این وضعیت به معنی پرداخت واقعی نیست.";
    } else {
      elements.membershipState.textContent =
        "عضویت پایه؛ دسترسی تجاری فعال نیست.";
    }
  }

  function renderAll() {
    renderBooths();
    renderMarket();
    renderMyListings();
    renderMembership();
  }

  function handleBoothSubmit(event) {
    event.preventDefault();

    const owner = elements.ownerName?.value.trim();
    const name = elements.boothName?.value.trim();
    const kind = elements.boothKind?.value;
    const bio = elements.boothBio?.value.trim();
    const phone = elements.boothPhone?.value.trim();

    if (!owner || !name || !kind) {
      showToast("نام صاحب حجره، نام حجره و نوع آن ضروری است.");
      return;
    }

    if (name.length > 80 || owner.length > 80 || bio.length > 500) {
      showToast("طول یکی از اطلاعات واردشده بیش از حد مجاز است.");
      return;
    }

    const booth = {
      id: makeId(),
      owner,
      name,
      kind,
      bio,
      phone,
      createdAt: new Date().toISOString()
    };

    data.booths.push(booth);

    if (!saveData()) return;

    elements.boothForm.reset();
    renderAll();
    showToast("حجره با موفقیت ثبت شد.");
  }

  function handleListingSubmit(event) {
    event.preventDefault();

    const boothId = elements.listingBooth?.value;
    const title = elements.listingTitle?.value.trim();
    const type = elements.listingType?.value;
    const category = elements.listingCategory?.value;
    const description = elements.listingDescription?.value.trim();
    const price = elements.listingPrice?.value.trim();
    const mode = elements.listingMode?.value;

    if (!boothId || !title || !type || !category || !description || !mode) {
      showToast("لطفاً اطلاعات ضروری آگهی را کامل کنید.");
      return;
    }

    if (!data.booths.some((booth) => booth.id === boothId)) {
      showToast("ابتدا یک حجره معتبر انتخاب کنید.");
      return;
    }

    if (title.length > 100 || description.length > 1000) {
      showToast("عنوان یا توضیحات بیش از حد مجاز است.");
      return;
    }

    if (price && (!Number.isFinite(Number(price)) || Number(price) < 0)) {
      showToast("قیمت باید یک عدد معتبر و غیرمنفی باشد.");
      return;
    }

    data.listings.push({
      id: makeId(),
      boothId,
      title,
      type,
      category,
      description,
      price: price || "",
      mode,
      createdAt: new Date().toISOString()
    });

    if (!saveData()) return;

    elements.listingForm.reset();
    renderAll();
    showToast("آگهی با موفقیت ثبت شد.");
  }

  function deleteListing(id) {
    const listing = data.listings.find((item) => item.id === id);
    if (!listing) return;

    if (!window.confirm(`آگهی «${listing.title}» حذف شود؟`)) return;

    data.listings = data.listings.filter((item) => item.id !== id);

    if (!saveData()) return;

    renderAll();
    showToast("آگهی حذف شد.");
  }

  function exportData() {
    const content = JSON.stringify(data, null, 2);
    const blob = new Blob([content], {
      type: "application/json;charset=utf-8"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "hojreh-backup.json";
    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
    showToast("خروجی اطلاعات آماده شد.");
  }

  function activateDemoMembership() {
    const accepted = window.confirm(
      "این فقط یک آزمایش نمایشی است؛ هیچ پرداختی انجام نمی‌شود و دسترسی واقعی ایجاد نمی‌کند. ادامه می‌دهید؟"
    );

    if (!accepted) return;

    data.membership.demoActive = true;
    data.membership.demoActivatedAt = new Date().toISOString();

    if (!saveData()) return;

    renderMembership();
    showToast("وضعیت آزمایشی فعال شد؛ پرداخت واقعی انجام نشده است.");
  }

  function setupNavigation() {
    if (elements.menuToggle && elements.mainNav) {
      elements.menuToggle.addEventListener("click", () => {
        elements.mainNav.classList.toggle("active");
      });

      elements.mainNav.querySelectorAll("a").forEach((link) => {
        link.addEventListener("click", () => {
          elements.mainNav.classList.remove("active");
        });
      });
    }
  }

  function setupEvents() {
    elements.boothForm?.addEventListener("submit", handleBoothSubmit);
    elements.listingForm?.addEventListener("submit", handleListingSubmit);

    elements.marketSearch?.addEventListener("input", renderMarket);
    elements.marketType?.addEventListener("change", renderMarket);
    elements.marketCategory?.addEventListener("change", renderMarket);

    elements.myListings?.addEventListener("click", (event) => {
      const button = event.target.closest("[data-delete-listing]");
      if (button) {
        deleteListing(button.dataset.deleteListing);
      }
    });

    elements.exportBtn?.addEventListener("click", exportData);
    elements.demoMembershipBtn?.addEventListener(
      "click",
      activateDemoMembership
    );

    setupNavigation();
  }

  function registerServiceWorker() {
    if ("serviceWorker" in navigator && location.protocol !== "file:") {
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("./sw.js")
          .catch((error) => {
            console.warn("ثبت Service Worker انجام نشد:", error);
          });
      });
    }
  }

  function init() {
    setupEvents();
    renderAll();
    registerServiceWorker();
  }

  init();
})();
