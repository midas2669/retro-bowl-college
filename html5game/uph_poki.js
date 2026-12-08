console.log("Poki wrapper load");
///~
function poki_init_raw() {
    console.log("Poki wrapper init");
    // fix GMS1 bug with iframes
    var ctr = document.getElementById("gm4html5_div_id");
    if (ctr && !ctr.frames) ctr.frames = [];
    poki_install_quick_settings();
    return 0;
}
///~
function poki_script_closure_raw(self, other, script, custom) {
    return function(result) {
        window.gml_Script_gmcallback_poki_closure(self, other, script, result, custom);
    };
}

function poki_is_blocked() {
    return !window.PokiSDK_OK;
}

function poki_gameplay_start() {
    if (window.PokiSDK) window.PokiSDK.gameplayStart();
}

function poki_gameplay_stop() {
    if (window.PokiSDK) window.PokiSDK.gameplayStop();
}

function poki_happy_time(magnitude) {
    if (window.PokiSDK) window.PokiSDK.happyTime(magnitude);
}

// Ads are enabled by default to preserve the existing behavior. The quick
// settings panel can disable them and the choice persists across page loads.
var POKI_ADS_ENABLED_KEY = "retroBowlCollege.adsEnabled";
function poki_get_ads_enabled() {
    try {
        return window.localStorage.getItem(POKI_ADS_ENABLED_KEY) !== "false";
    } catch (error) {
        return true;
    }
}

function poki_set_ads_enabled(enabled) {
    var isEnabled = enabled === true || enabled === 1 || enabled === "true";
    try {
        window.localStorage.setItem(POKI_ADS_ENABLED_KEY, isEnabled ? "true" : "false");
    } catch (error) {
        // Keep the current-session choice when storage is unavailable.
    }
    window.PokiAdsEnabled = isEnabled;
    return isEnabled;
}

function poki_ads_are_enabled() {
    if (typeof window.PokiAdsEnabled === "boolean") return window.PokiAdsEnabled;
    window.PokiAdsEnabled = poki_get_ads_enabled();
    return window.PokiAdsEnabled;
}

function poki_run_ad_break(requestBreak, fn) {
    var called = false;
    function finish(result) {
        if (called) return;
        called = true;
        if (typeof fn === "function") fn(result);
    }

    if (!poki_ads_are_enabled() || !window.PokiSDK || typeof requestBreak !== "function") {
        setTimeout(function() { finish(false); }, 0);
        return;
    }

    try {
        Promise.resolve(requestBreak()).then(
            function() { finish(true); },
            function() { finish(false); }
        );
    } catch (error) {
        finish(false);
    }
}

///~
function poki_commercial_break_raw(fn) {
    poki_run_ad_break(function() { return window.PokiSDK.commercialBreak(); }, fn);
}

///~
function poki_rewarded_break_raw(fn) {
    poki_run_ad_break(function() { return window.PokiSDK.rewardedBreak(); }, fn);
}

// Apply a finite integer adjustment to the coach's currency. Removals are
// capped at the current balance, so the balance cannot become negative.
function poki_adjust_coins_raw(amount) {
    if (!Number.isSafeInteger(amount) || amount === 0 ||
        typeof GetWithArray !== "function" || typeof YYASSET_REF !== "function") return false;

    try {
        var masters = GetWithArray(YYASSET_REF(0x00000062));
        if (!masters) return false;
        var adjusted = false;
        for (var id in masters) {
            if (!Object.prototype.hasOwnProperty.call(masters, id)) continue;
            var master = masters[id];
            if (master && typeof master.gmlcoach_credit === "number") {
                master.gmlcoach_credit = Math.max(0, master.gmlcoach_credit + amount);
                adjusted = true;
            }
        }
        return adjusted;
    } catch (error) {
        return false;
    }
}

function poki_install_quick_settings() {
    if (window.PokiQuickSettingsInstalled) return;
    window.PokiQuickSettingsInstalled = true;

    function buildPanel() {
        if (!document.body || document.getElementById("poki-quick-settings")) return;

        var style = document.createElement("style");
        style.textContent = "#poki-quick-settings{position:fixed;z-index:2147483647;top:16px;right:16px;width:270px;padding:14px;background:rgba(18,20,30,.97);color:#fff;border:2px solid #fff;border-radius:8px;box-shadow:0 4px 18px #000;display:none;font:14px/1.4 Arial,sans-serif}#poki-quick-settings.open{display:block}#poki-quick-settings h2{font-size:16px;margin:0 0 12px}#poki-quick-settings label{display:flex;align-items:center;gap:9px;margin:10px 0;cursor:pointer}#poki-quick-settings input[type=checkbox]{width:18px;height:18px;accent-color:#58c46b}#poki-quick-settings input[type=number]{box-sizing:border-box;width:100%;margin:4px 0 8px;padding:7px;background:#fff;color:#111;border:1px solid #9298a5;border-radius:4px}#poki-quick-settings .hint{font-size:11px;color:#c5c8d0;margin-top:10px}#poki-quick-settings .status{min-height:16px;font-size:12px;color:#9be7a5}#poki-quick-settings button{background:#303748;color:#fff;border:1px solid #aeb4c2;border-radius:4px;padding:5px 9px;cursor:pointer}#poki-quick-settings .close{float:right}#poki-quick-settings .coin-actions{display:flex;gap:8px;margin-bottom:10px}";
        document.head.appendChild(style);

        var panel = document.createElement("section");
        panel.id = "poki-quick-settings";
        panel.setAttribute("role", "dialog");
        panel.setAttribute("aria-label", "Quick settings");
        panel.innerHTML = '<button type="button" class="close" id="poki-quick-close" aria-label="Close">Close</button><h2>Quick settings</h2><label><input id="poki-ads-toggle" type="checkbox"> Ads enabled</label><label><input id="poki-coins-toggle" type="checkbox"> Coin bonus (+1,000)</label><label for="poki-coin-amount">Custom coin amount</label><input id="poki-coin-amount" type="number" min="1" step="1" value="1000" inputmode="numeric"><div class="coin-actions"><button type="button" id="poki-coins-add">Add coins</button><button type="button" id="poki-coins-remove">Remove coins</button></div><div id="poki-quick-status" class="status" aria-live="polite"></div><div class="hint">Press Right Shift to open or close</div>';
        document.body.appendChild(panel);

        var adsToggle = document.getElementById("poki-ads-toggle");
        var coinsToggle = document.getElementById("poki-coins-toggle");
        var coinAmount = document.getElementById("poki-coin-amount");
        var status = document.getElementById("poki-quick-status");
        adsToggle.checked = poki_ads_are_enabled();
        adsToggle.addEventListener("change", function() {
            poki_set_ads_enabled(adsToggle.checked);
            status.textContent = adsToggle.checked ? "Ads enabled." : "Ads disabled.";
        });

        function adjustCoins(direction) {
            var amount = Number(coinAmount.value);
            if (!Number.isSafeInteger(amount) || amount < 1) {
                status.textContent = "Enter a whole number greater than zero.";
                coinAmount.focus();
                return;
            }
            var succeeded = poki_adjust_coins_raw(direction * amount);
            status.textContent = succeeded
                ? (direction > 0 ? "Added " : "Removed ") + amount.toLocaleString() + " coins."
                : "Could not access the game currency right now.";
        }

        coinsToggle.addEventListener("change", function() {
            if (coinsToggle.checked) adjustCoins(1);
            // Treat the toggle as a one-shot action, not an ongoing multiplier.
            coinsToggle.checked = false;
        });
        document.getElementById("poki-coins-add").addEventListener("click", function() {
            adjustCoins(1);
        });
        document.getElementById("poki-coins-remove").addEventListener("click", function() {
            adjustCoins(-1);
        });
        document.getElementById("poki-quick-close").addEventListener("click", function() {
            panel.classList.remove("open");
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", buildPanel, { once: true });
    } else {
        buildPanel();
    }

    document.addEventListener("keydown", function(event) {
        if (event.code !== "ShiftRight" || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
        buildPanel();
        var panel = document.getElementById("poki-quick-settings");
        if (panel) panel.classList.toggle("open");
        event.preventDefault();
        event.stopPropagation();
    }, true);
}

/// https://yal.cc/gamemaker-html5-loading-bar-extended/
var inst = { };
///~
function poki_loadbar(ctx, width, height, total, current, image) {
    if (window.PokiSDK) { // if you have your own loadbar, just copy this block in there
        if (window.PokiSDK_loadState == 0) {
            window.PokiSDK_isLoading = 1;
            window.PokiSDK.gameLoadingStart();
        }
        window.PokiSDK.gameLoadingProgress({ percentageDone: current/total });
        if (current >= total && window.PokiSDK_loadState != 2) {
            window.PokiSDK_loadState = 2;
            window.PokiSDK.gameLoadingFinished();
        }
    }
    
    function getv(s) {
        if (window.gml_Script_gmcallback_poki_loadbar) {
            return window.gml_Script_gmcallback_poki_loadbar(inst, null,
                s, current, total,
                width, height, image ? image.width : 0, image ? image.height : 0);
        } else return undefined;
    }
    function getf(s, d) {
        var r = getv(s);
        return typeof(r) == "number" ? r : d;
    }
    function getw(s, d) {
        var r = getv(s);
        return r && r.constructor == Array ? r : d;
    }
    function getc(s, d) {
        var r = getv(s);
        if (typeof(r) == "number") {
            r = r.toString(16);
            while (r.length < 6) r = "0" + r;
            return "#" + r;
        } else if (typeof(r) == "string") {
            return r;
        } else return d;
    }
    // get parameters:
    var backgroundColor = getc("background_color", "#FFFFFF");
    var barBackgroundColor = getc("bar_background_color", "#FFFFFF");
    var barForegroundColor = getc("bar_foreground_color", "#242238");
    var barBorderColor = getc("bar_border_color", "#242238");
    var barWidth = getf("bar_width", Math.round(width * 0.6));
    var barHeight = getf("bar_height", 20);
    var barBorderWidth = getf("bar_border_width", 2);
    var barOffset = getf("bar_offset", 10);
    // background:
    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, width, height);
    // image:
    var totalHeight, barTop;
    if (image != null) {
        var rect = getw("image_rect");
        if (!rect) rect = [0, 0, image.width, image.height];
        totalHeight = rect[3] + barOffset + barHeight;
        var image_y = (height - totalHeight) >> 1;
        ctx.drawImage(image, rect[0], rect[1], rect[2], rect[3],
            (width - rect[2]) >> 1, image_y, rect[2], rect[3]);
        barTop = image_y + rect[3] + barOffset;
    } else barTop = (height - barHeight) >> 1;
    // bar border:
    var barLeft = (width - barWidth) >> 1;
    ctx.fillStyle = barBorderColor;
    ctx.fillRect(barLeft, barTop, barWidth, barHeight);
    //
    var barInnerLeft = barLeft + barBorderWidth;
    var barInnerTop = barTop + barBorderWidth;
    var barInnerWidth = barWidth - barBorderWidth * 2;
    var barInnerHeight = barHeight - barBorderWidth * 2;
    // bar background:
    ctx.fillStyle = barBackgroundColor;
    ctx.fillRect(barInnerLeft, barInnerTop, barInnerWidth, barInnerHeight);
    // bar foreground:
    var barLoadedWidth = Math.round(barInnerWidth * current / total);
    ctx.fillStyle = barForegroundColor;
    ctx.fillRect(barInnerLeft, barInnerTop, barLoadedWidth, barInnerHeight);
}

///~
function poki_get_team_raw() {
    return window.PokiSDK ? window.PokiSDK.getURLParam('team') : null;
}

function poki_set_team_raw(team) {
    return window.parent.postMessage({type: 'RetroBowl_teamSwitch', content: { team: team }}, '*');
}
