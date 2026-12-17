/* ============================================================
   Blood Bridge: تحسينات تجربة الاستخدام (UX) على كل الصفحات
   ============================================================ */
(function () {
    "use strict";
    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var tr = function (k) { return typeof __ === "function" ? __(k) : k; };
    var ready = function (fn) { document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", fn) : fn(); };

    /* ---------- 1) رسايل النجاح والخطأ كإشعارات منبثقة (Toasts) ---------- */
    function stack() {
        var s = document.getElementById("toastStack");
        if (!s) {
            s = document.createElement("div");
            s.id = "toastStack"; s.className = "toast-stack"; s.setAttribute("aria-live", "polite");
            document.body.appendChild(s);
        }
        return s;
    }
    function toast(message, kind) {
        kind = kind || "info";
        var icons = { success: "bi-check-circle-fill", danger: "bi-exclamation-triangle-fill", info: "bi-info-circle-fill" };
        var t = document.createElement("div");
        t.className = "bb-toast " + kind;
        t.setAttribute("role", kind === "danger" ? "alert" : "status");
        t.innerHTML = '<i class="bi ' + (icons[kind] || icons.info) + '" aria-hidden="true"></i><div class="msg"></div>' +
            '<button type="button" class="btn-close" aria-label="' + tr("Close") + '"></button><span class="bar"></span>';
        t.querySelector(".msg").textContent = message;
        var dur = kind === "danger" ? 9000 : 5000, timer = null;
        t.style.setProperty("--dur", dur + "ms");
        var close = function () {
            clearTimeout(timer); t.classList.remove("show"); t.classList.add("hide");
            setTimeout(function () { t.remove(); }, 300);
        };
        var arm = function (ms) { clearTimeout(timer); timer = setTimeout(close, ms); };
        t.querySelector(".btn-close").addEventListener("click", close);
        t.addEventListener("mouseenter", function () { clearTimeout(timer); t.classList.add("paused"); });
        t.addEventListener("mouseleave", function () { t.classList.remove("paused"); arm(2500); });
        stack().appendChild(t);
        requestAnimationFrame(function () { t.classList.add("show"); });
        arm(dur);
        return t;
    }
    window.bbToast = toast;

    ready(function () {
        document.querySelectorAll("[data-toast]").forEach(function (a) {
            var kind = a.classList.contains("alert-danger") ? "danger" : a.classList.contains("alert-success") ? "success" : "info";
            var box = a.querySelector("div");
            toast((box || a).textContent.trim(), kind);
            a.remove();
        });
    });

    /* ---------- 2) حالة تحميل على زرار الإرسال + منع الضغط المزدوج ---------- */
    document.addEventListener("submit", function (e) {
        var f = e.target;
        if (!(f instanceof HTMLFormElement) || e.defaultPrevented) return;
        if ((f.getAttribute("method") || "get").toLowerCase() !== "post" || f.hasAttribute("data-no-loading")) return;
        if (f.dataset.submitting === "1") { e.preventDefault(); return; }
        f.dataset.submitting = "1";
        var btn = e.submitter || f.querySelector('button[type="submit"], button:not([type])');
        // مهم: مبنعملش disabled عشان قيمة الزرار (name/value) تتبعت مع الفورم
        if (btn && btn.tagName === "BUTTON" && !btn.classList.contains("icon-btn")) {
            btn.classList.add("is-loading"); btn.setAttribute("aria-busy", "true");
            var sp = document.createElement("span"); sp.className = "btn-spinner"; sp.setAttribute("aria-hidden", "true");
            btn.prepend(sp);
        }
        setTimeout(function () { delete f.dataset.submitting; }, 30000);
    });
    window.addEventListener("pageshow", function (e) {
        if (!e.persisted) return;
        document.querySelectorAll("form[data-submitting]").forEach(function (f) { delete f.dataset.submitting; });
        document.querySelectorAll(".btn.is-loading").forEach(function (b) { b.classList.remove("is-loading"); b.removeAttribute("aria-busy"); var s = b.querySelector(".btn-spinner"); if (s) s.remove(); });
    });

    /* ---------- 3) كلمة المرور: إظهار/إخفاء + مقياس القوة (data-strength) ---------- */
    function strength(v) {
        if (!v) return 0;
        var s = 0;
        if (v.length >= 6) s++;
        if (v.length >= 10) s++;
        if (/[a-z]/.test(v) && /[A-Z]/.test(v)) s++;
        if (/\d/.test(v) && /[^A-Za-z0-9]/.test(v)) s++;
        return Math.max(1, Math.min(4, s));
    }
    ready(function () {
        var labels = ["", tr("Weak"), tr("Fair"), tr("Good"), tr("Strong")];
        document.querySelectorAll('input[type="password"]').forEach(function (inp) {
            if (inp.dataset.pwEnhanced) return;
            inp.dataset.pwEnhanced = "1";
            var wrap = document.createElement("div"); wrap.className = "pw-field";
            inp.parentNode.insertBefore(wrap, inp); wrap.appendChild(inp);
            var btn = document.createElement("button");
            btn.type = "button"; btn.className = "pw-toggle"; btn.setAttribute("aria-pressed", "false");
            btn.setAttribute("aria-label", tr("Show password")); btn.innerHTML = '<i class="bi bi-eye" aria-hidden="true"></i>';
            wrap.appendChild(btn);
            btn.addEventListener("click", function () {
                var show = inp.type === "password";
                inp.type = show ? "text" : "password";
                btn.setAttribute("aria-pressed", show ? "true" : "false");
                btn.setAttribute("aria-label", tr(show ? "Hide password" : "Show password"));
                btn.firstChild.className = show ? "bi bi-eye-slash" : "bi bi-eye";
            });
            if (inp.hasAttribute("data-strength")) {
                var m = document.createElement("div");
                m.className = "pw-meter"; m.setAttribute("aria-live", "polite"); m.style.visibility = "hidden";
                m.innerHTML = '<div class="segs"><i></i><i></i><i></i><i></i></div><span></span>';
                wrap.after(m);
                inp.addEventListener("input", function () {
                    var sc = strength(inp.value);
                    m.dataset.score = sc; m.style.visibility = sc ? "visible" : "hidden";
                    m.querySelector("span").textContent = labels[sc];
                });
            }
        });
    });

    /* ---------- 4) الجداول: ترتيب بالضغط على عنوان العمود ---------- */
    ready(function () {
        var asc = tr("Sort by this column");
        document.querySelectorAll(".content table.table").forEach(function (tbl) {
            if (tbl.hasAttribute("data-no-sort") || !tbl.tHead || !tbl.tBodies.length) return;
            var head = tbl.tHead.rows[0], body = tbl.tBodies[0];
            if (!head || body.rows.length < 3) return;
            if (body.querySelector("[colspan], [rowspan]")) return;
            Array.prototype.forEach.call(head.cells, function (th, idx) {
                if (!th.textContent.trim() || th.colSpan > 1) return;
                th.classList.add("sortable"); th.tabIndex = 0; th.setAttribute("aria-sort", "none"); th.title = asc;
                var go = function () {
                    var dir = th.getAttribute("aria-sort") === "ascending" ? "descending" : "ascending";
                    Array.prototype.forEach.call(head.cells, function (h) { if (h.hasAttribute("aria-sort")) h.setAttribute("aria-sort", "none"); });
                    th.setAttribute("aria-sort", dir);
                    var val = function (r) {
                        var c = r.cells[idx]; if (!c) return "";
                        var t = c.querySelector("time[data-utc]");
                        return t ? (Date.parse(t.dataset.utc) || 0) : c.textContent.trim();
                    };
                    var num = function (v) { return typeof v === "number" ? v : (/^-?[\d.,]+$/.test(v) ? parseFloat(v.replace(/,/g, "")) : NaN); };
                    var rows = Array.prototype.slice.call(body.rows);
                    rows.sort(function (a, b) {
                        var x = val(a), y = val(b), nx = num(x), ny = num(y), r;
                        r = (!isNaN(nx) && !isNaN(ny)) ? nx - ny : String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: "base" });
                        return dir === "ascending" ? r : -r;
                    });
                    rows.forEach(function (r) { body.appendChild(r); });
                };
                th.addEventListener("click", go);
                th.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
            });
        });
    });

    /* ---------- 5) القايمة الجانبية: طي وتوسيع (بتتحفظ في localStorage باسم bbSidebar) ---------- */
    (function () {
        var root = document.documentElement;
        var sync = function () {
            var on = root.classList.contains("sb-collapsed"), b = document.getElementById("sidebarCollapse");
            if (!b) return;
            b.setAttribute("aria-pressed", on ? "true" : "false");
            var label = tr(on ? "Expand menu" : "Collapse menu");
            b.setAttribute("aria-label", label); b.title = label;
        };
        ready(function () {
            document.querySelectorAll(".sidebar .nav-link, .sidebar .nav-sub-link").forEach(function (a) {
                if (!a.title) a.title = a.textContent.replace(/\s+/g, " ").trim();
            });
            var btn = document.getElementById("sidebarCollapse");
            if (btn) btn.addEventListener("click", function () {
                var on = !root.classList.contains("sb-collapsed");
                root.classList.toggle("sb-collapsed", on);
                try { localStorage.setItem("bbSidebar", on ? "1" : "0"); } catch (e) { }
                sync();
            });
            sync();
        });
        // لما القايمة مطوية، "Users" بتفتح الصفحة على طول (مفيش قايمة فرعية تتفتح)
        document.addEventListener("click", function (e) {
            if (!root.classList.contains("sb-collapsed")) return;
            var a = e.target.closest(".sidebar .nav-parent[data-href]");
            if (a) { e.preventDefault(); e.stopPropagation(); window.location.href = a.dataset.href; }
        }, true);
    })();

    /* ---------- 6) عدّاد الحروف، الوقت النسبي، التركيز على الخطأ، التغييرات غير المحفوظة، زر الأعلى ---------- */
    ready(function () {
        document.querySelectorAll("textarea[maxlength]").forEach(function (t) {
            var max = parseInt(t.getAttribute("maxlength"), 10); if (!max) return;
            var c = document.createElement("div"); c.className = "char-count"; t.after(c);
            var upd = function () { var n = t.value.length; c.textContent = n + " / " + max; c.classList.toggle("warn", n >= max * 0.9); };
            t.addEventListener("input", upd); upd();
        });

        var lang = window.BB && BB.lang === "ar" ? "ar-EG-u-nu-latn" : undefined;
        if (window.Intl && Intl.RelativeTimeFormat) {
            var rtf = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
            document.querySelectorAll("time[data-relative], .timeline-row time[data-utc]").forEach(function (el) {
                var d = new Date(el.dataset.utc); if (isNaN(d)) return;
                var diff = (d - Date.now()) / 1000, abs = Math.abs(diff);
                if (abs > 7 * 86400) return;
                var v, u;
                if (abs < 60) { v = Math.round(diff); u = "second"; }
                else if (abs < 3600) { v = Math.round(diff / 60); u = "minute"; }
                else if (abs < 86400) { v = Math.round(diff / 3600); u = "hour"; }
                else { v = Math.round(diff / 86400); u = "day"; }
                el.title = el.textContent; el.textContent = rtf.format(v, u);
            });
        }

        var bad = document.querySelector(".input-validation-error");
        var behavior = reduceMotion ? "auto" : "smooth";
        if (bad) { try { bad.focus({ preventScroll: true }); } catch (e) { } bad.scrollIntoView({ block: "center", behavior: behavior }); }
        else { var al = document.querySelector("form .alert-danger[role=alert]"); if (al) al.scrollIntoView({ block: "center", behavior: behavior }); }

        document.querySelectorAll("form[data-warn-unsaved]").forEach(function (f) {
            var dirty = false;
            f.addEventListener("input", function () { dirty = true; });
            f.addEventListener("change", function () { dirty = true; });
            f.addEventListener("submit", function () { dirty = false; });
            window.addEventListener("beforeunload", function (e) { if (dirty) { e.preventDefault(); e.returnValue = ""; } });
        });

        var top = document.createElement("button");
        top.type = "button"; top.className = "to-top"; top.setAttribute("aria-label", tr("Back to top"));
        top.innerHTML = '<i class="bi bi-arrow-up" aria-hidden="true"></i>';
        document.body.appendChild(top);
        top.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: behavior }); });
        var onScroll = function () { top.classList.toggle("show", window.scrollY > 600); };
        window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
    });
})();
