document.addEventListener("DOMContentLoaded", function() {
    const CONFIG = {
        selector: "[data-voucher-locked]",
        password: "legrand",
        storageKey: "raritan-ewc-voucher-unlocked"
    };

    const lockedCards = Array.from(document.querySelectorAll(CONFIG.selector));

    if (lockedCards.length === 0) {
        return;
    }

    if (sessionStorage.getItem(CONFIG.storageKey) === "true") {
        unlockAllVouchers(false);
        return;
    }

    lockedCards.forEach(function(card) {
        createVoucherLock(card);
    });

    function createVoucherLock(card) {
        const imageFrame = card.querySelector(".voucher-card__image-frame");

        if (!imageFrame || imageFrame.querySelector(".voucher-lock")) {
            return;
        }

        imageFrame.classList.add("voucher-card__image-frame--locked");

        const lock = document.createElement("div");
        lock.className = "voucher-lock";

        const panel = document.createElement("form");
        panel.className = "voucher-lock__panel";
        panel.setAttribute("novalidate", "");

        const title = document.createElement("p");
        title.className = "voucher-lock__title";
        title.textContent = "此電子憑證已鎖定";

        const description = document.createElement("p");
        description.className = "voucher-lock__description";
        description.textContent = "輸入集團英文名（七字母）解鎖";

        const inputGroup = document.createElement("div");
        inputGroup.className = "voucher-lock__input-group";

        const input = document.createElement("input");
        input.className = "voucher-lock__input";
        input.type = "text";
        input.inputMode = "text";
        input.autocomplete = "off";
        input.autocapitalize = "none";
        input.spellcheck = false;
        input.maxLength = 7;
        input.placeholder = "請輸入七字英文";
        input.setAttribute("aria-label", "集團英文名稱");

        const button = document.createElement("button");
        button.className = "voucher-lock__button";
        button.type = "submit";
        button.textContent = "解鎖";

        const message = document.createElement("p");
        message.className = "voucher-lock__message";
        message.setAttribute("aria-live", "polite");

        inputGroup.append(input, button);
        panel.append(title, description, inputGroup, message);
        lock.appendChild(panel);
        imageFrame.appendChild(lock);

        panel.addEventListener("submit", function(event) {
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

            button.disabled = true;
            button.textContent = "載入中";
            message.textContent = "";

            unlockAllVouchers(true).then(function(success) {
                if (success) {
                    sessionStorage.setItem(CONFIG.storageKey, "true");
                    return;
                }

                button.disabled = false;
                button.textContent = "解鎖";
                showError("清晰版圖片載入失敗，請重新整理後再試");
            });
        });

        input.addEventListener("input", function() {
            input.value = input.value.replace(/[^a-zA-Z]/g, "").slice(0, 7);
            clearError();
        });

        function showError(text) {
            message.textContent = text;
            input.classList.add("voucher-lock__input--error");
            input.setAttribute("aria-invalid", "true");
        }

        function clearError() {
            message.textContent = "";
            input.classList.remove("voucher-lock__input--error");
            input.removeAttribute("aria-invalid");
        }
    }

    function unlockAllVouchers(useAnimation) {
        const tasks = lockedCards.map(function(card) {
            return unlockVoucher(card, useAnimation);
        });

        return Promise.all(tasks).then(function(results) {
            return results.every(function(result) {
                return result;
            });
        });
    }

    function unlockVoucher(card, useAnimation) {
        return new Promise(function(resolve) {
            const imageFrame = card.querySelector(".voucher-card__image-frame");
            const image = card.querySelector(".voucher-card__image");
            const lock = card.querySelector(".voucher-lock");

            if (!imageFrame || !image) {
                resolve(false);
                return;
            }

            const originalSrc = image.getAttribute("data-original-src");

            if (!originalSrc) {
                resolve(false);
                return;
            }

            const clearImage = new Image();

            clearImage.onload = function() {
                image.classList.add("voucher-card__image--loading");
                image.src = originalSrc;

                image.addEventListener("load", function handleImageLoad() {
                    image.removeEventListener("load", handleImageLoad);
                    image.classList.remove("voucher-card__image--loading");
                    imageFrame.classList.remove("voucher-card__image-frame--locked");
                    imageFrame.classList.add("voucher-card__image-frame--unlocked");

                    if (lock) {
                        if (useAnimation) {
                            lock.classList.add("voucher-lock--unlocking");

                            window.setTimeout(function() {
                                lock.remove();
                            }, 350);
                        } else {
                            lock.remove();
                        }
                    }

                    resolve(true);
                });

                if (image.complete) {
                    image.dispatchEvent(new Event("load"));
                }
            };

            clearImage.onerror = function() {
                resolve(false);
            };

            clearImage.src = originalSrc;
        });
    }
});