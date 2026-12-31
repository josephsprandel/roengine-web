/*! roengine.com — "Questions? Ask us" chat. One corner button; the panel opens only when the visitor clicks it.
 *
 * The answers come from RO Engine's admin app (app.roengine.com/api/sales-chat/*, roengine-admin in the roengine
 * repo), which reads this site's own pages. Customer-initiated only (owner, 2026-12-13: "not annoying"): no auto-open,
 * no greeting bubble, no sound, no badge. The chat is kept in sessionStorage, so it survives moving between pages in
 * the same tab and is gone when the tab closes; it never reopens by itself.
 *
 * If the server has the chat switched off (SALES_CHAT_ENABLED), /status answers 404 and the button never appears.
 * "Ask the shop owner" posts to this site's own /form.php (same as the question form), with source = website chat.
 * Tracking: ChatOpen (Meta, custom) + chat_open (GA4) on the first open per tab; Lead on a sent contact form, as the
 * question form; the trial button is a plain app.roengine.com/signup link, so each page's existing click listener
 * fires InitiateCheckout for it (not fired again here).
 */
(function () {
  "use strict";
  if (window.__roeSalesChat) return;
  window.__roeSalesChat = true;

  var script = document.currentScript;
  var API = (script && script.getAttribute("data-api")) || "https://app.roengine.com/api/sales-chat";
  var FORM_URL = (script && script.getAttribute("data-form")) || "/form.php";
  var CONTACT = "support@roengine.com";
  var STORE = "roe-sales-chat-v1";
  var STATUS = "roe-sales-chat-status";
  var OPENED = "roe-sales-chat-opened";
  var STATUS_TTL = 10 * 60 * 1000;
  var MAX = 500;

  // ── storage (blocked storage must never break the page) ──
  function sget(k) { try { var v = sessionStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function sset(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function sdel(k) { try { sessionStorage.removeItem(k); } catch (e) {} }

  function track(fbArgs, gaName, gaParams) {
    try { if (typeof window.fbq === "function" && fbArgs) window.fbq.apply(window, fbArgs); } catch (e) {}
    try { if (typeof window.gtag === "function" && gaName) window.gtag("event", gaName, gaParams || {}); } catch (e) {}
  }

  function css(v, fallback) {
    try { var x = getComputedStyle(document.documentElement).getPropertyValue(v).trim(); return x || fallback; } catch (e) { return fallback; }
  }

  // ── state ──
  var S = sget(STORE) || {};
  var state = {
    id: typeof S.id === "string" ? S.id : null,
    msgs: Array.isArray(S.msgs) ? S.msgs.slice(-60) : [],
    ended: S.ended === true,
    contacted: typeof S.contacted === "string" ? S.contacted : null
  };
  var greeting = "Hi! Ask me anything about RO Engine — what it does, the price, the free trial, moving your data over. I answer from roengine.com.";
  var sending = false, open = false, built = false, formOpen = false, hp = "";
  var btn, panel, log, input, sendBtn, foot, formBox;

  function save() { sset(STORE, state); }

  // ── look ──
  function styles() {
    var night = css("--night", "#0b1524"), teal = css("--teal", "#3fb5ae"), ink = css("--ink", "#101a26");
    var font = "'Plus Jakarta Sans',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";
    var P = "#roe-sc-root ";
    return "" +
      // all:initial on our own elements only — never on svg children, where it would wipe the paths.
      ["", "div", "p", "span", "button", "a", "b", "i", "small", "form", "label", "input", "textarea", "svg"].map(function (t) {
        return t ? P + t : "#roe-sc-root";
      }).join(",") + "{all:initial;box-sizing:border-box;font-family:" + font + "}" +
      P + ".b{position:fixed;right:16px;bottom:16px;right:max(16px,env(safe-area-inset-right));bottom:max(16px,env(safe-area-inset-bottom));" +
        "z-index:2147482000;display:inline-flex;align-items:center;gap:8px;max-width:calc(100vw - 32px);padding:11px 18px;border-radius:999px;cursor:pointer;" +
        "background:" + night + ";color:#fff;font:600 14.5px/1.2 " + font + ";box-shadow:0 6px 20px rgba(11,21,36,.28),0 0 0 1px rgba(63,181,174,.55) inset;-webkit-tap-highlight-color:transparent}" +
      P + ".b:hover{background:#12233d}" +
      P + ".b:focus-visible{outline:3px solid " + teal + ";outline-offset:3px}" +
      P + ".b svg,"+ P + ".x svg," + P + ".s svg{display:block;flex:none;width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}" +
      P + ".b svg{color:" + teal + "}" +
      P + ".b span{display:inline;color:inherit;font:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
      P + ".b.hid{display:none}" +
      P + ".p{position:fixed;right:16px;bottom:76px;right:max(16px,env(safe-area-inset-right));bottom:calc(max(16px,env(safe-area-inset-bottom)) + 60px);z-index:2147482001;" +
        "display:none;flex-direction:column;width:380px;height:580px;max-width:calc(100vw - 32px);max-height:calc(100vh - 100px);border-radius:18px;overflow:hidden;" +
        "background:#fff;box-shadow:0 24px 60px rgba(11,21,36,.32),0 0 0 1px rgba(11,21,36,.06)}" +
      P + ".p.on{display:flex}" +
      P + ".h{display:flex;align-items:center;gap:10px;padding:14px 14px 14px 18px;background:" + night + ";color:#fff;flex:none}" +
      P + ".h div{display:block;flex:1;min-width:0}" +
      P + ".h b{display:block;color:#fff;font:700 15.5px/1.25 " + font + "}" +
      P + ".h small{display:block;color:rgba(255,255,255,.72);font:400 12.5px/1.35 " + font + ";margin-top:2px}" +
      P + ".x{display:flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:999px;cursor:pointer;color:#fff;background:rgba(255,255,255,.1);flex:none}" +
      P + ".x:hover{background:rgba(255,255,255,.18)}" +
      P + ".x:focus-visible{outline:2px solid " + teal + ";outline-offset:2px}" +
      P + ".l{display:block;flex:1;min-height:0;overflow-y:auto;padding:16px 14px;background:#f6f8fb;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}" +
      P + ".m{display:flex;flex-direction:column;align-items:flex-start;margin:0 0 12px}" +
      P + ".m.v{align-items:flex-end}" +
      P + ".m p{display:block;max-width:86%;padding:9px 13px;border-radius:16px 16px 16px 4px;background:#fff;color:" + ink + ";font:400 14.5px/1.5 " + font + ";" +
        "white-space:pre-wrap;overflow-wrap:anywhere;box-shadow:0 1px 2px rgba(11,21,36,.06),0 0 0 1px rgba(11,21,36,.05)}" +
      P + ".m.v p{border-radius:16px 16px 4px 16px;background:" + night + ";color:#fff;box-shadow:none}" +
      P + ".sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}" +
      P + ".n{display:block;margin:0 auto 12px;max-width:92%;padding:9px 12px;border-radius:10px;background:#e8f8f6;color:#0f4f4b;font:500 13.5px/1.45 " + font + ";text-align:center}" +
      P + ".hs{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;max-width:92%}" +
      P + ".hs a," + P + ".hs button{display:inline-flex;align-items:center;padding:7px 12px;border-radius:999px;cursor:pointer;text-decoration:none;" +
        "border:1.5px solid " + teal + ";background:#fff;color:#0f4f4b;font:600 13px/1.2 " + font + "}" +
      P + ".hs a:hover," + P + ".hs button:hover{background:#e8f8f6}" +
      P + ".hs a:focus-visible," + P + ".hs button:focus-visible{outline:2px solid " + teal + ";outline-offset:2px}" +
      P + ".hs .pr{background:" + teal + ";border-color:" + teal + ";color:" + night + "}" +
      P + ".t{display:flex;gap:4px;width:max-content;padding:12px 14px;border-radius:16px 16px 16px 4px;background:#fff;margin:0 0 12px;box-shadow:0 0 0 1px rgba(11,21,36,.05)}" +
      P + ".t i{display:block;width:6px;height:6px;border-radius:50%;background:#8598ab;animation:roescb 1s infinite}" +
      P + ".t i:nth-child(2){animation-delay:.15s}" + P + ".t i:nth-child(3){animation-delay:.3s}" +
      "@keyframes roescb{0%,80%,100%{opacity:.35;transform:translateY(0)}40%{opacity:1;transform:translateY(-3px)}}" +
      "@media (prefers-reduced-motion:reduce){" + P + ".t i{animation:none}}" +
      P + ".e{display:block;margin:0 0 12px;padding:9px 12px;border-radius:10px;background:#fff;border:1px solid #e2ecf4;color:" + ink + ";font:400 13.5px/1.45 " + font + "}" +
      P + ".e a," + P + ".f a{display:inline;color:#0f6f69;text-decoration:underline;font:inherit;cursor:pointer}" +
      P + ".lk{display:inline;color:#0f6f69;text-decoration:underline;cursor:pointer;font:600 13px/1.4 " + font + "}" +
      P + "form.i{display:flex;align-items:flex-end;gap:8px;padding:10px;padding-bottom:max(10px,env(safe-area-inset-bottom));border-top:1px solid #e2ecf4;background:#fff;flex:none}" +
      P + "textarea{display:block;flex:1;min-height:42px;max-height:112px;resize:none;padding:10px 12px;border:1.5px solid #e2ecf4;border-radius:12px;background:#fff;color:" + ink + ";" +
        "font:400 16px/1.4 " + font + ";white-space:pre-wrap;overflow-wrap:anywhere}" +
      P + "textarea:focus{border-color:" + teal + ";outline:none;box-shadow:0 0 0 3px rgba(63,181,174,.2)}" +
      P + "textarea::placeholder{color:#8598ab}" +
      P + ".s{display:flex;align-items:center;justify-content:center;width:42px;height:42px;border-radius:999px;cursor:pointer;background:" + teal + ";color:" + night + ";flex:none}" +
      P + ".s[disabled]{opacity:.45;cursor:default}" +
      P + ".s:focus-visible{outline:2px solid " + night + ";outline-offset:2px}" +
      P + ".hp{position:absolute;left:-10000px;width:1px;height:1px;opacity:0}" +
      P + ".end{display:block;padding:12px 16px;border-top:1px solid #e2ecf4;background:#fff;color:#4a5c70;font:400 13.5px/1.45 " + font + ";flex:none}" +
      P + ".f{display:block;margin:0 0 12px;padding:14px;border-radius:14px;background:#fff;box-shadow:0 0 0 1px #e2ecf4;color:" + ink + ";font:400 13.5px/1.45 " + font + "}" +
      P + ".f b{display:block;font:700 14.5px/1.3 " + font + ";color:" + ink + ";margin-bottom:4px}" +
      P + ".f small{display:block;color:#4a5c70;font:400 12.5px/1.4 " + font + ";margin-bottom:8px}" +
      P + ".f .row{display:flex;gap:8px}" +
      P + ".f .row label{flex:1;min-width:0}" +
      P + ".f label{display:block;margin-top:8px;color:#4a5c70;font:500 12px/1.3 " + font + "}" +
      P + ".f input{display:block;width:100%;margin-top:4px;padding:9px 10px;border:1.5px solid #e2ecf4;border-radius:10px;background:#fff;color:" + ink + ";font:400 16px/1.3 " + font + "}" +
      P + ".f input:focus{border-color:" + teal + ";outline:none;box-shadow:0 0 0 3px rgba(63,181,174,.2)}" +
      P + ".f .err{display:block;margin-top:8px;color:#b3261e;font:500 12.5px/1.4 " + font + "}" +
      P + ".f .act{display:flex;align-items:center;gap:8px;margin-top:12px}" +
      P + ".f .go{display:inline-flex;flex:1;justify-content:center;padding:10px 12px;border-radius:10px;cursor:pointer;background:" + night + ";color:#fff;font:600 14px/1.2 " + font + "}" +
      P + ".f .go[disabled]{opacity:.6;cursor:default}" +
      P + ".f .no{display:inline-flex;padding:10px 12px;border-radius:10px;cursor:pointer;color:#4a5c70;font:500 14px/1.2 " + font + "}" +
      P + ".f .go:focus-visible," + P + ".f .no:focus-visible{outline:2px solid " + teal + ";outline-offset:2px}" +
      "@media (max-width:640px){" + P + ".p{left:0;right:0;top:0;bottom:0;width:100%;height:100%;max-width:none;max-height:none;border-radius:0}" +
        P + ".h{padding-top:max(14px,env(safe-area-inset-top))}" + P + ".b.open{display:none}}";
  }

  var ICON_CHAT = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/></svg>';
  var ICON_X = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M18 6 6 18M6 6l12 12"/></svg>';
  var ICON_SEND = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>';

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  // ── the button ──
  function mountButton(root) {
    btn = el("button", "b");
    btn.type = "button";
    btn.id = "roe-sc-btn";
    btn.setAttribute("aria-haspopup", "dialog");
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-controls", "roe-sc-panel");
    btn.innerHTML = ICON_CHAT;
    btn.appendChild(el("span", null, "Questions? Ask us"));
    btn.addEventListener("click", function () { if (open) closeChat(); else openChat(); });
    root.appendChild(btn);
  }

  // ── the panel (built on the first click, never before) ──
  function build() {
    built = true;
    panel = el("div", "p");
    panel.id = "roe-sc-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "Questions about RO Engine");

    var head = el("div", "h");
    var title = el("div");
    title.appendChild(el("b", null, "Questions about RO Engine?"));
    title.appendChild(el("small", null, "Answers from roengine.com · a person is one click away"));
    var x = el("button", "x");
    x.type = "button";
    x.setAttribute("aria-label", "Close chat");
    x.innerHTML = ICON_X;
    x.addEventListener("click", closeChat);
    head.appendChild(title);
    head.appendChild(x);

    log = el("div", "l");
    log.setAttribute("role", "log");
    log.setAttribute("aria-live", "polite");
    log.setAttribute("aria-label", "Chat messages");

    panel.appendChild(head);
    panel.appendChild(log);
    foot = el("div");
    foot.style.display = "contents";
    panel.appendChild(foot);
    document.getElementById("roe-sc-root").appendChild(panel);
    panel.addEventListener("keydown", trapTab);
    render();
  }

  function inputBar() {
    var f = el("form", "i");
    f.setAttribute("novalidate", "");
    var trap = el("input", "hp");
    trap.type = "text"; trap.tabIndex = -1; trap.setAttribute("autocomplete", "off"); trap.setAttribute("aria-hidden", "true"); trap.name = "roe_hp_x7";
    trap.addEventListener("input", function () { hp = trap.value; });
    var lab = el("label", "sr", "Your question");
    lab.setAttribute("for", "roe-sc-input");
    input = el("textarea");
    input.id = "roe-sc-input";
    input.rows = 1;
    input.maxLength = MAX;
    input.placeholder = "Ask about price, the trial…";
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); }
    });
    input.addEventListener("input", function () {
      input.style.height = "auto";
      input.style.height = Math.min(input.scrollHeight, 112) + "px";
      sendBtn.disabled = sending || !input.value.trim();
    });
    sendBtn = el("button", "s");
    sendBtn.type = "submit";
    sendBtn.setAttribute("aria-label", "Send");
    sendBtn.innerHTML = ICON_SEND;
    sendBtn.disabled = true;
    f.addEventListener("submit", function (e) { e.preventDefault(); send(); });
    f.appendChild(trap); f.appendChild(lab); f.appendChild(input); f.appendChild(sendBtn);
    return f;
  }

  function renderFoot() {
    foot.innerHTML = "";
    if (state.ended) {
      var end = el("div", "end");
      end.appendChild(document.createTextNode("This chat is full. "));
      var again = el("button", "lk", "Start a new chat");
      again.type = "button";
      again.addEventListener("click", startOver);
      end.appendChild(again);
      foot.appendChild(end);
      input = null;
    } else {
      var bar = inputBar();
      foot.appendChild(bar);
    }
  }

  function bubble(m, last) {
    if (m.role === "note") { log.appendChild(el("p", "n", m.text)); return; }
    var wrap = el("div", m.role === "visitor" ? "m v" : "m");
    var p = el("p");
    p.appendChild(el("span", "sr", m.role === "visitor" ? "You: " : "RO Engine: "));
    p.appendChild(document.createTextNode(m.text));
    wrap.appendChild(p);
    if (m.role === "assistant" && last && m.handoffs && m.handoffs.length) wrap.appendChild(handoffs(m.handoffs));
    log.appendChild(wrap);
  }

  function handoffs(list) {
    var box = el("div", "hs");
    list.forEach(function (h) {
      if (!h || typeof h.kind !== "string") return;
      if (h.kind === "contact") {
        if (state.contacted) return;
        var b = el("button", null, h.label || "Ask the shop owner");
        b.type = "button";
        b.setAttribute("data-handoff", "contact");
        b.addEventListener("click", showForm);
        box.appendChild(b);
        return;
      }
      if (typeof h.url !== "string" || !/^https:\/\/(app\.)?roengine\.com\//.test(h.url)) return;
      var a = el("a", h.kind === "trial" ? "pr" : null, h.label || h.kind);
      a.href = h.url;
      a.setAttribute("data-handoff", h.kind);
      a.addEventListener("click", function () {
        track(null, "chat_handoff", { kind: h.kind });
      });
      box.appendChild(a);
    });
    return box;
  }

  function render() {
    if (!built) return;
    log.innerHTML = "";
    bubble({ role: "assistant", text: greeting }, false);
    var lastA = -1;
    for (var i = state.msgs.length - 1; i >= 0; i--) if (state.msgs[i].role === "assistant") { lastA = i; break; }
    state.msgs.forEach(function (m, i) { bubble(m, i === lastA); });
    if (sending) {
      var t = el("div", "t");
      t.appendChild(el("span", "sr", "RO Engine is typing"));
      for (var k = 0; k < 3; k++) { var d = el("i"); d.setAttribute("aria-hidden", "true"); t.appendChild(d); }
      log.appendChild(t);
    }
    if (formOpen && !state.contacted) log.appendChild(formBox || (formBox = contactForm()));
    if (!input || state.ended !== (input === null)) renderFoot();
    scrollDown();
  }

  function scrollDown() { if (log) log.scrollTop = log.scrollHeight; }

  function problem(text) {
    var box = el("div", "e");
    box.setAttribute("role", "alert");
    box.appendChild(document.createTextNode(text + " You can also email "));
    var a = el("a", null, CONTACT);
    a.href = "mailto:" + CONTACT;
    box.appendChild(a);
    box.appendChild(document.createTextNode("."));
    log.appendChild(box);
    scrollDown();
  }

  function post(path, body) {
    return fetch(API + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      credentials: "omit"
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) { return { status: r.status, ok: r.ok, d: d || {} }; });
    });
  }

  function chatOff() {
    sset(STATUS, { on: false, at: Date.now() });
    problem("Chat isn't available right now.");
    if (input) input.disabled = true;
  }

  function send() {
    if (!input || sending || state.ended) return;
    var text = input.value.replace(/\s+/g, " ").trim().slice(0, MAX);
    if (!text) return;
    input.value = "";
    input.style.height = "auto";
    state.msgs.push({ role: "visitor", text: text });
    sending = true;
    sendBtn.disabled = true;
    save();
    render();
    var page = location.href.split("#")[0];
    var ready = state.id ? Promise.resolve(state.id) : post("/start", { page_url: page, roe_hp_x7: hp }).then(function (r) {
      if (r.status === 404) { chatOff(); return null; }
      if (!r.ok || !r.d.chat_id) { problem(r.d.error || "Chat isn't available right now."); return null; }
      state.id = r.d.chat_id;
      save();
      return state.id;
    });
    ready.then(function (id) {
      if (!id) return null;
      return post("/message", { chat_id: id, message: text, roe_hp_x7: hp }).then(function (r) {
        if (r.status === 410) { state.id = null; state.ended = true; save(); problem(r.d.error || "This chat has ended."); return; }
        if (r.status === 404) { chatOff(); return; }
        if (!r.ok) { problem(r.d.error || "Something went wrong."); return; }
        state.msgs.push({
          role: "assistant",
          text: String(r.d.reply || ""),
          handoffs: Array.isArray(r.d.handoffs) ? r.d.handoffs.slice(0, 4) : []
        });
        if (r.d.ended) state.ended = true;
        save();
      });
    }).catch(function () {
      problem("We couldn't reach the chat.");
    }).then(function () {
      sending = false;
      var hadProblem = log && log.querySelector(".e");
      render();
      // render() rebuilt the log; keep a problem line the visitor hasn't seen yet.
      if (hadProblem && !log.querySelector(".e")) log.appendChild(hadProblem);
      scrollDown();
      if (input) { sendBtn.disabled = !input.value.trim(); input.focus(); }
    });
  }

  function startOver() {
    sdel(STORE);
    state = { id: null, msgs: [], ended: false, contacted: null };
    formOpen = false; formBox = null; input = null;
    render();
    if (input) input.focus();
  }

  // ── "Ask the shop owner": the site's own lead form (/form.php), source = website chat ──
  function showForm() {
    formOpen = true;
    render();
    var first = formBox && formBox.querySelector("input[name=first]");
    if (first) first.focus();
  }

  function transcript() {
    var lines = state.msgs.filter(function (m) { return m.role !== "note"; }).map(function (m) {
      return (m.role === "visitor" ? "Visitor: " : "Chat: ") + m.text;
    });
    return lines.join("\n");
  }

  function contactForm() {
    var f = el("form", "f");
    f.setAttribute("aria-label", "Ask the shop owner");
    f.setAttribute("novalidate", "");
    f.appendChild(el("b", null, "Ask the shop owner"));
    f.appendChild(el("small", null, "Joe Sprandel builds RO Engine and runs a shop on it. Leave your details and he'll get back to you within one business day."));
    function field(name, label, type, auto, req) {
      var l = el("label", null, label + (req ? "" : " (optional)"));
      var i = el("input");
      i.name = name; i.type = type || "text"; i.maxLength = name === "notes" ? 400 : 150;
      if (auto) i.setAttribute("autocomplete", auto);
      if (req) i.required = true;
      l.appendChild(i);
      return l;
    }
    var row = el("div", "row");
    row.appendChild(field("first", "First name", "text", "given-name", true));
    row.appendChild(field("last", "Last name", "text", "family-name", true));
    f.appendChild(row);
    f.appendChild(field("shop", "Shop name", "text", "organization", true));
    f.appendChild(field("email", "Email", "email", "email", true));
    f.appendChild(field("phone", "Phone", "tel", "tel", false));
    f.appendChild(field("notes", "Anything else?", "text", "off", false));
    var ts = Math.floor(Date.now() / 1000), typed = false;
    var trap = el("input", "hp");
    trap.type = "text"; trap.name = "website"; trap.tabIndex = -1; trap.setAttribute("autocomplete", "off"); trap.setAttribute("aria-hidden", "true");
    f.appendChild(trap);
    f.addEventListener("input", function () { typed = true; });
    var err = el("p", "err");
    err.setAttribute("role", "alert");
    err.style.display = "none";
    f.appendChild(err);
    var act = el("div", "act");
    var go = el("button", "go", "Send to Joe");
    go.type = "submit";
    var no = el("button", "no", "Cancel");
    no.type = "button";
    no.addEventListener("click", function () { formOpen = false; formBox = null; render(); if (input) input.focus(); });
    act.appendChild(go); act.appendChild(no);
    f.appendChild(act);

    function fail(msg) { err.textContent = msg; err.style.display = "block"; }
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      err.style.display = "none";
      var v = function (n) { return (f.elements[n].value || "").trim(); };
      if (!v("first") || !v("last")) return fail("Please add your first and last name.");
      if (!v("shop")) return fail("Please add your shop's name.");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v("email"))) return fail("Please check your email address.");
      var wait = ts + 4 - Math.floor(Date.now() / 1000);
      var fd = new FormData();
      ["first", "last", "shop", "email", "phone"].forEach(function (n) { fd.append(n, v(n)); });
      var note = v("notes");
      var notes = (note ? note + "\n\n" : "") + "From the roengine.com chat" + (state.id ? " (" + state.id + ")" : "") + ":\n" + transcript();
      fd.append("notes", notes.slice(0, 2000));
      fd.append("source", "website chat");
      fd.append("website", trap.value);
      // A chat left open for hours: form.php reads an old page time as a bot.
      if (typed && Date.now() / 1000 - ts > 3600) ts = Math.floor(Date.now() / 1000) - 60;
      fd.append("ts", String(ts));
      // The form's bot gate (form.php): hk = ts in base 36, set only once a person has typed.
      fd.append("hk", typed ? ts.toString(36) : "");
      go.disabled = true;
      go.textContent = "Sending…";
      setTimeout(function () {
        fetch(FORM_URL, { method: "POST", body: fd, headers: { Accept: "application/json" }, credentials: "same-origin" })
          .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; }); })
          .then(function (r) {
            if (!r.ok || !r.d.ok) throw new Error(r.d.error || "That didn't go through.");
            track(["track", "Lead"], "chat_lead");
            state.contacted = v("first");
            state.msgs.push({ role: "note", text: "Thanks, " + v("first") + "! Joe will be in touch within one business day — usually sooner." });
            formOpen = false; formBox = null;
            save();
            render();
            if (input) input.focus();
          })
          .catch(function (er) {
            go.disabled = false;
            go.textContent = "Send to Joe";
            fail((er && er.message ? er.message : "That didn't go through.") + " You can also email " + CONTACT + ".");
          });
      }, Math.max(0, wait) * 1000);
    });
    return f;
  }

  // ── open / close ──
  function openChat() {
    if (!built) build();
    open = true;
    panel.className = "p on";
    btn.className = "b open";
    btn.setAttribute("aria-expanded", "true");
    document.addEventListener("keydown", onKey, true);
    if (!sget(OPENED)) {
      sset(OPENED, 1);
      track(["trackCustom", "ChatOpen"], "chat_open");
    }
    scrollDown();
    if (input) input.focus();
  }

  function closeChat() {
    if (!panel) return;
    open = false;
    panel.className = "p";
    btn.className = "b";
    btn.setAttribute("aria-expanded", "false");
    document.removeEventListener("keydown", onKey, true);
    try { btn.focus(); } catch (e) {}
  }

  function onKey(e) {
    if (!open || (e.key !== "Escape" && e.keyCode !== 27)) return;
    if (formOpen) {
      formOpen = false; formBox = null; render();
      if (input) input.focus();
    } else {
      closeChat();
    }
  }

  // Full screen on a phone: Tab stays inside the panel.
  function trapTab(e) {
    if (e.key !== "Tab" || !window.matchMedia || !window.matchMedia("(max-width:640px)").matches) return;
    var f = panel.querySelectorAll("button:not([disabled]),a[href],textarea:not([disabled]),input:not([tabindex='-1'])");
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  // ── start: only when the server says the chat is on ──
  function mount(st) {
    if (st && typeof st.greeting === "string" && st.greeting) greeting = st.greeting;
    if (document.getElementById("roe-sc-root")) return;
    var root = el("div");
    root.id = "roe-sc-root";
    var style = el("style");
    style.textContent = styles();
    document.head.appendChild(style);
    document.body.appendChild(root);
    mountButton(root);
  }

  function run() {
    var cached = sget(STATUS);
    if (cached && Date.now() - cached.at < STATUS_TTL) {
      if (cached.on) mount(cached);
      return;
    }
    fetch(API + "/status", { credentials: "omit" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        var on = !!(d && d.on);
        sset(STATUS, { on: on, at: Date.now(), greeting: d && d.greeting });
        if (on) mount(d);
      })
      .catch(function () { /* server unreachable: no button */ });
  }

  try {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run);
    else run();
  } catch (e) { /* never break the host page */ }
})();
