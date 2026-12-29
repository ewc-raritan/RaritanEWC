const DISCOUNT_HOTEL_API_URL =
    "https://script.google.com/macros/s/AKfycby4ZEOWazCWdgdVKO33Jsxz0HT0W1T1tiOoJU_pW3als2ARUNDOrTTcvGip1HZybiIDtg/exec?api=DISCOUNT_HOTEL";
const DISCOUNT_HOTEL_API_URL_BK =
    "https://script.google.com/macros/s/AKfycbzApcrcbGcv5sM6o857xlJXzqp_yFg18VPKIVOShRzCeRouhqrK3Q5tgMHG3yXqZN91Pw/exec?api=DISCOUNT_HOTEL";
const HOTEL_CACHE_KEY = "discount_hotel_cache_v2";
const HOTEL_CACHE_TIME_KEY = "discount_hotel_cache_time_v2";
const HOTEL_CACHE_DURATION = 30 * 60 * 1000;
const HOTEL_RETRY_DELAY = 500;
const HOTEL_LOADING_IMAGE = "assets/icon/loading.webp";
const hotelElements = {};
let allHotels = [];
let hotelBackToTopTicking = false;
let hotelAddressSearchValue = "";
let hotelAddressDisclosureStates = new Map();

document.addEventListener("DOMContentLoaded", initializeHotelPage);

function initializeHotelPage() {
    hotelElements.jumpMenu = document.querySelector("#hotel-jump-menu");
    hotelElements.jumpButton = document.querySelector("#hotel-jump-button");
    hotelElements.jumpValue = document.querySelector("#hotel-jump-value");
    hotelElements.jumpOptions = document.querySelector("#hotel-jump-options");
    hotelElements.addressSearch = document.querySelector("#hotel-address-search");
    hotelElements.addressSearchClear = document.querySelector("#hotel-address-search-clear");
    hotelElements.addressSearchStatus = document.querySelector("#hotel-address-search-status");
    hotelElements.list = document.querySelector("#hotel-card-list");
    hotelElements.loading = document.querySelector("#hotel-loading");
    hotelElements.error = document.querySelector("#hotel-error");
    hotelElements.empty = document.querySelector("#hotel-empty");
    hotelElements.count = document.querySelector("#hotel-result-count");
    hotelElements.reload = document.querySelector("#hotel-reload");
    hotelElements.backToTop = document.querySelector("#hotel-back-to-top");
    hotelElements.footer = document.querySelector("site-footer");

    if (!hotelElements.jumpMenu || !hotelElements.jumpButton || !hotelElements.jumpValue ||
        !hotelElements.jumpOptions || !hotelElements.addressSearch || !hotelElements
            .addressSearchClear || !hotelElements.addressSearchStatus || !hotelElements.list ||
        !hotelElements.loading || !hotelElements.error || !hotelElements.empty ||
        !hotelElements.count || !hotelElements.reload || !hotelElements.backToTop) {
        console.error("特約旅宿頁面缺少必要的 HTML 元素");
        return;
    }

    createHotelLoadingContent();

    hotelElements.jumpButton.addEventListener("click", toggleHotelJumpMenu);
    hotelElements.jumpOptions.addEventListener("click", handleHotelJumpOptionsClick);
    hotelElements.jumpOptions.addEventListener("keydown", handleHotelJumpOptionsKeydown);
    hotelElements.addressSearch.addEventListener("input", handleHotelAddressSearch);
    hotelElements.addressSearch.addEventListener("search", handleHotelAddressSearch);
    hotelElements.addressSearchClear.addEventListener("click", () => clearHotelAddressSearch(true));
    hotelElements.reload.addEventListener("click", handleHotelReload);
    hotelElements.backToTop.addEventListener("click", handleHotelBackToTop);

    document.addEventListener("click", handleHotelDocumentClick);
    document.addEventListener("keydown", handleHotelDocumentKeydown);

    window.addEventListener("scroll", requestHotelBackToTopUpdate, {
        passive: true
    });

    window.addEventListener("resize", () => {
        closeHotelJumpMenu();
        requestHotelBackToTopUpdate();
    });

    loadHotels();
}

function handleHotelReload() {
    clearHotelAddressSearch(false);
    clearHotelLocalCache();
    closeHotelJumpMenu();
    loadHotels(true);
}

async function loadHotels(forceRefresh = false) {
    setHotelLoadingText("正在取得特約旅宿資料...");
    setHotelState("loading");

    try {
        let data = null;

        if (!forceRefresh) {
            data = getValidHotelCache();
            if (data !== null) console.log(`使用特約旅宿本機快取，共 ${data.length} 筆`);
        }

        if (data === null) {
            data = await fetchHotelDataWithBackup();
            if (data.length > 0) saveHotelLocalCache(data);
            else clearHotelLocalCache();
        }

        allHotels = data.filter(isValidHotel);
        console.log(`特約旅宿有效資料共 ${allHotels.length} 筆`);

        renderHotels(allHotels);
        buildHotelJumpOptions(allHotels);
    } catch (error) {
        console.error("特約旅宿 API 四次連線皆失敗：", error);
        allHotels = [];
        buildHotelJumpOptions([]);
        setHotelState("error");
    }
}

async function fetchHotelDataWithBackup() {
    let lastError = null;

    const attempts = [
        [DISCOUNT_HOTEL_API_URL, "主要 API 第一次連線", "正在取得特約旅宿資料..."],
        [DISCOUNT_HOTEL_API_URL, "主要 API 第二次連線", "第二次連線嘗試..."],
        [DISCOUNT_HOTEL_API_URL_BK, "備援 API 第一次連線", "第三次連線嘗試..."],
        [DISCOUNT_HOTEL_API_URL_BK, "備援 API 第二次連線", "第四次連線嘗試..."]
    ];

    for (let i = 0; i < attempts.length; i++) {
        if (i > 0) await waitHotelRetry(HOTEL_RETRY_DELAY);

        setHotelLoadingText(attempts[i][2]);

        try {
            return await fetchHotelApi(attempts[i][0], attempts[i][1]);
        } catch (error) {
            lastError = error;
            i === attempts.length - 1 ?
                console.error(`${attempts[i][1]}失敗：`, error) :
                console.warn(`${attempts[i][1]}失敗：`, error);
        }
    }

    throw lastError || new Error("特約旅宿 API 連線失敗");
}

async function fetchHotelApi(apiUrl, label) {
    console.log(`${label}：${apiUrl}`);

    const response = await fetch(apiUrl, {
        method: "GET",
        redirect: "follow",
        cache: "no-store"
    });

    if (!response.ok) throw new Error(`${label} HTTP ${response.status}`);

    const data = await response.json();

    if (!Array.isArray(data)) throw new Error(`${label}回傳格式不是陣列`);

    console.log(`${label}成功，共取得 ${data.length} 筆`);
    return data;
}

function getValidHotelCache() {
    const cachedData = localStorage.getItem(HOTEL_CACHE_KEY);
    const cachedTime = localStorage.getItem(HOTEL_CACHE_TIME_KEY);

    if (!cachedData || !cachedTime) return null;

    const cacheAge = Date.now() - Number(cachedTime);

    if (!Number.isFinite(cacheAge) || cacheAge < 0 || cacheAge >= HOTEL_CACHE_DURATION) {
        clearHotelLocalCache();
        return null;
    }

    try {
        const parsedData = JSON.parse(cachedData);

        if (!Array.isArray(parsedData) || parsedData.length === 0) {
            clearHotelLocalCache();
            return null;
        }

        return parsedData;
    } catch (error) {
        console.warn("特約旅宿本機快取無法解析：", error);
        clearHotelLocalCache();
        return null;
    }
}

function saveHotelLocalCache(data) {
    if (!Array.isArray(data) || data.length === 0) {
        clearHotelLocalCache();
        return;
    }

    try {
        localStorage.setItem(HOTEL_CACHE_KEY, JSON.stringify(data));
        localStorage.setItem(HOTEL_CACHE_TIME_KEY, String(Date.now()));
    } catch (error) {
        console.warn("無法寫入特約旅宿本機快取：", error);
    }
}

function clearHotelLocalCache() {
    localStorage.removeItem(HOTEL_CACHE_KEY);
    localStorage.removeItem(HOTEL_CACHE_TIME_KEY);
    localStorage.removeItem("discount_hotel_cache");
    localStorage.removeItem("discount_hotel_cache_time");
}

function createHotelLoadingContent() {
    hotelElements.loading.replaceChildren();

    const image = document.createElement("img");
    image.src = HOTEL_LOADING_IMAGE;
    image.alt = "";
    image.className = "hotel-loading__image";
    image.setAttribute("aria-hidden", "true");

    const text = document.createElement("span");
    text.className = "hotel-loading__text";
    text.textContent = "正在取得特約旅宿資料...";

    hotelElements.loading.append(image, text);
    hotelElements.loading.setAttribute("role", "status");
    hotelElements.loading.setAttribute("aria-live", "polite");
    hotelElements.loadingText = text;
}

function setHotelLoadingText(text) {
    if (!hotelElements.loadingText) createHotelLoadingContent();

    hotelElements.loadingText.textContent = text;

    if (!hotelElements.loading.hidden) hotelElements.count.textContent = text;
}

function waitHotelRetry(milliseconds) {
    return new Promise(resolve => window.setTimeout(resolve, milliseconds));
}

function isValidHotel(hotel) {
    return hotel && typeof hotel === "object" &&
        Boolean(String(hotel.hotelName || "").trim()) &&
        Boolean(String(hotel.details || "").trim());
}

function renderHotels(hotels) {
    hotelElements.list.replaceChildren();

    if (hotels.length === 0) {
        hotelElements.count.textContent = "目前沒有特約旅宿資料";
        setHotelState("empty");
        return;
    }

    const fragment = document.createDocumentFragment();

    hotels.forEach((hotel, index) => fragment.append(createHotelCard(hotel, index)));

    hotelElements.list.append(fragment);
    hotelElements.count.textContent = `目前共有 ${hotels.length} 間特約廠商`;

    setHotelState("success");
    requestHotelBackToTopUpdate();
}

function handleHotelAddressSearch() {
    hotelAddressSearchValue = normalizeHotelSearchText(hotelElements.addressSearch.value);
    hotelElements.addressSearchClear.hidden = !hotelAddressSearchValue;

    closeHotelJumpMenu();

    if (!hotelAddressSearchValue) {
        restoreHotelAddressSearchDefault();
        return;
    }

    let matched = 0;

    getHotelCards().forEach(card => {
        const matches = (card.dataset.hotelAddress || "").includes(hotelAddressSearchValue);
        card.hidden = !matches;

        if (matches) {
            matched++;

            const details = card.querySelector(".hotel-card__address-disclosure");

            if (details) {
                if (!hotelAddressDisclosureStates.has(card.id)) {
                    hotelAddressDisclosureStates.set(card.id, details.open);
                }

                details.open = true;
            }
        }
    });

    hotelElements.count.textContent = matched ?
        `地址搜尋結果共有 ${matched} 間特約廠商` :
        "找不到符合地址的特約旅宿";

    hotelElements.addressSearchStatus.textContent = matched ?
        `找到 ${matched} 間符合地址的特約旅宿` :
        "沒有符合的搜尋結果";

    buildHotelJumpOptions(getVisibleHotels());
    requestHotelBackToTopUpdate();
}

function restoreHotelAddressSearchDefault() {
    getHotelCards().forEach(card => {
        card.hidden = false;

        const details = card.querySelector(".hotel-card__address-disclosure");

        if (details && hotelAddressDisclosureStates.has(card.id)) {
            details.open = hotelAddressDisclosureStates.get(card.id);
        }
    });

    hotelAddressDisclosureStates.clear();
    hotelElements.addressSearchStatus.textContent = "";

    hotelElements.count.textContent = allHotels.length ?
        `目前共有 ${allHotels.length} 間特約廠商` :
        "目前沒有特約旅宿資料";

    buildHotelJumpOptions(allHotels);
    requestHotelBackToTopUpdate();
}

function clearHotelAddressSearch(restoreFocus = true) {
    if (!hotelElements.addressSearch) return;

    hotelElements.addressSearch.value = "";
    hotelAddressSearchValue = "";
    hotelElements.addressSearchClear.hidden = true;

    if (allHotels.length) restoreHotelAddressSearchDefault();
    else hotelAddressDisclosureStates.clear();

    if (restoreFocus) hotelElements.addressSearch.focus();
}

function getHotelCards() {
    return Array.from(hotelElements.list.querySelectorAll(".hotel-card"));
}

function getVisibleHotels() {
    return allHotels.filter((hotel, index) => {
        const card = document.getElementById(getHotelCardId(index));
        return card && !card.hidden;
    });
}

// 地址搜尋文字正規化：將「臺」與「台」視為相同文字
function normalizeHotelSearchText(value) {
    return String(value || "")
        .trim()
        .toLocaleLowerCase("zh-Hant-TW")
        .replace(/臺/g, "台");
}

function buildHotelJumpOptions(hotels) {
    hotelElements.jumpOptions.replaceChildren();
    hotelElements.jumpValue.textContent = "請選擇旅宿";
    hotelElements.jumpButton.setAttribute("aria-expanded", "false");
    hotelElements.jumpOptions.hidden = true;

    if (!Array.isArray(hotels) || hotels.length === 0) {
        hotelElements.jumpButton.disabled = true;
        return;
    }

    const fragment = document.createDocumentFragment();

    hotels.forEach(hotel => {
        const hotelName = String(hotel.hotelName || "").trim();
        const originalIndex = allHotels.indexOf(hotel);

        if (!hotelName || originalIndex < 0) return;

        const option = document.createElement("button");
        option.type = "button";
        option.className = "hotel-jump__option";
        option.value = hotelName;
        option.dataset.hotelName = hotelName;
        option.dataset.hotelIndex = String(originalIndex);
        option.dataset.target = getHotelCardId(originalIndex);
        option.setAttribute("role", "option");
        option.setAttribute("aria-selected", "false");

        const name = document.createElement("span");
        name.className = "hotel-jump__option-name";
        name.textContent = hotelName;

        option.append(name);
        fragment.append(option);
    });

    hotelElements.jumpOptions.append(fragment);
    hotelElements.jumpButton.disabled = getHotelJumpOptions().length === 0;
}

function toggleHotelJumpMenu() {
    if (hotelElements.jumpButton.disabled) return;

    hotelElements.jumpButton.getAttribute("aria-expanded") === "true" ?
        closeHotelJumpMenu() :
        openHotelJumpMenu();
}

function openHotelJumpMenu() {
    const options = getHotelJumpOptions();

    if (!options.length) return;

    updateHotelJumpMenuHeight();

    hotelElements.jumpOptions.hidden = false;
    hotelElements.jumpButton.setAttribute("aria-expanded", "true");

    const focusOption =
        options.find(option =>
            option.getAttribute("aria-selected") === "true"
        ) || options[0];

    focusOption.focus();

    focusOption.scrollIntoView({
        block: "nearest",
        inline: "nearest"
    });
}

function closeHotelJumpMenu(restoreFocus = false) {
    if (!hotelElements.jumpOptions) return;

    hotelElements.jumpOptions.hidden = true;
    hotelElements.jumpButton.setAttribute("aria-expanded", "false");

    if (restoreFocus) hotelElements.jumpButton.focus();
}

function getHotelJumpOptions() {
    return Array.from(hotelElements.jumpOptions.querySelectorAll(".hotel-jump__option"));
}

function handleHotelJumpOptionsClick(event) {
    const option = event.target.closest(".hotel-jump__option");

    if (option && hotelElements.jumpOptions.contains(option)) {
        selectHotelJumpOption(option);
    }
}

function selectHotelJumpOption(option) {
    const hotelName = option.dataset.hotelName || option.value;
    const target = document.getElementById(option.dataset.target);

    getHotelJumpOptions().forEach(item =>
        item.setAttribute("aria-selected", item === option ? "true" : "false")
    );

    hotelElements.jumpValue.textContent = hotelName;
    closeHotelJumpMenu();

    if (!target) {
        console.warn(`找不到旅宿卡片：${hotelName}`);
        return;
    }

    target.scrollIntoView({
        behavior: shouldReduceMotion() ? "auto" : "smooth",
        block: "start"
    });

    window.setTimeout(() => target.focus({
        preventScroll: true
    }), shouldReduceMotion() ? 0 : 450);
}

function handleHotelJumpOptionsKeydown(event) {
    const options = getHotelJumpOptions();

    if (!options.length) return;

    const current = options.indexOf(document.activeElement);
    let next = null;

    if (event.key === "ArrowDown") {
        next = current < options.length - 1 ? current + 1 : 0;
    } else if (event.key === "ArrowUp") {
        next = current > 0 ? current - 1 : options.length - 1;
    } else if (event.key === "Home") {
        next = 0;
    } else if (event.key === "End") {
        next = options.length - 1;
    } else if ((event.key === "Enter" || event.key === " ") && current >= 0) {
        event.preventDefault();
        selectHotelJumpOption(options[current]);
        return;
    }

    if (next !== null) {
        event.preventDefault();
        options[next].focus();
        options[next].scrollIntoView({
            block: "nearest"
        });
    }
}

function handleHotelDocumentClick(event) {
    if (hotelElements.jumpMenu && !hotelElements.jumpMenu.contains(event.target)) {
        closeHotelJumpMenu();
    }
}

function handleHotelDocumentKeydown(event) {
    if (event.key === "Escape" &&
        hotelElements.jumpButton.getAttribute("aria-expanded") === "true") {
        closeHotelJumpMenu(true);
    }
}

function createHotelCard(hotel, index) {
    const card = document.createElement("article");
    card.className = "hotel-card";
    card.id = getHotelCardId(index);
    card.dataset.hotelName = String(hotel.hotelName);
    card.dataset.hotelAddress = normalizeHotelSearchText(hotel.address);
    card.dataset.hotelIndex = String(index);
    card.tabIndex = -1;

    const header = document.createElement("header");
    header.className = "hotel-card__header";

    const name = document.createElement("h2");
    name.className = "hotel-card__name";
    name.textContent = String(hotel.hotelName);

    const meta = document.createElement("div");
    meta.className = "hotel-card__meta";
    meta.append(createHotelPeriod(hotel));

    const links = createHotelLinks(hotel);
    if (links.childElementCount) meta.append(links);

    header.append(name, meta);

    const body = document.createElement("div");
    body.className = "hotel-card__body";
    body.append(createHotelContentSection("優惠內容", hotel.details, "details"));

    const note = String(hotel.note || "").trim();
    if (note) body.append(createHotelContentSection("注意事項", note, "note"));

    const address = String(hotel.address || "").trim();
    if (address) body.append(createHotelAddressSection(address));

    card.append(header, body);

    return card;
}

function createHotelPeriod(hotel) {
    const period = document.createElement("p");
    period.className = "hotel-card__period";
    period.append(createCalendarIcon());

    const label = document.createElement("span");
    label.className = "hotel-card__period-label";
    label.textContent = "合作期限：";

    const value = document.createElement("span");
    value.textContent = formatHotelPeriod(hotel.startDate, hotel.endDate);

    period.append(label, value);

    return period;
}

function createHotelLinks(hotel) {
    const links = document.createElement("div");
    links.className = "hotel-card__links";

    const website = normalizeSafeExternalUrl(hotel.websiteUrl);
    const contract = normalizeSafeExternalUrl(hotel.contractUrl);

    if (website) {
        links.append(createHotelLink("官網", website, "website", String(hotel.hotelName)));
    }

    if (contract) {
        links.append(createHotelLink("合約", contract, "contract", String(hotel.hotelName)));
    }

    return links;
}

function createHotelLink(text, url, type, hotelName) {
    const link = document.createElement("a");
    link.className = `hotel-card__link hotel-card__link--${type}`;
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.title = type === "website" ?
        `開新分頁查看${hotelName}官網` :
        `開新分頁查看${hotelName}合約`;

    const span = document.createElement("span");
    span.textContent = text;

    link.append(span, createExternalLinkIcon());

    return link;
}

function createHotelContentSection(title, content, type) {
    const section = document.createElement("section");
    section.className = `hotel-card__section hotel-card__section--${type}`;

    const heading = document.createElement("h3");
    heading.className = "hotel-card__section-title";
    heading.textContent = title;

    const text = document.createElement("p");
    text.className = "hotel-card__text";
    text.textContent = String(content || "").trim();

    section.append(heading, text);

    return section;
}

function createHotelAddressSection(address) {
    if (!hasMultipleAddressLines(address)) {
        return createHotelContentSection("地址", address, "address");
    }

    const details = document.createElement("details");
    details.className = "hotel-card__address-disclosure";

    const summary = document.createElement("summary");
    summary.className = "hotel-card__address-summary";

    const title = document.createElement("span");
    title.className = "hotel-card__address-title";
    title.textContent = "適用館別與地址";

    const hint = document.createElement("span");
    hint.className = "hotel-card__address-hint";
    hint.textContent = "點擊展開";

    const summaryText = document.createElement("span");
    summaryText.className = "hotel-card__address-summary-text";
    summaryText.append(title, hint);

    summary.append(summaryText, createDownArrowIcon());

    const content = document.createElement("div");
    content.className = "hotel-card__address-content";

    const text = document.createElement("p");
    text.className = "hotel-card__text";
    text.textContent = address;

    content.append(text);
    details.append(summary, content);

    return details;
}

function hasMultipleAddressLines(value) {
    return String(value)
        .replace(/\r\n/g, "\n")
        .replace(/\r/g, "\n")
        .split("\n")
        .map(line => line.trim())
        .filter(Boolean)
        .length > 1;
}

function formatHotelPeriod(startDate, endDate) {
    const start = formatHotelDate(startDate);
    const normalizedEnd = String(endDate || "").trim();
    const end = normalizedEnd.startsWith("2099") ?
        "永久" :
        formatHotelDate(normalizedEnd);

    if (start && end) return `${start} - ${end}`;
    if (start) return `${start} - 未提供`;
    if (end) return `未提供 - ${end}`;

    return "未提供";
}

function formatHotelDate(value) {
    const normalized = String(value || "").trim();
    const match = normalized.match(/^(\d{4})-(\d{2})-(\d{2})$/);

    return match ?
        `${match[1]}/${match[2]}/${match[3]}` :
        normalized;
}

function normalizeSafeExternalUrl(value) {
    const normalized = String(value || "")
        .trim()
        .replace(/^[\[\(\{]+/, "")
        .replace(/[\]\)\}]+$/, "")
        .trim();

    if (!normalized) return "";

    try {
        const url = new URL(normalized);

        return url.protocol === "https:" || url.protocol === "http:" ?
            url.href :
            "";
    } catch (error) {
        return "";
    }
}

function getHotelCardId(index) {
    return `hotel-card-${index+1}`;
}

function shouldReduceMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function createSvgIcon(className, paths, rectangle = null) {
    const ns = "http://www.w3.org/2000/svg";
    const icon = document.createElementNS(ns, "svg");

    icon.classList.add(className);
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("aria-hidden", "true");

    if (rectangle) {
        const rect = document.createElementNS(ns, "rect");

        Object.entries(rectangle).forEach(([key, value]) =>
            rect.setAttribute(key, value)
        );

        icon.append(rect);
    }

    paths.forEach(value => {
        const path = document.createElementNS(ns, "path");
        path.setAttribute("d", value);
        icon.append(path);
    });

    return icon;
}

function createCalendarIcon() {
    return createSvgIcon("hotel-card__period-icon", [
        "M16 3v4M8 3v4M3 10h18"
    ], {
        x: "3",
        y: "5",
        width: "18",
        height: "16",
        rx: "2"
    });
}

function createExternalLinkIcon() {
    return createSvgIcon("hotel-card__link-icon", [
        "M14 5h5v5",
        "M10 14 19 5",
        "M19 13v6H5V5h6"
    ]);
}

function createDownArrowIcon() {
    return createSvgIcon("hotel-card__address-arrow", [
        "m7 10 5 5 5-5"
    ]);
}

function requestHotelBackToTopUpdate() {
    if (hotelBackToTopTicking) return;

    hotelBackToTopTicking = true;

    window.requestAnimationFrame(() => {
        updateHotelBackToTopButton();
        hotelBackToTopTicking = false;
    });
}

function updateHotelBackToTopButton() {
    if (!hotelElements.backToTop) return;

    const cards = getHotelCards().filter(card => !card.hidden);

    if (cards.length < 2) {
        setHotelBackToTopVisible(false);
        updateHotelBackToTopFooterPosition();
        return;
    }

    setHotelBackToTopVisible(
        cards[1].getBoundingClientRect().top <= window.innerHeight * .88
    );

    updateHotelBackToTopFooterPosition();
}

function setHotelBackToTopVisible(visible) {
    if (!hotelElements.backToTop) return;

    if (visible) {
        hotelElements.backToTop.hidden = false;

        window.requestAnimationFrame(() =>
            hotelElements.backToTop.classList.add("hotel-back-to-top--visible")
        );

        return;
    }

    hotelElements.backToTop.classList.remove("hotel-back-to-top--visible");

    window.setTimeout(() => {
        if (!hotelElements.backToTop.classList.contains("hotel-back-to-top--visible")) {
            hotelElements.backToTop.hidden = true;
        }
    }, 220);
}

function updateHotelBackToTopFooterPosition() {
    if (!hotelElements.backToTop) return;

    const footer = getHotelFooterElement();

    if (!footer) {
        hotelElements.backToTop.style.setProperty("--hotel-back-top-bottom", "24px");
        return;
    }

    const rect = footer.getBoundingClientRect();
    const visibleHeight = Math.max(0, window.innerHeight - Math.max(0, rect.top));

    hotelElements.backToTop.style.setProperty(
        "--hotel-back-top-bottom",
        `${visibleHeight>0?visibleHeight+20:24}px`
    );
}

function getHotelFooterElement() {
    if (!hotelElements.footer) return null;

    if (hotelElements.footer.shadowRoot) {
        const footer = hotelElements.footer.shadowRoot.querySelector("footer");
        if (footer) return footer;
    }

    return hotelElements.footer;
}

function handleHotelBackToTop() {
    closeHotelJumpMenu();

    if (shouldReduceMotion()) {
        window.scrollTo(0, 0);
        focusHotelPageTitle();
        return;
    }

    animateHotelScrollToTop(650);
}

function animateHotelScrollToTop(duration) {
    const start = window.scrollY || document.documentElement.scrollTop || 0;

    if (start <= 0) {
        focusHotelPageTitle();
        return;
    }

    const startTime = performance.now();

    function step(now) {
        const progress = Math.min((now - startTime) / duration, 1);

        window.scrollTo(
            0,
            Math.round(start * (1 - easeHotelScrollProgress(progress)))
        );

        if (progress < 1) {
            window.requestAnimationFrame(step);
            return;
        }

        window.scrollTo(0, 0);
        focusHotelPageTitle();
    }

    window.requestAnimationFrame(step);
}

function easeHotelScrollProgress(progress) {
    return 1 - Math.pow(1 - progress, 3);
}

function focusHotelPageTitle() {
    const title = document.querySelector("#hotel-page-title");

    if (!title) return;

    title.setAttribute("tabindex", "-1");

    title.focus({
        preventScroll: true
    });
}

function setHotelState(state) {
    hotelElements.loading.hidden = state !== "loading";
    hotelElements.error.hidden = state !== "error";
    hotelElements.empty.hidden = state !== "empty";
    hotelElements.jumpButton.disabled = state !== "success" || allHotels.length === 0;
    hotelElements.addressSearch.disabled = state !== "success" || allHotels.length === 0;

    if (state !== "success") closeHotelJumpMenu();

    if (state === "loading") {
        hotelElements.list.replaceChildren();
        hotelElements.jumpOptions.replaceChildren();
        hotelElements.jumpValue.textContent = "請選擇旅宿";
        hotelElements.addressSearch.value = "";
        hotelElements.addressSearchClear.hidden = true;
        hotelElements.addressSearchStatus.textContent = "";
        hotelAddressSearchValue = "";
        hotelAddressDisclosureStates.clear();

        hotelElements.count.textContent = hotelElements.loadingText ?
            hotelElements.loadingText.textContent :
            "正在取得特約旅宿資料...";
    }

    if (state === "error") {
        hotelElements.list.replaceChildren();
        hotelElements.count.textContent = "特約旅宿資料載入失敗";
    }
}

function updateHotelJumpMenuHeight() {
    const menu = hotelElements.jumpMenu;
    const options = hotelElements.jumpOptions;

    if (!menu || !options) return;

    const rect = menu.getBoundingClientRect();

    const viewportHeight = window.innerHeight;
    const bottomGap = 16;
    const menuGap = 8;

    const availableHeight = Math.max(
        0,
        viewportHeight - rect.bottom - bottomGap - menuGap
    );

    options.style.setProperty(
        "--hotel-jump-available-height",
        `${availableHeight}px`
    );
}