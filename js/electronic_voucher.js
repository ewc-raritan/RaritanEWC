document.addEventListener("DOMContentLoaded", function() {
    const CONFIG = {
        selector: "[data-voucher-locked]",
        password: "legrand",
        storageKey: "raritan-ewc-voucher-unlocked"
    };

    const lockedCards = Array.from(document.querySelectorAll(CONFIG.selector));
    const form = document.getElementById("voucher-unlock-form");
    const input = document.getElementById("voucher-unlock-input");
    const button = document.getElementById("voucher-unlock-button");
    const message = document.getElementById("voucher-unlock-message");
    const successPanel = document.getElementById("voucher-unlock-success");

    if (
        lockedCards.length === 0 ||
        !form ||
        !input ||
        !button ||
        !message ||
        !successPanel
    ) {
        return;
    }

    if (sessionStorage.getItem(CONFIG.storageKey) === "true") {
        setLoadingState(true);

        unlockAllVouchers().then(function(success) {
            if (success) {
                showUnlockedState();
                return;
            }

            sessionStorage.removeItem(CONFIG.storageKey);
            setLoadingState(false);
            showError("清晰版圖片載入失敗，請重新整理後再試");
        });
    }

    form.addEventListener("submit", function(event) {
        event.preventDefault();

        const inputValue = input.value.trim();
        const value = inputValue.toLowerCase();

        if (!/^[a-zA-Z]{7}$/.test(inputValue)) {
            showError("請輸入七字英文");
            return;
        }

        if (value !== CONFIG.password) {
            showError("集團英文名稱不正確，請重新輸入");
            input.select();
            return;
        }

        clearError();
        setLoadingState(true);

        unlockAllVouchers().then(function(success) {
            if (success) {
                sessionStorage.setItem(CONFIG.storageKey, "true");
                showUnlockedState();
                return;
            }

            setLoadingState(false);
            showError("清晰版圖片載入失敗，請重新整理後再試");
        });
    });

    input.addEventListener("input", function() {
        input.value = input.value.replace(/[^a-zA-Z]/g, "").slice(0, 7);
        clearError();
    });

    function showError(text) {
        message.textContent = text;
        input.classList.add("voucher-unlock__input--error");
        input.setAttribute("aria-invalid", "true");
    }

    function clearError() {
        message.textContent = "";
        input.classList.remove("voucher-unlock__input--error");
        input.removeAttribute("aria-invalid");
    }

    function setLoadingState(isLoading) {
        input.disabled = isLoading;
        button.disabled = isLoading;
        button.textContent = isLoading ? "載入中" : "解鎖全部";
    }

    function showUnlockedState() {
        form.hidden = true;
        form.style.display = "none";
        successPanel.hidden = false;
    }

    function unlockAllVouchers() {
        const tasks = lockedCards.map(function(card) {
            return unlockVoucher(card);
        });

        return Promise.all(tasks).then(function(results) {
            return results.every(function(result) {
                return result;
            });
        });
    }

    function unlockVoucher(card) {
        return new Promise(function(resolve) {
            const imageFrame = card.querySelector(".voucher-card__image-frame");
            const image = card.querySelector(".voucher-card__image");

            if (!imageFrame || !image) {
                resolve(false);
                return;
            }

            const originalSrc = image.getAttribute("data-original-src");

            if (!originalSrc) {
                resolve(false);
                return;
            }

            if (image.getAttribute("src") === originalSrc && image.complete && image.naturalWidth > 0) {
                imageFrame.classList.remove("voucher-card__image-frame--locked");
                resolve(true);
                return;
            }

            const clearImage = new Image();

            clearImage.onload = function() {
                image.onload = function() {
                    image.onload = null;
                    image.onerror = null;

                    imageFrame.classList.remove("voucher-card__image-frame--locked");
                    resolve(true);
                };

                image.onerror = function() {
                    image.onload = null;
                    image.onerror = null;
                    resolve(false);
                };

                image.src = originalSrc;

                if (image.complete) {
                    if (image.naturalWidth > 0) {
                        image.onload();
                    } else {
                        image.onerror();
                    }
                }
            };

            clearImage.onerror = function() {
                resolve(false);
            };

            clearImage.src = originalSrc;
        });
    }
});