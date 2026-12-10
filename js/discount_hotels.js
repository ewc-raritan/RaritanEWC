const DISCOUNT_HOTEL_API_URL =
    "https://script.google.com/macros/s/AKfycby4ZEOWazCWdgdVKO33Jsxz0HT0W1T1tiOoJU_pW3als2ARUNDOrTTcvGip1HZybiIDtg/exec?api=DISCOUNT_HOTEL";


const DISCOUNT_HOTEL_API_URL_BK =
    "https://script.google.com/macros/s/AKfycby4ZEOWazCWdgdVKO33Jsxz0HT0W1T1tiOoJU_pW3als2ARUNDOrTTcvGip1HZybiIDtg/exec?api=DISCOUNT_HOTEL";


const HOTEL_CACHE_KEY =
    "discount_hotel_cache_v2";


const HOTEL_CACHE_TIME_KEY =
    "discount_hotel_cache_time_v2";


const HOTEL_CACHE_DURATION =
    30 * 60 * 1000;


const HOTEL_RETRY_DELAY = 500;


const HOTEL_LOADING_IMAGE =
    "assets/icon/loading.webp";


const hotelElements = {};


let allHotels = [];

let hotelBackToTopTicking = false;



document.addEventListener(
    "DOMContentLoaded",
    initializeHotelPage
);


function initializeHotelPage() {
    hotelElements.jumpMenu =
        document.querySelector(
            "#hotel-jump-menu"
        );


    hotelElements.jumpButton =
        document.querySelector(
            "#hotel-jump-button"
        );


    hotelElements.jumpValue =
        document.querySelector(
            "#hotel-jump-value"
        );


    hotelElements.jumpOptions =
        document.querySelector(
            "#hotel-jump-options"
        );


    hotelElements.list =
        document.querySelector(
            "#hotel-card-list"
        );


    hotelElements.loading =
        document.querySelector(
            "#hotel-loading"
        );


    hotelElements.error =
        document.querySelector(
            "#hotel-error"
        );


    hotelElements.empty =
        document.querySelector(
            "#hotel-empty"
        );


    hotelElements.count =
        document.querySelector(
            "#hotel-result-count"
        );


    hotelElements.reload =
        document.querySelector(
            "#hotel-reload"
        );

    hotelElements.backToTop =
        document.querySelector(
            "#hotel-back-to-top"
        );


    hotelElements.footer =
        document.querySelector(
            "site-footer"
        );


    if (
        !hotelElements.jumpMenu ||
        !hotelElements.jumpButton ||
        !hotelElements.jumpValue ||
        !hotelElements.jumpOptions ||
        !hotelElements.list ||
        !hotelElements.loading ||
        !hotelElements.error ||
        !hotelElements.empty ||
        !hotelElements.count ||
        !hotelElements.reload ||
        !hotelElements.backToTop
    ) {
        console.error(
            "特約旅宿頁面缺少必要的 HTML 元素"
        );


        return;
    }


    createHotelLoadingContent();


    hotelElements.jumpButton.addEventListener(
        "click",
        toggleHotelJumpMenu
    );


    hotelElements.jumpOptions.addEventListener(
        "click",
        handleHotelJumpOptionsClick
    );


    hotelElements.jumpOptions.addEventListener(
        "keydown",
        handleHotelJumpOptionsKeydown
    );


    hotelElements.reload.addEventListener(
        "click",
        handleHotelReload
    );

    hotelElements.backToTop.addEventListener(
        "click",
        handleHotelBackToTop
    );


    document.addEventListener(
        "click",
        handleHotelDocumentClick
    );


    document.addEventListener(
        "keydown",
        handleHotelDocumentKeydown
    );


    window.addEventListener(
        "scroll",
        requestHotelBackToTopUpdate,
        {
            passive: true
        }
    );


    window.addEventListener(
        "resize",
        () => {
            closeHotelJumpMenu();
            requestHotelBackToTopUpdate();
        }
    );


    loadHotels();
}


function handleHotelReload() {
    clearHotelLocalCache();
    closeHotelJumpMenu();
    loadHotels(true);
}


async function loadHotels(
    forceRefresh = false
) {
    setHotelLoadingText(
        "正在取得特約旅宿資料..."
    );


    setHotelState("loading");


    try {
        let data = null;


        if (!forceRefresh) {
            data = getValidHotelCache();


            if (data !== null) {
                console.log(
                    `使用特約旅宿本機快取，共 ${data.length} 筆`
                );
            }
        }


        if (data === null) {
            data =
                await fetchHotelDataWithBackup();


            if (data.length > 0) {
                saveHotelLocalCache(data);
            } else {
                clearHotelLocalCache();
            }
        }


        allHotels =
            data.filter(isValidHotel);


        console.log(
            `特約旅宿有效資料共 ${allHotels.length} 筆`
        );


        renderHotels(allHotels);


        buildHotelJumpOptions(allHotels);
    } catch (error) {
        console.error(
            "特約旅宿 API 四次連線皆失敗：",
            error
        );


        allHotels = [];


        buildHotelJumpOptions([]);


        setHotelState("error");
    }
}


async function fetchHotelDataWithBackup() {
    let lastError = null;


    try {
        setHotelLoadingText(
            "正在取得特約旅宿資料..."
        );


        return await fetchHotelApi(
            DISCOUNT_HOTEL_API_URL,
            "主要 API 第一次連線"
        );
    } catch (error) {
        lastError = error;


        console.warn(
            "主要 API 第一次連線失敗：",
            error
        );
    }


    setHotelLoadingText(
        "第二次連線嘗試..."
    );


    await waitHotelRetry(
        HOTEL_RETRY_DELAY
    );


    try {
        return await fetchHotelApi(
            DISCOUNT_HOTEL_API_URL,
            "主要 API 第二次連線"
        );
    } catch (error) {
        lastError = error;


        console.warn(
            "主要 API 第二次連線失敗：",
            error
        );
    }


    setHotelLoadingText(
        "第三次連線嘗試..."
    );


    await waitHotelRetry(
        HOTEL_RETRY_DELAY
    );


    try {
        return await fetchHotelApi(
            DISCOUNT_HOTEL_API_URL_BK,
            "備援 API 第一次連線"
        );
    } catch (error) {
        lastError = error;


        console.warn(
            "備援 API 第一次連線失敗：",
            error
        );
    }


    setHotelLoadingText(
        "第四次連線嘗試..."
    );


    await waitHotelRetry(
        HOTEL_RETRY_DELAY
    );


    try {
        return await fetchHotelApi(
            DISCOUNT_HOTEL_API_URL_BK,
            "備援 API 第二次連線"
        );
    } catch (error) {
        lastError = error;


        console.error(
            "備援 API 第二次連線失敗：",
            error
        );
    }


    throw lastError ||
    new Error(
        "特約旅宿 API 連線失敗"
    );
}


async function fetchHotelApi(
    apiUrl,
    label
) {
    console.log(
        `${label}：${apiUrl}`
    );


    const response =
        await fetch(
            apiUrl,
            {
                method: "GET",
                redirect: "follow",
                cache: "no-store"
            }
        );


    if (!response.ok) {
        throw new Error(
            `${label} HTTP ${response.status}`
        );
    }


    const data =
        await response.json();


    if (!Array.isArray(data)) {
        throw new Error(
            `${label}回傳格式不是陣列`
        );
    }


    console.log(
        `${label}成功，共取得 ${data.length} 筆`
    );


    return data;
}


function getValidHotelCache() {
    const cachedData =
        localStorage.getItem(
            HOTEL_CACHE_KEY
        );


    const cachedTime =
        localStorage.getItem(
            HOTEL_CACHE_TIME_KEY
        );


    if (!cachedData || !cachedTime) {
        return null;
    }


    const cacheAge =
        Date.now() -
        Number(cachedTime);


    if (
        !Number.isFinite(cacheAge) ||
        cacheAge < 0 ||
        cacheAge >= HOTEL_CACHE_DURATION
    ) {
        clearHotelLocalCache();
        return null;
    }


    try {
        const parsedData =
            JSON.parse(cachedData);


        if (
            !Array.isArray(parsedData) ||
            parsedData.length === 0
        ) {
            clearHotelLocalCache();
            return null;
        }


        return parsedData;
    } catch (error) {
        console.warn(
            "特約旅宿本機快取無法解析：",
            error
        );


        clearHotelLocalCache();
        return null;
    }
}


function saveHotelLocalCache(data) {
    if (
        !Array.isArray(data) ||
        data.length === 0
    ) {
        clearHotelLocalCache();
        return;
    }


    try {
        localStorage.setItem(
            HOTEL_CACHE_KEY,
            JSON.stringify(data)
        );


        localStorage.setItem(
            HOTEL_CACHE_TIME_KEY,
            String(Date.now())
        );
    } catch (error) {
        console.warn(
            "無法寫入特約旅宿本機快取：",
            error
        );
    }
}


function clearHotelLocalCache() {
    localStorage.removeItem(
        HOTEL_CACHE_KEY
    );


    localStorage.removeItem(
        HOTEL_CACHE_TIME_KEY
    );


    localStorage.removeItem(
        "discount_hotel_cache"
    );


    localStorage.removeItem(
        "discount_hotel_cache_time"
    );
}


function createHotelLoadingContent() {
    hotelElements.loading.replaceChildren();


    const loadingImage =
        document.createElement("img");


    loadingImage.src =
        HOTEL_LOADING_IMAGE;


    loadingImage.alt = "";


    loadingImage.className =
        "hotel-loading__image";


    loadingImage.setAttribute(
        "aria-hidden",
        "true"
    );


    const loadingText =
        document.createElement("span");


    loadingText.className =
        "hotel-loading__text";


    loadingText.textContent =
        "正在取得特約旅宿資料...";


    hotelElements.loading.append(
        loadingImage,
        loadingText
    );


    hotelElements.loading.setAttribute(
        "role",
        "status"
    );


    hotelElements.loading.setAttribute(
        "aria-live",
        "polite"
    );


    hotelElements.loadingText =
        loadingText;
}


function setHotelLoadingText(text) {
    if (!hotelElements.loadingText) {
        createHotelLoadingContent();
    }


    hotelElements.loadingText.textContent =
        text;


    if (!hotelElements.loading.hidden) {
        hotelElements.count.textContent =
            text;
    }
}


function waitHotelRetry(milliseconds) {
    return new Promise(
        (resolve) => {
            window.setTimeout(
                resolve,
                milliseconds
            );
        }
    );
}


function isValidHotel(hotel) {
    return (
        hotel &&
        typeof hotel === "object" &&
        Boolean(
            String(
                hotel.hotelName || ""
            ).trim()
        ) &&
        Boolean(
            String(
                hotel.details || ""
            ).trim()
        )
    );
}


function renderHotels(hotels) {
    hotelElements.list.replaceChildren();


    if (hotels.length === 0) {
        hotelElements.count.textContent =
            "目前沒有特約旅宿資料";


        setHotelState("empty");
        return;
    }


    const fragment =
        document.createDocumentFragment();


    hotels.forEach(
        (hotel, index) => {
            fragment.append(
                createHotelCard(
                    hotel,
                    index
                )
            );
        }
    );


    hotelElements.list.append(
        fragment
    );


    hotelElements.count.textContent =
        `目前共有 ${hotels.length} 間特約廠商`;


    setHotelState("success");


    requestHotelBackToTopUpdate();
}


function buildHotelJumpOptions(hotels) {
    hotelElements.jumpOptions.replaceChildren();


    hotelElements.jumpValue.textContent =
        "請選擇旅宿";


    hotelElements.jumpButton.setAttribute(
        "aria-expanded",
        "false"
    );


    hotelElements.jumpOptions.hidden =
        true;


    if (
        !Array.isArray(hotels) ||
        hotels.length === 0
    ) {
        hotelElements.jumpButton.disabled =
            true;


        console.log(
            "快速跳轉選項共 0 筆"
        );


        return;
    }


    const fragment =
        document.createDocumentFragment();


    hotels.forEach(
        (hotel, index) => {
            const hotelName =
                String(
                    hotel.hotelName || ""
                ).trim();


            if (!hotelName) {
                return;
            }


            const option =
                document.createElement(
                    "button"
                );


            option.type = "button";


            option.className =
                "hotel-jump__option";


            option.value =
                hotelName;


            option.dataset.hotelName =
                hotelName;


            option.dataset.hotelIndex =
                String(index);


            option.dataset.target =
                getHotelCardId(index);


            option.setAttribute(
                "role",
                "option"
            );


            option.setAttribute(
                "aria-selected",
                "false"
            );


            const optionName =
                document.createElement("span");


            optionName.className =
                "hotel-jump__option-name";


            optionName.textContent =
                hotelName;


            option.append(
                optionName
            );


            fragment.append(option);
        }
    );


    hotelElements.jumpOptions.append(
        fragment
    );


    const optionCount =
        hotelElements.jumpOptions
            .querySelectorAll(
                ".hotel-jump__option"
            ).length;


    hotelElements.jumpButton.disabled =
        optionCount === 0;


    console.log(
        `快速跳轉選項共 ${optionCount} 筆`
    );
}


function toggleHotelJumpMenu() {
    if (hotelElements.jumpButton.disabled) {
        return;
    }


    const isOpen =
        hotelElements.jumpButton
            .getAttribute(
                "aria-expanded"
            ) === "true";


    if (isOpen) {
        closeHotelJumpMenu();
    } else {
        openHotelJumpMenu();
    }
}


function openHotelJumpMenu() {
    const options =
        getHotelJumpOptions();


    if (options.length === 0) {
        return;
    }


    hotelElements.jumpOptions.hidden =
        false;


    hotelElements.jumpButton.setAttribute(
        "aria-expanded",
        "true"
    );


    const selectedOption =
        options.find(
            (option) =>
                option.getAttribute(
                    "aria-selected"
                ) === "true"
        );


    const focusOption =
        selectedOption || options[0];


    focusOption.focus();


    focusOption.scrollIntoView({
        block: "nearest"
    });
}


function closeHotelJumpMenu(
    restoreFocus = false
) {
    if (!hotelElements.jumpOptions) {
        return;
    }


    hotelElements.jumpOptions.hidden =
        true;


    hotelElements.jumpButton.setAttribute(
        "aria-expanded",
        "false"
    );


    if (restoreFocus) {
        hotelElements.jumpButton.focus();
    }
}


function getHotelJumpOptions() {
    return Array.from(
        hotelElements.jumpOptions
            .querySelectorAll(
                ".hotel-jump__option"
            )
    );
}


function handleHotelJumpOptionsClick(event) {
    const option =
        event.target.closest(
            ".hotel-jump__option"
        );


    if (
        !option ||
        !hotelElements.jumpOptions.contains(
            option
        )
    ) {
        return;
    }


    selectHotelJumpOption(option);
}


function selectHotelJumpOption(option) {
    const hotelName =
        option.dataset.hotelName ||
        option.value;


    const targetId =
        option.dataset.target;


    const target =
        document.getElementById(
            targetId
        );


    getHotelJumpOptions().forEach(
        (item) => {
            item.setAttribute(
                "aria-selected",
                item === option
                    ? "true"
                    : "false"
            );
        }
    );


    hotelElements.jumpValue.textContent =
        hotelName;


    closeHotelJumpMenu();


    if (!target) {
        console.warn(
            `找不到旅宿卡片：${hotelName}，ID：${targetId}`
        );


        return;
    }


    target.scrollIntoView({
        behavior: shouldReduceMotion()
            ? "auto"
            : "smooth",
        block: "start"
    });


    window.setTimeout(
        () => {
            target.focus({
                preventScroll: true
            });
        },
        shouldReduceMotion()
            ? 0
            : 450
    );
}


function handleHotelJumpOptionsKeydown(event) {
    const options =
        getHotelJumpOptions();


    if (options.length === 0) {
        return;
    }


    const currentIndex =
        options.indexOf(
            document.activeElement
        );


    if (event.key === "ArrowDown") {
        event.preventDefault();


        const nextIndex =
            currentIndex < options.length - 1
                ? currentIndex + 1
                : 0;


        options[nextIndex].focus();


        options[nextIndex].scrollIntoView({
            block: "nearest"
        });


        return;
    }


    if (event.key === "ArrowUp") {
        event.preventDefault();


        const previousIndex =
            currentIndex > 0
                ? currentIndex - 1
                : options.length - 1;


        options[previousIndex].focus();


        options[previousIndex].scrollIntoView({
            block: "nearest"
        });


        return;
    }


    if (event.key === "Home") {
        event.preventDefault();


        options[0].focus();


        options[0].scrollIntoView({
            block: "nearest"
        });


        return;
    }


    if (event.key === "End") {
        event.preventDefault();


        const lastOption =
            options[options.length - 1];


        lastOption.focus();


        lastOption.scrollIntoView({
            block: "nearest"
        });


        return;
    }


    if (
        event.key === "Enter" ||
        event.key === " "
    ) {
        event.preventDefault();


        if (currentIndex >= 0) {
            selectHotelJumpOption(
                options[currentIndex]
            );
        }
    }
}


function handleHotelDocumentClick(event) {
    if (
        hotelElements.jumpMenu &&
        !hotelElements.jumpMenu.contains(
            event.target
        )
    ) {
        closeHotelJumpMenu();
    }
}


function handleHotelDocumentKeydown(event) {
    if (
        event.key === "Escape" &&
        hotelElements.jumpButton
            .getAttribute(
                "aria-expanded"
            ) === "true"
    ) {
        closeHotelJumpMenu(true);
    }
}


function createHotelCard(
    hotel,
    index
) {
    const card =
        document.createElement(
            "article"
        );


    card.className =
        "hotel-card";


    card.id =
        getHotelCardId(index);


    card.dataset.hotelName =
        String(hotel.hotelName);


    card.dataset.hotelIndex =
        String(index);


    card.tabIndex = -1;


    const header =
        document.createElement(
            "header"
        );


    header.className =
        "hotel-card__header";


    const hotelName =
        document.createElement("h2");


    hotelName.className =
        "hotel-card__name";


    hotelName.textContent =
        String(hotel.hotelName);


    const meta =
        document.createElement("div");


    meta.className =
        "hotel-card__meta";


    meta.append(
        createHotelPeriod(hotel)
    );


    const links =
        createHotelLinks(hotel);


    if (links.childElementCount > 0) {
        meta.append(links);
    }


    header.append(
        hotelName,
        meta
    );


    const body =
        document.createElement("div");


    body.className =
        "hotel-card__body";


    body.append(
        createHotelContentSection(
            "優惠內容",
            hotel.details,
            "details"
        )
    );


    const note =
        String(
            hotel.note || ""
        ).trim();


    if (note) {
        body.append(
            createHotelContentSection(
                "注意事項",
                note,
                "note"
            )
        );
    }


    const address =
        String(
            hotel.address || ""
        ).trim();


    if (address) {
        body.append(
            createHotelAddressSection(
                address
            )
        );
    }


    card.append(
        header,
        body
    );


    return card;
}


function createHotelPeriod(hotel) {
    const period =
        document.createElement("p");


    period.className =
        "hotel-card__period";


    period.append(
        createCalendarIcon()
    );


    const label =
        document.createElement("span");


    label.className =
        "hotel-card__period-label";


    label.textContent =
        "合作期限：";


    const value =
        document.createElement("span");


    value.textContent =
        formatHotelPeriod(
            hotel.startDate,
            hotel.endDate
        );


    period.append(
        label,
        value
    );


    return period;
}


function createHotelLinks(hotel) {
    const links =
        document.createElement("div");


    links.className =
        "hotel-card__links";


    const websiteUrl =
        normalizeSafeExternalUrl(
            hotel.websiteUrl
        );


    const contractUrl =
        normalizeSafeExternalUrl(
            hotel.contractUrl
        );


    if (websiteUrl) {
        links.append(
            createHotelLink(
                "官網",
                websiteUrl,
                "website",
                String(hotel.hotelName)
            )
        );
    }


    if (contractUrl) {
        links.append(
            createHotelLink(
                "合約",
                contractUrl,
                "contract",
                String(hotel.hotelName)
            )
        );
    }


    return links;
}


function createHotelLink(
    text,
    url,
    type,
    hotelName
) {
    const link =
        document.createElement("a");


    link.className =
        `hotel-card__link hotel-card__link--${type}`;


    link.href = url;


    link.target = "_blank";


    link.rel =
        "noopener noreferrer";


    link.title =
        type === "website"
            ? `開新分頁查看${hotelName}官網`
            : `開新分頁查看${hotelName}合約`;


    const linkText =
        document.createElement("span");


    linkText.textContent = text;


    link.append(
        linkText,
        createExternalLinkIcon()
    );


    return link;
}


function createHotelContentSection(
    title,
    content,
    type
) {
    const section =
        document.createElement(
            "section"
        );


    section.className =
        `hotel-card__section hotel-card__section--${type}`;


    const heading =
        document.createElement("h3");


    heading.className =
        "hotel-card__section-title";


    heading.textContent =
        title;


    const text =
        document.createElement("p");


    text.className =
        "hotel-card__text";


    text.textContent =
        String(content || "").trim();


    section.append(
        heading,
        text
    );


    return section;
}


function createHotelAddressSection(address) {
    if (!hasMultipleAddressLines(address)) {
        return createHotelContentSection(
            "地址",
            address,
            "address"
        );
    }


    const details =
        document.createElement("details");


    details.className =
        "hotel-card__address-disclosure";


    const summary =
        document.createElement("summary");


    summary.className =
        "hotel-card__address-summary";


    const title =
        document.createElement("span");


    title.className =
        "hotel-card__address-title";


    title.textContent =
        "適用館別與地址";


    const hint =
        document.createElement("span");


    hint.className =
        "hotel-card__address-hint";


    hint.textContent =
        "點擊展開";


    const summaryText =
        document.createElement("span");


    summaryText.className =
        "hotel-card__address-summary-text";


    summaryText.append(
        title,
        hint
    );


    summary.append(
        summaryText,
        createDownArrowIcon()
    );


    const content =
        document.createElement("div");


    content.className =
        "hotel-card__address-content";


    const text =
        document.createElement("p");


    text.className =
        "hotel-card__text";


    text.textContent =
        address;


    content.append(text);


    details.append(
        summary,
        content
    );


    return details;
}


function hasMultipleAddressLines(value) {
    const lines =
        String(value)
            .replace(/\r\n/g, "\n")
            .replace(/\r/g, "\n")
            .split("\n")
            .map(
                (line) => line.trim()
            )
            .filter(Boolean);


    return lines.length > 1;
}


function formatHotelPeriod(
    startDate,
    endDate
) {
    const formattedStart =
        formatHotelDate(startDate);


    const normalizedEnd =
        String(endDate || "").trim();


    const formattedEnd =
        normalizedEnd.startsWith("2099")
            ? "永久"
            : formatHotelDate(normalizedEnd);


    if (
        formattedStart &&
        formattedEnd
    ) {
        return `${formattedStart} - ${formattedEnd}`;
    }


    if (formattedStart) {
        return `${formattedStart} - 未提供`;
    }


    if (formattedEnd) {
        return `未提供 - ${formattedEnd}`;
    }


    return "未提供";
}


function formatHotelDate(value) {
    const normalizedValue =
        String(value || "").trim();


    const match =
        normalizedValue.match(
            /^(\d{4})-(\d{2})-(\d{2})$/
        );


    return match
        ? `${match[1]}/${match[2]}/${match[3]}`
        : normalizedValue;
}


function normalizeSafeExternalUrl(value) {
    const normalizedValue =
        String(value || "")
            .trim()
            .replace(/^[\[\(\{]+/, "")
            .replace(/[\]\)\}]+$/, "")
            .trim();


    if (!normalizedValue) {
        return "";
    }


    try {
        const url =
            new URL(normalizedValue);


        if (
            url.protocol !== "https:" &&
            url.protocol !== "http:"
        ) {
            return "";
        }


        return url.href;
    } catch (error) {
        return "";
    }
}


function getHotelCardId(index) {
    return `hotel-card-${index + 1}`;
}


function shouldReduceMotion() {
    return window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;
}


function createCalendarIcon() {
    const namespace =
        "http://www.w3.org/2000/svg";


    const icon =
        document.createElementNS(
            namespace,
            "svg"
        );


    icon.classList.add(
        "hotel-card__period-icon"
    );


    icon.setAttribute(
        "viewBox",
        "0 0 24 24"
    );


    icon.setAttribute(
        "aria-hidden",
        "true"
    );


    const rectangle =
        document.createElementNS(
            namespace,
            "rect"
        );


    rectangle.setAttribute(
        "x",
        "3"
    );


    rectangle.setAttribute(
        "y",
        "5"
    );


    rectangle.setAttribute(
        "width",
        "18"
    );


    rectangle.setAttribute(
        "height",
        "16"
    );


    rectangle.setAttribute(
        "rx",
        "2"
    );


    const path =
        document.createElementNS(
            namespace,
            "path"
        );


    path.setAttribute(
        "d",
        "M16 3v4M8 3v4M3 10h18"
    );


    icon.append(
        rectangle,
        path
    );


    return icon;
}


function createExternalLinkIcon() {
    const namespace =
        "http://www.w3.org/2000/svg";


    const icon =
        document.createElementNS(
            namespace,
            "svg"
        );


    icon.classList.add(
        "hotel-card__link-icon"
    );


    icon.setAttribute(
        "viewBox",
        "0 0 24 24"
    );


    icon.setAttribute(
        "aria-hidden",
        "true"
    );


    [
        "M14 5h5v5",
        "M10 14 19 5",
        "M19 13v6H5V5h6"
    ].forEach(
        (pathValue) => {
            const path =
                document.createElementNS(
                    namespace,
                    "path"
                );


            path.setAttribute(
                "d",
                pathValue
            );


            icon.append(path);
        }
    );


    return icon;
}


function createDownArrowIcon() {
    const namespace =
        "http://www.w3.org/2000/svg";


    const icon =
        document.createElementNS(
            namespace,
            "svg"
        );


    icon.classList.add(
        "hotel-card__address-arrow"
    );


    icon.setAttribute(
        "viewBox",
        "0 0 24 24"
    );


    icon.setAttribute(
        "aria-hidden",
        "true"
    );


    const path =
        document.createElementNS(
            namespace,
            "path"
        );


    path.setAttribute(
        "d",
        "m7 10 5 5 5-5"
    );


    icon.append(path);


    return icon;
}

function requestHotelBackToTopUpdate() {
    if (hotelBackToTopTicking) {
        return;
    }


    hotelBackToTopTicking = true;


    window.requestAnimationFrame(
        () => {
            updateHotelBackToTopButton();
            hotelBackToTopTicking = false;
        }
    );
}


function updateHotelBackToTopButton() {
    if (!hotelElements.backToTop) {
        return;
    }


    const hotelCards =
        hotelElements.list
            ? hotelElements.list.querySelectorAll(
                ".hotel-card"
            )
            : [];


    if (hotelCards.length < 2) {
        setHotelBackToTopVisible(false);
        updateHotelBackToTopFooterPosition();
        return;
    }


    const secondCard =
        hotelCards[1];


    const secondCardRect =
        secondCard.getBoundingClientRect();


    const shouldShow =
        secondCardRect.top <=
        window.innerHeight * 0.88;


    setHotelBackToTopVisible(
        shouldShow
    );


    updateHotelBackToTopFooterPosition();
}


function setHotelBackToTopVisible(
    visible
) {
    if (!hotelElements.backToTop) {
        return;
    }


    if (visible) {
        hotelElements.backToTop.hidden =
            false;


        window.requestAnimationFrame(
            () => {
                hotelElements.backToTop
                    .classList.add(
                    "hotel-back-to-top--visible"
                );
            }
        );


        return;
    }


    hotelElements.backToTop
        .classList.remove(
        "hotel-back-to-top--visible"
    );


    window.setTimeout(
        () => {
            if (
                !hotelElements.backToTop
                    .classList.contains(
                        "hotel-back-to-top--visible"
                    )
            ) {
                hotelElements.backToTop.hidden =
                    true;
            }
        },
        220
    );
}


function updateHotelBackToTopFooterPosition() {
    if (!hotelElements.backToTop) {
        return;
    }


    const footerElement =
        getHotelFooterElement();


    if (!footerElement) {
        hotelElements.backToTop.style
            .setProperty(
                "--hotel-back-top-bottom",
                "24px"
            );


        return;
    }


    const footerRect =
        footerElement.getBoundingClientRect();


    const footerVisibleHeight =
        Math.max(
            0,
            window.innerHeight -
            Math.max(
                0,
                footerRect.top
            )
        );


    const bottomOffset =
        footerVisibleHeight > 0
            ? footerVisibleHeight + 20
            : 24;


    hotelElements.backToTop.style
        .setProperty(
            "--hotel-back-top-bottom",
            `${bottomOffset}px`
        );
}


function getHotelFooterElement() {
    if (!hotelElements.footer) {
        return null;
    }


    if (
        hotelElements.footer.shadowRoot
    ) {
        const shadowFooter =
            hotelElements.footer.shadowRoot
                .querySelector(
                    "footer"
                );


        if (shadowFooter) {
            return shadowFooter;
        }
    }


    return hotelElements.footer;
}


function handleHotelBackToTop() {
    closeHotelJumpMenu();


    if (shouldReduceMotion()) {
        window.scrollTo(
            0,
            0
        );


        return;
    }


    animateHotelScrollToTop(
        1200
    );
}


function animateHotelScrollToTop(
    duration
) {
    const startPosition =
        window.scrollY ||
        document.documentElement.scrollTop ||
        0;


    if (startPosition <= 0) {
        return;
    }


    const startTime =
        performance.now();


    function step(currentTime) {
        const elapsedTime =
            currentTime -
            startTime;


        const progress =
            Math.min(
                elapsedTime / duration,
                1
            );


        const easedProgress =
            easeHotelScrollProgress(
                progress
            );


        window.scrollTo(
            0,
            startPosition *
            (1 - easedProgress)
        );


        if (progress < 1) {
            window.requestAnimationFrame(
                step
            );
        } else {
            window.scrollTo(
                0,
                0
            );


            const pageTitle =
                document.querySelector(
                    "#hotel-page-title"
                );


            if (pageTitle) {
                pageTitle.setAttribute(
                    "tabindex",
                    "-1"
                );


                pageTitle.focus({
                    preventScroll: true
                });
            }
        }
    }


    window.requestAnimationFrame(
        step
    );
}


function easeHotelScrollProgress(
    progress
) {
    if (progress < 0.5) {
        return 4 *
            progress *
            progress *
            progress;
    }


    return 1 -
        Math.pow(
            -2 * progress + 2,
            3
        ) / 2;
}


function setHotelState(state) {
    hotelElements.loading.hidden =
        state !== "loading";


    hotelElements.error.hidden =
        state !== "error";


    hotelElements.empty.hidden =
        state !== "empty";


    hotelElements.jumpButton.disabled =
        state !== "success" ||
        allHotels.length === 0;


    if (state !== "success") {
        closeHotelJumpMenu();
    }


    if (state === "loading") {
        hotelElements.list.replaceChildren();


        hotelElements.jumpOptions.replaceChildren();


        hotelElements.jumpValue.textContent =
            "請選擇旅宿";


        if (hotelElements.loadingText) {
            hotelElements.count.textContent =
                hotelElements.loadingText.textContent;
        } else {
            hotelElements.count.textContent =
                "正在取得特約旅宿資料...";
        }
    }


    if (state === "error") {
        hotelElements.list.replaceChildren();


        hotelElements.count.textContent =
            "特約旅宿資料載入失敗";
    }
}