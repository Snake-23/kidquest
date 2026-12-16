class KidQuestCard extends HTMLElement {
  constructor() {
    super();
    this._root = this.attachShadow({ mode: "open" });
    this._data = null;
    this._error = null;
    this._tab = "tasks";
    this._ptab = "overview";
    this._admin = false;
    this._kidId = null;
    this._modal = null;
    this._token = null;
    this._prevPoints = {};
    this._animKey = "";
    this._hfilter = "";
    this._users = null;
    this._built = false;
  }

  /* ------------------------------------------------------------ HA API */
  static getConfigElement() { return document.createElement("kidquest-card-editor"); }
  static getStubConfig() { return { mode: "auto" }; }
  setConfig(config) {
    this._config = { mode: "auto", theme: "dark", language: "auto", parent_button: true, ...(config || {}) };
    if (this._built) this._render();
  }
  getCardSize() { return 9; }
  getGridOptions() { return { columns: 12, min_columns: 6, rows: "auto" }; }

  set hass(hass) {
    const first = !this._hass;
    const prevLang = this._hass && this._hass.language;
    const prevDark = this._hass && this._hass.themes && this._hass.themes.darkMode;
    this._hass = hass;
    if (first || !this._unsub) this._subscribe();
    if (!first && (prevLang !== hass.language || prevDark !== (hass.themes && hass.themes.darkMode))) this._render();
  }
  get hass() { return this._hass; }

  connectedCallback() {
    if (!this._built) this._build();
    else if (!this._portal.isConnected) document.body.appendChild(this._portal);
    if (this._hass && !this._unsub) this._subscribe();
  }
  disconnectedCallback() {
    if (this._unsub) { this._unsub.then((u) => u && u()).catch(() => {}); this._unsub = null; }
    clearTimeout(this._idleTimer);
    if (this._tick) { clearInterval(this._tick); this._tick = null; }
    if (this._portal) this._portal.remove();
  }

  async _subscribe() {
    if (!this._hass || !this._hass.connection || this._unsub || !this.isConnected) return;
    this._unsub = this._hass.connection.subscribeMessage((msg) => this._onData(msg), { type: "kidquest/subscribe" });
    this._unsub.catch((err) => {
      this._unsub = null;
      this._error = err && err.code === "not_loaded" ? "setup" : "error";
      this._render();
    });
  }

  _onData(data) {
    this._error = null;
    this._data = data;
    if (this._modal && this._modal.kind === "cele") { /* keep */ }
    this._render();
  }

  /* ------------------------------------------------------------ helpers */
  get _lang() {
    const l = this._config && this._config.language;
    if (l && l !== "auto") return l === "de" ? "de" : "en";
    const h = (this._hass && (this._hass.locale?.language || this._hass.language)) || navigator.language || "en";
    return String(h).toLowerCase().startsWith("de") ? "de" : "en";
  }
  t(key, params) {
    let s = (KQ_I18N[this._lang] || KQ_I18N.en)[key];
    if (s === undefined) s = KQ_I18N.en[key] ?? key;
    if (params && typeof s === "string") for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(v);
    return s;
  }
  get _s() { return (this._data && this._data.settings) || {}; }
  get _cur() { return this._s.currency_icon || "⭐"; }
  _kid(id) { return (this._data?.children || []).find((c) => c.id === id); }
  _task(id) { return (this._data?.tasks || []).find((t) => t.id === id); }
  _theme() {
    const th = this._config.theme || "dark";
    if (th === "auto") return this._hass?.themes?.darkMode === false ? "light" : "dark";
    return th === "light" ? "light" : "dark";
  }
  _shortDate(iso) {
    if (!iso) return "";
    const d = new Date(iso + "T12:00:00");
    return d.toLocaleDateString(this._lang === "de" ? "de-DE" : "en-GB", { weekday: "short", day: "numeric", month: "numeric" });
  }
  _ago(iso) {
    if (!iso) return "";
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 60) return this.t("ago_now");
    if (s < 3600) return this.t("ago_min", { n: Math.floor(s / 60) });
    if (s < 86400) return this.t("ago_h", { n: Math.floor(s / 3600) });
    return this.t("ago_d", { n: Math.floor(s / 86400) });
  }
  _icon(name, cls = "ico") { return `<span class="${cls}">${KQ_ICON[name] || ""}</span>`; }
  _emojiOrImg(v) {
    if (v && /^(\/|https?:)/.test(v)) return `<img src="${kqEsc(v)}" alt="" data-fb="🖼️">`;
    if (v && /^mdi:[a-z0-9-]+$/.test(v)) return `<ha-icon icon="${kqEsc(v)}"></ha-icon>`;
    return kqEsc(v || "✅");
  }
  _iconInline(v) {
    if (!v || /^(\/|https?:)/.test(v)) return "";
    return this._emojiOrImg(v) + " ";
  }
  _gradeLabel(g) { return this._lang === "de" ? String(g) : ("ABCDEF"[Number(g) - 1] || g); }
  _rating(t) { return (t && (t.rating || (t.grading ? "grade" : "none"))) || "none"; }
  _ratingLevels(t) {
    const r = this._rating(t);
    if (r === "grade") { const n = this.t("grade_names"); return ["1", "2", "3", "4", "5", "6"].map((k, i) => ({ key: k, big: this._gradeLabel(k), small: n[i], bonus: Number((t.grade_bonus || {})[k] || 0) })); }
    if (r === "stars") return ["5", "4", "3", "2", "1"].map((k) => ({ key: k, big: "★".repeat(Number(k)), small: this.t("stars_names")[5 - Number(k)], bonus: Number((t.stars_bonus || {})[k] || 0) }));
    if (r === "custom") return (t.custom_levels || []).map((l, i) => ({ key: "c" + i, big: l.label, small: "", bonus: Number(l.bonus || 0) }));
    return [];
  }
  _levelText(t, key, label) {
    if (this._rating(t) === "grade" || (!label && /^[1-6]$/.test(String(key)))) return `${this.t("grade")} ${this._gradeLabel(key)}`;
    return label || key;
  }
  _parentNames() {
    const n = (this._s.parent_names || []).filter(Boolean);
    return n.length ? n : (this._s.parent_title ? [this._s.parent_title] : []);
  }
  _parents() {
    const n = this._parentNames();
    if (!n.length) return this.t("parents_default");
    if (n.length === 1) return n[0];
    return n.slice(0, -1).join(", ") + " " + this.t("or") + " " + n[n.length - 1];
  }
  _giver(x) { return (x && x.giver) || this._parents(); }
  _avatar(kid, attrs = "") {
    const fx = kid.avatar_anim && kid.avatar_anim !== "none" ? ` fx-${kqEsc(kid.avatar_anim)}` : "";
    return `<div class="avatar${fx}" ${attrs}><span class="avi">${kqEsc(kid.avatar)}</span></div>`;
  }
  _animOptions() {
    return [["none", this.t("anim_none")], ["float", "🎈 " + this.t("anim_float")], ["bounce", "🏀 " + this.t("anim_bounce")], ["wiggle", "🫨 " + this.t("anim_wiggle")], ["swing", "🎐 " + this.t("anim_swing")], ["shake", "📳 " + this.t("anim_shake")], ["jelly", "🍮 " + this.t("anim_jelly")], ["tada", "🎉 " + this.t("anim_tada")], ["pulse", "💓 " + this.t("anim_pulse")], ["heartbeat", "❤️ " + this.t("anim_heartbeat")], ["zoom", "🔍 " + this.t("anim_zoom")], ["spin", "🔄 " + this.t("anim_spin")], ["flip", "🪙 " + this.t("anim_flip")], ["rocket", "🚀 " + this.t("anim_rocket")], ["sparkle", "✨ " + this.t("anim_sparkle")], ["glow", "💡 " + this.t("anim_glow")], ["shine", "🪞 " + this.t("anim_shine")], ["rainbow", "🌈 " + this.t("anim_rainbow")]];
  }
  _mode(x) {
    if (!x) return "pickup";
    if (x.delivery_mode) return x.delivery_mode;
    if (x.action && x.action.type && x.action.type !== "none") return "auto";
    return x.delivery ? "pickup" : "instant";
  }
  _modeChip(x) {
    const mode = this._mode(x);
    const act = x.action || {};
    if (mode === "auto") return act.type === "timer" ? `<span class="chip">⏱️ ${act.minutes} ${this.t("min")}</span>` : act.type === "number" ? `<span class="chip">➕ ${act.value}</span>` : `<span class="chip">⚡ ${this.t("instant")}</span>`;
    return `<span class="chip">${{ pickup: "🤝", bring: "🚚", appointment: "📅", instant: "⚡" }[mode]} ${this.t("dm_short_" + mode)}</span>`;
  }
  _howText(x, extra = {}) {
    const mode = this._mode(x);
    const act = x.action || {};
    const st = act.entity_id && this._hass && this._hass.states[act.entity_id];
    const p = { giver: kqEsc(this._giver(x)), m: act.minutes, e: kqEsc((st && st.attributes.friendly_name) || act.entity_id || ""), ...extra };
    let key = "how_" + mode;
    if (mode === "auto") key = act.type === "timer" ? "how_timer" : "how_action";
    let txt = this.t(key, p);
    if (x.delivery_note) txt += ` <span class="note">📝 ${kqEsc(x.delivery_note)}</span>`;
    return txt;
  }
  _plural(key, n) { return this.t(n === 1 ? key + "_one" : key, { n }); }
  _isParent() { return !!(this._data?.me?.is_parent || this._token); }

  /* ------------------------------------------------------------ build */
  _build() {
    this._root.innerHTML = `<style>${KQ_STYLES}</style><div class="kq dark" part="card"><div class="aurora"><i></i><i></i><i></i></div><div class="grain"></div><div class="main"></div><div class="modalwrap"></div></div>`;
    this._kq = this._root.querySelector(".kq");
    this._main = this._root.querySelector(".main");
    // Modals, toasts and confetti live in a portal on <body> so they are never
    // clipped by a small card or by transformed dashboard containers.
    this._portal = document.createElement("div");
    this._portal.setAttribute("data-kidquest-portal", "");
    this._proot = this._portal.attachShadow({ mode: "open" });
    this._proot.innerHTML = `<style>${KQ_STYLES}</style><div class="kq dark portal"><div class="modalwrap"></div></div>`;
    this._pkq = this._proot.querySelector(".kq");
    this._mw = this._proot.querySelector(".modalwrap");
    for (const r of [this._root, this._proot]) {
    r.addEventListener("click", (e) => this._onClick(e));
    r.addEventListener("input", (e) => this._onInput(e));
    r.addEventListener("change", (e) => this._onChange(e));
    r.addEventListener("pointerdown", (e) => this._onDown(e));
    ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => r.addEventListener(ev, () => this._cancelHold()));
    r.addEventListener("pointerdown", () => this._touchIdle(), { passive: true });
    r.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && this._modal) this._closeModal();
      if (this._modal?.kind === "pin") {
        if (/^\d$/.test(e.key)) this._pinKey(e.key);
        else if (e.key === "Backspace") this._pinKey("back");
        else if (e.key === "Enter") this._pinKey("ok");
      }
    });
    }
    this._built = true;
    if (this.isConnected) document.body.appendChild(this._portal);
    this._render();
  }

  /* ------------------------------------------------------------ routing */
  _resolve() {
    const d = this._data;
    const mode = this._config.mode || "auto";
    const me = d.me || {};
    if (this._admin) return { view: "parent" };
    if (mode === "parent") return this._isParent() ? { view: "parent", fixed: true } : { view: "gate" };
    if (mode === "kid") {
      const c = this._config.child;
      const kid = (d.children || []).find((k) => k.id === c || (k.name || "").toLowerCase() === String(c || "").toLowerCase()) || d.children[0];
      return kid ? { view: "kid", kid, back: false } : { view: "nokids" };
    }
    if (!d.children.length) return { view: "nokids" };
    if (mode === "auto" && me.child_id && !me.is_parent) {
      const kid = this._kid(me.child_id);
      if (kid) return { view: "kid", kid, back: false };
    }
    if (d.children.length === 1) return { view: "kid", kid: d.children[0], back: false };
    if (this._kidId && this._kid(this._kidId)) return { view: "kid", kid: this._kid(this._kidId), back: true };
    return { view: "family" };
  }

  _render() {
    if (!this._built || !this._config) return;
    const theme = this._theme();
    this._kq.className = `kq ${theme}${this._config.fullpage ? " full" : ""}`;
    this._pkq.className = `kq ${theme} portal`;
    if (this._error) {
      this._main.innerHTML = this._error === "setup"
        ? `<div class="setup">${KQ_LOGO(72)}<h2>${this.t("setup_needed")}</h2><p>${this.t("setup_needed_sub")}</p></div>`
        : `<div class="setup">${KQ_LOGO(72)}<h2>${this.t("e_generic")}</h2></div>`;
      return;
    }
    if (!this._data) {
      this._main.innerHTML = `<div class="setup"><div style="opacity:.6">${KQ_LOGO(64)}</div></div>`;
      return;
    }
    const r = this._resolve();
    this._route = r;
    let accent = "#7c5cff";
    if (r.view === "kid") accent = r.kid.color || accent;
    this._kq.style.setProperty("--accent", accent);
    this._pkq.style.setProperty("--accent", accent);
    const key = `${r.view}|${r.kid?.id || ""}|${this._tab}|${this._ptab}`;
    const anim = key !== this._animKey;
    this._animKey = key;
    let html = "";
    if (r.view === "kid") html = this._renderKid(r.kid, r.back);
    else if (r.view === "family") html = this._renderFamily();
    else if (r.view === "parent") html = this._renderParent(r.fixed);
    else if (r.view === "gate") html = this._renderGate();
    else html = this._renderNoKids();
    this._main.innerHTML = `<div class="${anim ? "anim" : ""}">${html}</div>`;
    this._lastSlot = this._slotNow();
    if (!this._tick) {
      this._tick = setInterval(() => {
        if (this._modal && this._modal.kind !== "cele") return;
        const d = this._data;
        if (!d) return;
        const now = new Date();
        const cooling = d.instances.some((i) => i.status === "open" && i.available_at && new Date(i.available_at) > new Date(now.getTime() - 60000));
        if ((d.timers || []).length || cooling || this._slotNow() !== this._lastSlot) this._render();
      }, 30000);
    }
    this._wireImages(this._main);
    if (r.view === "kid") {
      const prev = this._prevPoints[r.kid.id];
      if (prev !== undefined && r.kid.points > prev) {
        const w = this._main.querySelector(".wallet");
        if (w) w.classList.add("bump");
      }
      this._prevPoints[r.kid.id] = r.kid.points;
    }
  }

  _wireImages(scope) {
    scope.querySelectorAll("img[data-fb]").forEach((img) => {
      img.addEventListener("error", () => {
        const span = document.createElement("span");
        span.className = "em";
        span.textContent = img.dataset.fb || "🎁";
        const bg = img.parentElement && img.parentElement.querySelector(".mbg");
        if (bg) bg.remove();
        img.replaceWith(span);
      }, { once: true });
    });
  }

  /* ------------------------------------------------------------ kid view */
  _greeting() {
    const h = new Date().getHours();
    return h < 11 ? this.t("morning") : h < 17 ? this.t("hello") : this.t("evening");
  }

  _kidInstances(kid) {
    const d = this._data;
    const today = d.today;
    return d.instances.filter((i) => {
      if (i.child_id !== kid.id) return false;
      if (i.status !== "done") {
        // Yesterday's quests only stay visible when "carry over" is switched on.
        const expired = !!(i.valid_until && i.valid_until < today);
        if (expired && !(i.overdue && this._s.carry_over)) return false;
        return (i.date || today) <= today;
      }
      const appr = (i.approved_at || "").slice(0, 10);
      if (appr === today) return true;
      return !!(i.valid_until && i.valid_until >= today && (i.date || today) <= today && i.valid_until !== i.date);
    });
  }

  _hm(d = new Date()) { return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; }
  _slotNow() {
    const s = this._s;
    const hm = this._hm();
    const ds = s.day_start || "00:00";
    if (hm < ds) return "evening"; // after midnight but before the family's new day
    if (hm < (s.morning_end || "12:00")) return "morning";
    if (hm < (s.evening_start || "17:00")) return "noon";
    return "evening";
  }
  _win(i) {
    const t = this._task(i.task_id) || {};
    if (this._s.slot_windows === false || !i.slot || i.slot === "any" || i.overdue || i.date !== this._data.today || !["daily", "weekdays"].includes(t.schedule)) return "now";
    const order = { morning: 0, noon: 1, evening: 2 };
    const c = order[this._slotNow()];
    const x = order[i.slot];
    if (x === undefined || x === c) return "now";
    return x > c ? "later" : "past";
  }
  _gkey(i) {
    const t = this._task(i.task_id) || {};
    return (t.per_day || 1) > 1 ? `${i.task_id}|${i.child_id}|${i.period}` : i.id;
  }
  _tiles(list) {
    const map = new Map();
    for (const i of list) {
      const t = this._task(i.task_id) || { title: "?", icon: "❔" };
      const key = this._gkey(i);
      if (!map.has(key)) map.set(key, { key, task: t, insts: [], total: Math.max(1, t.per_day || 1) });
      map.get(key).insts.push(i);
    }
    return [...map.values()].map((g) => {
      const fin = g.insts.filter((i) => i.status !== "open").sort((a, b) => String(a.completed_at).localeCompare(String(b.completed_at)));
      g.finished = fin;
      g.count = Math.min(fin.length, g.total);
      g.open = g.insts.find((i) => i.status === "open") || null;
      if (g.total === 1) g.status = g.insts[0].status;
      else g.status = g.count >= g.total || !g.open ? (fin.some((i) => i.status === "pending") ? "pending" : "done") : "open";
      g.first = g.open || fin[fin.length - 1] || g.insts[0];
      return g;
    });
  }
  _relevant(kid) {
    // Open quests whose time window is over are missed: they disappear and no longer count.
    return this._kidInstances(kid).filter((i) => !(i.status === "open" && this._win(i) === "past"));
  }
  _progress(kid) {
    const rel = this._relevant(kid);
    const tiles = this._tiles(rel);
    const total = tiles.reduce((n, g) => n + g.total, 0);
    const done = tiles.reduce((n, g) => n + g.count, 0);
    return { rel, tiles, total, done, pct: total ? Math.round((done / total) * 100) : 100 };
  }

  _group(inst) {
    const task = this._task(inst.task_id) || {};
    if (inst.overdue) return "overdue";
    if (task.schedule === "weekly") return "week";
    if (task.schedule === "monthly") return "month";
    if (task.schedule === "once") return "once";
    return inst.slot || (task.slots && task.slots[0]) || task.slot || "any";
  }

  _parentBtn(extraBadge = true) {
    if (this._config.parent_button === false) return "";
    const pend = this._pendingCount();
    const showBadge = extraBadge && this._data?.me?.is_parent && pend > 0;
    return `<button class="iconbtn" data-act="parent" title="${this.t("parents")}">${this._icon(this._data?.me?.is_parent ? "unlock" : "lock")}${showBadge ? `<span class="badge">${pend}</span>` : ""}</button>`;
  }
  _pendingCount() {
    const d = this._data;
    return d.instances.filter((i) => i.status === "pending").length + d.purchases.filter((p) => p.delivery && !p.delivered_at && !p.refunded).length;
  }

  _header(kid, back) {
    const s = this._s;
    return `<header class="top glass">
      ${back ? `<button class="iconbtn" data-act="family">${this._icon("back")}</button>` : `<button class="logo" data-hold="parent" title="KidQuest">${KQ_LOGO(40)}</button>`}
      ${this._avatar(kid, 'data-hold="parent"')}
      <div class="hello grow"><small>${this._greeting()},</small><h1>${kqEsc(kid.name)}</h1></div>
      ${kid.streak > 0 ? `<span class="pill fire" title="${this._plural("streak", kid.streak)}">${this._icon("fire")}${kid.streak}</span>` : ""}
      <div class="wallet"><span class="coin">${kqEsc(this._cur)}</span><b>${kid.points}</b><small>${kqEsc(s.currency_name || "")}</small></div>
      ${this._parentBtn()}
    </header>`;
  }

  _renderKid(kid, back) {
    const prog = this._progress(kid);
    const list = prog.rel;
    const total = prog.total;
    const doneN = prog.done;
    const pct = prog.pct;
    const msgs = this.t("keep_going");
    const msg = total === 0 ? this.t("no_tasks_sub") : doneN === total ? this.t("all_done_sub") : msgs[Math.min(msgs.length - 1, Math.floor((doneN / total) * msgs.length))];
    const tabs = [["tasks", "🗺️", this.t("tasks")], ["shop", "🎁", this.t("shop")], ["trophies", "🏆", this.t("trophies")]];
    let body = "";
    if (this._tab === "shop") body = this._kidShop(kid);
    else if (this._tab === "trophies") body = this._kidTrophies(kid);
    else body = this._kidTasks(kid, list.filter((i) => this._win(i) === "now"), list.filter((i) => this._win(i) === "later"));
    return `${this._header(kid, back)}
      <div class="prog glass">
        <div class="ring ${total && doneN === total ? "done" : ""}" style="--p:${pct}"><span>${total && doneN === total ? "🏆" : `${pct}%`}</span></div>
        <div class="grow"><h2>${total ? this.t("today_progress", { done: doneN, total }) : this.t("no_tasks")}</h2><p>${msg}</p></div>
      </div>
      ${this._streakBar(kid, list)}
      ${this._timerBanner(kid)}
      <nav class="tabs glass">${tabs.map(([k, em, l]) => `<button class="tab ${this._tab === k ? "on" : ""}" data-act="tab" data-v="${k}"><span class="em">${em}</span>${l}</button>`).join("")}</nav>
      <section>${body}</section>`;
  }

  _streakBar(kid, list) {
    const today = this._data.today;
    const st = this._tiles(list.filter((i) => { const t = this._task(i.task_id) || {}; return t.streak !== false && ["daily", "weekdays"].includes(t.schedule) && i.date === today && i.valid_until === today; }));
    if (!st.length) return "";
    const done = st.filter((g) => g.status !== "open").length;
    const left = st.length - done;
    const n = kid.streak || 0;
    const msg = left === 0 ? this.t("streak_safe", { n: n + 1 }) : n > 0 ? this._plural("streak_keep", left).replace("{d}", n) : this._plural("streak_start", left);
    return `<div class="streakbar glass ${left === 0 ? "safe" : ""}"><span class="flame">🔥</span><div class="grow"><b>${msg}</b>
      <div class="dots">${st.map((g) => `<i class="${g.status !== "open" ? "on" : ""}" title="${kqEsc(g.task.title || "")}"></i>`).join("")}</div></div>${n > 0 ? `<span class="snum">${n}</span>` : ""}</div>`;
  }

  _timersFor(kidId) { return (this._data.timers || []).filter((t) => !kidId || t.child_id === kidId); }
  _minsLeft(t) { return Math.max(0, Math.ceil((new Date(t.ends).getTime() - Date.now()) / 60000)); }
  _timerBanner(kid) {
    const ts = this._timersFor(kid.id);
    if (!ts.length) return "";
    return `<div class="timers">${ts.map((t) => { const st = this._hass.states[t.entity_id]; const n = (st && st.attributes.friendly_name) || t.entity_id; return `<div class="timerban glass"><span class="em">${this._emojiOrImg(t.icon || "⏱️")}</span><div class="grow"><b>${kqEsc(t.name)}</b><small>${kqEsc(n)}</small></div><span class="tleft">${this.t("mins_left", { n: this._minsLeft(t) })}</span></div>`; }).join("")}</div>`;
  }

  _kidTasks(kid, list, later = []) {
    const laterTiles = this._tiles(later);
    if (!list.length && !laterTiles.length) return `<div class="empty"><div class="big">🌈</div><h2>${this.t("no_tasks")}</h2><p>${this.t("no_tasks_sub")}</p></div>`;
    const order = ["overdue", "morning", "noon", "evening", "any", "week", "month", "once"];
    const groups = {};
    for (const g of this._tiles(list)) (groups[this._group(g.first)] ||= []).push(g);
    const rank = { open: 0, pending: 1, done: 2 };
    let html = "";
    const allDone = Object.values(groups).every((gs) => gs.every((g) => g.status !== "open"));
    if (allDone && laterTiles.length) html += `<div class="empty" style="padding:18px 10px 6px"><div class="big">👍</div><h2>${this.t("for_now_done")}</h2><p>${this._plural("for_now_sub", laterTiles.length)}</p></div>`;
    else if (allDone) html += `<div class="empty" style="padding:18px 10px 6px"><div class="big">🏆</div><h2>${this.t("all_done")}</h2><p>${this.t("all_done_sub")}</p></div>`;
    for (const g of order) {
      const items = groups[g];
      if (!items) continue;
      items.sort((a, b) => rank[a.status] - rank[b.status] || String(a.first.due_time || "99").localeCompare(String(b.first.due_time || "99")));
      const em = { overdue: "⏰", morning: "🌅", noon: "☀️", evening: "🌙", any: "✨", week: "📅", month: "🗓️", once: "⭐" }[g];
      html += `<div class="sect ${g === "overdue" ? "overdue" : ""}">${em} ${this.t("slot_" + g)}<span class="line"></span></div><div class="tasks">${items.map((t) => this._taskTile(t)).join("")}</div>`;
    }
    if (laterTiles.length) {
      const sem = { morning: "🌅", noon: "☀️", evening: "🌙" };
      html += `<div class="later glass"><b>🕒 ${this.t("later_today")}</b><div class="laterlist">${laterTiles.map((g) => `<span class="chip">${sem[g.first.slot] || ""} ${this._iconInline(g.task.icon)}${kqEsc(g.task.title)}</span>`).join("")}</div></div>`;
    }
    return html;
  }

  _taskTile(g) {
    const task = g.task;
    const i = g.first;
    const multi = g.total > 1;
    const st = g.status;
    const hm = this._hm();
    const late = st === "open" && i.due_time && i.date === this._data.today && hm > i.due_time;
    const waitUntil = st === "open" && g.open && g.open.available_at && new Date(g.open.available_at) > new Date() ? new Date(g.open.available_at) : null;
    const chips = [];
    if (i.points) chips.push(`<span class="chip pts">+${i.points} ${kqEsc(this._cur)}${multi ? " " + this.t("per_round") : ""}</span>`);
    if (task.streak !== false && ["daily", "weekdays"].includes(task.schedule) && st === "open") chips.push(`<span class="chip fire">🔥 ${this.t("streak_chip")}</span>`);
    if (this._rating(task) !== "none" && i.status !== "done") {
      const best = Math.max(0, ...this._ratingLevels(task).map((l) => l.bonus));
      if (best) chips.push(`<span class="chip pts">🏅 ${this.t("bonus_upto", { n: `+${best} ${kqEsc(this._cur)}` })}</span>`);
    }
    if (!multi && i.grade) chips.push(`<span class="chip ok">🏅 ${kqEsc(this._levelText(task, i.grade, i.level_label))}${i.bonus ? ` · +${i.bonus} ${kqEsc(this._cur)}` : ""}</span>`);
    if (waitUntil) chips.push(`<span class="chip wait">⏳ ${this.t("again_at", { t: this._hm(waitUntil) })}</span>`);
    else if (st === "pending") chips.push(`<span class="chip wait">⏳ ${this.t("waiting")}</span>`);
    else if (st === "done") chips.push(`<span class="chip ok">✓ ${this.t("done")}</span>`);
    else if (i.due_time) chips.push(`<span class="chip ${late ? "late" : ""}">🕒 ${this.t("until", { t: i.due_time })}${late ? " · " + this.t("late") : ""}</span>`);
    let rounds = "";
    if (multi) {
      const dots = [];
      for (let n = 0; n < g.total; n++) {
        const f = g.finished[n];
        dots.push(f ? `<button class="rd ${f.status}" data-act="undo-ask" data-id="${f.id}" aria-label="${n + 1}">${f.status === "pending" ? "⏳" : "✓"}</button>` : `<span class="rd"></span>`);
      }
      rounds = `<div class="rounds"><b>${this.t("rounds", { c: g.count, t: g.total })}</b>${dots.join("")}</div>`;
    }
    let btn;
    if (st === "open" && waitUntil) btn = `<button class="check wait" disabled aria-label="${kqEsc(task.title)}">${this._icon("clock")}</button>`;
    else if (st === "open" && g.open) btn = `<button class="check" data-act="complete" data-id="${g.open.id}" aria-label="${kqEsc(task.title)}">${this._icon("check")}${multi ? `<span class="cnt">${g.count + 1}</span>` : ""}</button>`;
    else { const last = g.finished[g.finished.length - 1] || i; btn = `<button class="check" data-act="undo-ask" data-id="${last.id}" aria-label="${kqEsc(task.title)}">${this._icon(st === "pending" ? "hourglass" : "check")}</button>`; }
    return `<div class="task ${st}${i.overdue ? " overdue" : ""}${multi ? " multi" : ""}${waitUntil ? " cooling" : ""}" data-g="${kqEsc(g.key)}">
      <div class="ti">${this._emojiOrImg(task.icon)}</div>
      <div class="grow"><h3>${kqEsc(task.title)}</h3>${task.description ? `<p class="desc">${kqEsc(task.description)}</p>` : ""}<div class="meta">${chips.join("")}</div>${rounds}</div>
      ${btn}
    </div>`;
  }

  _visibleItems(kid) {
    return (this._data.shop || []).filter((it) => it.active && (!it.child_ids?.length || it.child_ids.includes(kid.id))).sort((a, b) => a.price - b.price);
  }

  _rewardCard(it, kid, opts = {}) {
    const media = it.image
      ? `<div class="mbg" style="background-image:url('${kqEsc(it.image)}')"></div><img src="${kqEsc(it.image)}" alt="" loading="lazy" data-fb="${kqEsc(it.icon || "🎁")}">`
      : `<span class="em">${this._emojiOrImg(it.icon || "🎁")}</span>`;
    const stock = it.stock === null || it.stock === undefined ? "" : it.stock <= 0 ? `<span class="stockb">${this.t("sold_out")}</span>` : it.stock <= 3 ? `<span class="stockb">${this.t("only_left", { n: it.stock })}</span>` : "";
    let foot = "";
    if (kid) {
      const locked = this._s.shop_lock && kid.open_required > 0;
      const can = kid.points >= it.price;
      const soldOut = it.stock !== null && it.stock !== undefined && it.stock <= 0;
      if (!can && !soldOut) {
        const p = Math.max(4, Math.min(100, Math.round((kid.points / Math.max(1, it.price)) * 100)));
        foot = `<div class="need"><span>${this.t("still_need", { n: `${it.price - kid.points} ${kqEsc(this._cur)}` })}</span><div class="bar"><i style="width:${p}%"></i></div></div>`;
      } else {
        foot = `<button class="btn primary" data-act="buy-ask" data-id="${it.id}" ${locked || soldOut ? "disabled" : ""}>${this._icon("gift")}${this.t("buy")}</button>`;
      }
    }
    const act = it.action || {};
    void act;
    const actChip = it.id === "preview" ? "" : this._modeChip(it);
    if (opts.editable) foot = `<div class="row" style="flex-wrap:wrap;gap:5px"><span class="chip">${it.active ? "" : "⏸ "}${it.child_ids?.length ? it.child_ids.map((c) => kqEsc(this._kid(c)?.avatar || "")).join("") : this.t("everyone")}</span>${actChip}</div>`;
    else if (actChip) foot = `<div class="meta" style="margin:0">${actChip}</div>` + foot;
    const locked = kid && this._s.shop_lock && kid.open_required > 0;
    return `<article class="reward ${locked ? "locked" : ""} ${opts.editable && !it.active ? "off" : ""}" style="${it.color ? `--rc:${kqEsc(it.color)}` : ""}${opts.editable && !it.active ? ";opacity:.55" : ""}" ${opts.editable ? `data-act="edit-item" data-id="${it.id}"` : ""}>
      <div class="media ${it.image_fit === "cover" ? "cover" : ""} ${it.animation && it.animation !== "none" ? "fx-" + kqEsc(it.animation) : ""}">${media}<span class="price">${it.price} ${kqEsc(this._cur)}</span>${stock}</div>
      <div class="rbody"><h3>${kqEsc(it.name)}</h3>${it.description ? `<p>${kqEsc(it.description)}</p>` : ""}<div class="sp"></div>${foot}</div>
    </article>`;
  }

  _kidShop(kid) {
    const items = this._visibleItems(kid);
    let html = "";
    if (this._s.shop_lock && kid.open_required > 0) {
      html += `<div class="lockban glass"><span class="em">🔒</span><div><h3>${this.t("shop_locked")}</h3><p>${this._plural("shop_locked_sub", kid.open_required)}</p></div></div>`;
    }
    html += items.length ? `<div class="rewards">${items.map((it) => this._rewardCard(it, kid)).join("")}</div>`
      : `<div class="empty"><div class="big">🎁</div><h2>${this.t("no_rewards")}</h2></div>`;
    const mine = this._data.purchases.filter((p) => p.child_id === kid.id).slice(-8).reverse();
    if (mine.length) {
      html += `<div class="sect">🎒 ${this.t("my_rewards")}<span class="line"></span></div><div class="owned">${mine.map((p) => `
        <div class="orow glass"><div class="oi">${p.image ? `<img src="${kqEsc(p.image)}" alt="" data-fb="${kqEsc(p.icon || "🎁")}">` : kqEsc(p.icon || "🎁")}</div>
        <div class="grow"><b>${kqEsc(p.name)}</b><small>${this._ago(p.ts)}</small></div>
        ${p.refunded ? `<span class="chip">${this.t("refunded")}</span>` : p.delivered_at ? `<span class="chip ok">✓ ${this.t(p.delivery ? "handed" : "valid_now")}</span>` : `<span class="chip wait">${{ pickup: "🤝", bring: "🚚", appointment: "📅" }[this._mode(p)] || "🤝"} ${this.t("st_" + (["pickup", "bring", "appointment"].includes(this._mode(p)) ? this._mode(p) : "pickup"), { giver: kqEsc(this._giver(p)) })}</span>`}</div>`).join("")}</div>`;
    }
    return html;
  }

  _weekEarned() {
    const since = Date.now() - 7 * 86400000;
    const out = {};
    for (const h of this._data.history) {
      if (!["done", "approved", "streak"].includes(h.kind) || h.delta <= 0) continue;
      if (new Date(h.ts).getTime() < since) continue;
      out[h.child_id] = (out[h.child_id] || 0) + h.delta;
    }
    return out;
  }

  _histRow(h, showKid) {
    const kid = this._kid(h.child_id);
    const em = { grade: "🏅", timer_end: "⏱️", done: "✅", approved: "✅", submitted: "📨", rejected: "↩️", missed: "💤", purchase: "🎁", refund: "💸", delivered: "🤝", adjust: "✨", reset: "🧮", streak: "🔥", undone: "↩️" }[h.kind] || "•";
    const title = h.kind === "streak" ? this._plural("streak", Number(h.title)) : h.kind === "grade" ? `${h.title}: ${h.rating === "grade" || !h.label ? `${this.t("grade")} ${this._gradeLabel(h.grade)}` : h.label}` : h.title || this.t("h_" + h.kind);
    const delta = h.delta ? `<span class="delta ${h.delta > 0 ? "plus" : "minus"}">${h.delta > 0 ? "+" : ""}${h.delta} ${kqEsc(this._cur)}</span>` : "";
    return `<div class="hrow"><div class="hi">${em}</div><div class="ht">${showKid && kid ? `${kqEsc(kid.avatar)} ` : ""}${kqEsc(title)}<small>${this.t("h_" + h.kind)} · ${this._ago(h.ts)}</small></div>${delta}</div>`;
  }

  _kidTrophies(kid) {
    const list = this._data.instances.filter((i) => i.child_id === kid.id && i.status === "done" && (i.approved_at || "").slice(0, 10) === this._data.today);
    let html = `<div class="stats">
      <div class="stat glass"><div class="em">💰</div><b>${kid.earned_total || 0}</b><small>${this.t("earned_total")}</small></div>
      <div class="stat glass"><div class="em">🔥</div><b>${kid.best_streak || 0}</b><small>${this.t("best_streak")}</small></div>
      <div class="stat glass"><div class="em">✅</div><b>${list.length}</b><small>${this.t("done_today")}</small></div></div>`;
    if (this._s.show_leaderboard && this._data.children.length > 1) {
      const week = this._weekEarned();
      const ranked = [...this._data.children].sort((a, b) => (week[b.id] || 0) - (week[a.id] || 0));
      const medals = ["🥇", "🥈", "🥉"];
      html += `<div class="sect">🏁 ${this.t("leaderboard")}<span class="line"></span></div><div class="lb">${ranked.map((c, n) => `
        <div class="lbrow glass ${c.id === kid.id ? "me" : ""}"><span class="pos">${medals[n] || n + 1}</span><span class="av" style="--c:${kqEsc(c.color)}">${kqEsc(c.avatar)}</span>
        <b class="grow">${kqEsc(c.name)}</b><span class="delta plus">+${week[c.id] || 0} ${kqEsc(this._cur)}</span></div>`).join("")}</div>`;
    }
    const hist = this._data.history.filter((h) => h.child_id === kid.id && h.kind !== "submitted").slice(-15).reverse();
    html += `<div class="sect">🕘 ${this.t("recent")}<span class="line"></span></div>`;
    html += hist.length ? `<div class="hist">${hist.map((h) => this._histRow(h, false)).join("")}</div>` : `<p class="sub" style="font-weight:700">${this.t("nothing_yet")}</p>`;
    return html;
  }

  /* ------------------------------------------------------------ family */
  _renderFamily() {
    const d = this._data;
    return `<header class="famhead glass"><button class="logo" data-hold="parent">${KQ_LOGO(40)}</button><h1 class="grow">${d.me && d.me.is_parent ? this.t("family") : this.t("who_are_you")}</h1>${this._parentBtn()}</header>
      <div class="kids">${d.children.map((k) => {
        const pr = this._progress(k);
        const list = { length: pr.total };
        const done = pr.done;
        const pct = pr.pct;
        const next = pr.tiles.filter((g) => g.status === "open" && this._win(g.first) === "now").slice(0, 3).map((g) => g.task);
        return `<button class="kidtile glass" style="--c:${kqEsc(k.color)}" data-act="pick" data-id="${k.id}">
          <div class="row">${this._avatar(k)}<div class="grow"><h2>${kqEsc(k.name)}</h2><div class="kpts">${kqEsc(this._cur)} ${k.points}${k.streak ? ` <span class="pill fire">${this._icon("fire")}${k.streak}</span>` : ""}</div></div>
          <div class="ring ${list.length && done === list.length ? "done" : ""}" style="--p:${pct}"><span>${list.length && done === list.length ? "🏆" : `${done}/${list.length}`}</span></div></div>
          ${next.length ? `<div class="nexts">${next.map((t) => `<span>${this._iconInline(t.icon)}${kqEsc(t.title)}</span>`).join("")}</div>` : `<div class="nexts"><span>🎉 ${this.t("all_done")}</span></div>`}
        </button>`;
      }).join("")}</div>`;
  }

  _renderNoKids() {
    return `<header class="famhead glass"><button class="logo" data-hold="parent">${KQ_LOGO(40)}</button><h1 class="grow">KidQuest</h1>${this._parentBtn()}</header>
      <div class="empty"><div class="big">👨‍👩‍👧</div><h2>${this.t("no_kids")}</h2><p>${this.t("no_kids_sub")}</p>
      <p style="margin-top:16px"><button class="btn primary" data-act="parent">${this._icon("lock")}${this.t("parents")}</button></p></div>`;
  }

  _renderGate() {
    return `<div class="empty"><div style="display:inline-block;margin-bottom:8px">${KQ_LOGO(80)}</div><h2>${this.t("parents")}</h2>
      <p style="margin-top:16px"><button class="btn primary" data-act="parent">${this._icon("lock")}${this.t("parents")}</button></p></div>`;
  }

  /* ------------------------------------------------------------ parent */
  _renderParent(fixed) {
    const d = this._data;
    const appr = d.instances.filter((i) => i.status === "pending").length;
    const deliv = d.purchases.filter((p) => p.delivery && !p.delivered_at && !p.refunded).length;
    const tabs = [
      ["overview", "home", this.t("p_overview"), appr + deliv],
      ["tasks", "list", this.t("p_tasks")],
      ["kids", "kids", this.t("p_kids")],
      ["shop", "gift", this.t("p_shop")],
      ["history", "clock", this.t("p_history")],
      ["settings", "cog", this.t("p_settings")],
      ["dashboard", "code", this.t("p_dashboard")],
    ];
    let body = "";
    switch (this._ptab) {
      case "tasks": body = this._pTasks(); break;
      case "kids": body = this._pKids(); break;
      case "shop": body = this._pShop(); break;
      case "history": body = this._pHistory(); break;
      case "settings": body = this._pSettings(); break;
      case "dashboard": body = this._pDashboard(); break;
      default: body = this._pOverview();
    }
    const close = fixed && !this._token ? "" : `<button class="btn small" data-act="close-admin">${this._icon(this._token ? "lock" : "close")}${this._token ? this.t("lock") : ""}</button>`;
    return `<header class="famhead glass"><span class="logo">${KQ_LOGO(40)}</span><h1 class="grow">${this.t("parents")}</h1>${close}</header>
      <nav class="ptabs glass">${tabs.map(([k, ic, l, n]) => `<button class="tab ${this._ptab === k ? "on" : ""}" data-act="ptab" data-v="${k}">${this._icon(ic)}${l}${n ? `<span class="cnt">${n}</span>` : ""}</button>`).join("")}</nav>
      <section>${body}</section>`;
  }

  _pOverview() {
    const d = this._data;
    const pend = d.instances.filter((i) => i.status === "pending").sort((a, b) => String(a.completed_at).localeCompare(String(b.completed_at)));
    const deliv = d.purchases.filter((p) => p.delivery && !p.delivered_at && !p.refunded);
    let left = `<div class="panel glass"><h2>📨 ${this.t("approvals")}<span class="sp"></span>${pend.length > 1 ? `<button class="btn small ok" data-act="approve-all">${this.t("approve_all")}</button>` : ""}</h2>`;
    left += pend.length ? pend.map((i) => {
      const k = this._kid(i.child_id) || {};
      const t = this._task(i.task_id) || { title: "?", icon: "❔" };
      return `<div class="prow"><div class="pa" style="--c:${kqEsc(k.color)}">${kqEsc(k.avatar)}</div>
        <div class="pt"><b>${this._iconInline(t.icon)}${kqEsc(t.title)}</b><small>${kqEsc(k.name)} · ${i.valid_until && i.valid_until < this._data.today ? `<span class="old">${this.t("from_day", { d: this._shortDate(i.date) })}</span> · ` : ""}${this._ago(i.completed_at)} · +${i.points} ${kqEsc(this._cur)}${this._rating(t) !== "none" ? " · 🏅 " + this.t("rating_short") : ""}</small></div>
        <div class="acts"><button class="sq no" data-act="reject" data-id="${i.id}" title="${this.t("reject")}">${this._icon("undo")}</button><button class="sq ok" data-act="approve" data-id="${i.id}" title="${this.t("approve")}">${this._icon("check")}</button></div></div>`;
    }).join("") : `<p class="sub" style="font-weight:700;margin:0">${this.t("nothing_pending")}</p>`;
    left += `</div>`;
    const timers = this._timersFor(null);
    if (timers.length) {
      left += `<div class="panel glass" style="margin-top:14px"><h2>⏱️ ${this.t("running")}</h2>${timers.map((t) => {
        const k = this._kid(t.child_id) || {};
        return `<div class="prow"><div class="pa">${this._emojiOrImg(t.icon || "⏱️")}</div><div class="pt"><b>${kqEsc(t.name)}</b><small>${kqEsc(k.avatar || "")} ${kqEsc(k.name || "")} · ${this.t("mins_left", { n: this._minsLeft(t) })}</small></div>
          <div class="acts"><button class="sq no" data-act="end-timer" data-id="${t.id}" title="${this.t("end_timer")}">${this._icon("close")}</button></div></div>`;
      }).join("")}</div>`;
    }
    if (deliv.length) {
      left += `<div class="panel glass" style="margin-top:14px"><h2>🤝 ${this.t("deliveries")}</h2>${deliv.map((p) => {
        const k = this._kid(p.child_id) || {};
        return `<div class="prow"><div class="pa">${p.image ? `<img src="${kqEsc(p.image)}" alt="" data-fb="${kqEsc(p.icon || "🎁")}">` : kqEsc(p.icon || "🎁")}</div>
          <div class="pt"><b>${kqEsc(p.name)}</b><small>${kqEsc(k.avatar || "")} ${kqEsc(k.name || "")} · ${this._ago(p.ts)}</small></div>
          <div class="acts"><button class="sq" data-act="refund" data-id="${p.id}" title="${this.t("refund")}">💸</button><button class="sq ok" data-act="deliver" data-id="${p.id}" title="${this.t("deliver")}">${this._icon("check")}</button></div></div>`;
      }).join("")}</div>`;
    }
    const right = `<div class="panel glass"><h2>👨‍👩‍👧 ${this.t("kids_today")}</h2>${d.children.map((k) => {
      const pr = this._progress(k);
      const list = { length: pr.total };
      const done = pr.done;
      const pct = pr.pct;
      return `<div class="kidmini" style="--accent:${kqEsc(k.color)}">${this._avatar(k)}
        <div class="grow"><b style="font-weight:900">${kqEsc(k.name)}</b><div class="sub" style="font-weight:800;font-size:13px">${kqEsc(this._cur)} ${k.points}${k.streak ? ` · 🔥 ${k.streak}` : ""}</div>
        <div class="quick" style="margin-top:6px"><button class="btn small" data-act="pts" data-id="${k.id}" data-v="-1">−1</button><button class="btn small" data-act="pts" data-id="${k.id}" data-v="1">+1</button><button class="btn small" data-act="pts" data-id="${k.id}" data-v="5">+5</button><button class="btn small" data-act="pts-ask" data-id="${k.id}">${this.t("points_custom")}</button></div></div>
        <div class="ring ${list.length && done === list.length ? "done" : ""}" style="--p:${pct}"><span>${done}/${list.length}</span></div></div>`;
    }).join("") || `<p class="sub">${this.t("no_kids")}</p>`}</div>`;
    return `<div class="pgrid"><div>${left}</div><div>${right}</div></div>`;
  }

  _schedText(t) {
    const days = this.t("days");
    let s = this.t("sch_" + t.schedule);
    if (t.schedule === "weekdays") {
      const ds = t.days || [];
      s = ds.length === 5 && [0, 1, 2, 3, 4].every((x) => ds.includes(x)) ? `${days[0]}–${days[4]}` : ds.length === 2 && ds.includes(5) && ds.includes(6) ? `${days[5]}+${days[6]}` : ds.map((x) => days[x]).join(", ");
    } else if (t.schedule === "weekly") s = this.t("sch_week_txt");
    else if (t.schedule === "monthly") s = `${this.t("sch_monthly")} ${this.t("sch_month_txt", { d: t.day_of_month })}`;
    const parts = [s];
    const slots = (t.slots || [t.slot || "any"]).filter((x) => x !== "any");
    if (slots.length && ["daily", "weekdays"].includes(t.schedule)) parts.push(slots.map((x) => this.t("slot_" + x)).join(" + "));
    if (this._rating(t) !== "none") parts.push("🏅 " + this.t("rating_" + this._rating(t)));
    if (t.due_time) parts.push("🕒 " + t.due_time);
    return parts.join(" · ");
  }

  _avs(ids) {
    const kids = ids && ids.length ? ids.map((id) => this._kid(id)).filter(Boolean) : this._data.children;
    return `<span class="avs">${kids.map((k) => `<span style="background:${kqEsc(k.color)}">${kqEsc(k.avatar)}</span>`).join("")}</span>`;
  }

  _pTasks() {
    const tasks = this._data.tasks;
    const active = tasks.filter((t) => t.active);
    const inactive = tasks.filter((t) => !t.active);
    const row = (t) => `<div class="prow click ${t.active ? "" : "off"}" data-act="edit-task" data-id="${t.id}">
      <div class="pa">${this._emojiOrImg(t.icon)}</div>
      <div class="pt"><b>${kqEsc(t.title)}</b><small>${this._schedText(t)}</small></div>
      ${this._avs(t.child_ids)}<span class="chip pts">+${t.points}</span></div>`;
    return `<div class="panel glass"><h2>🗺️ ${this.t("p_tasks")}<span class="sp"></span><button class="btn small primary" data-act="new-task">${this._icon("plus")}${this.t("new_task")}</button></h2>
      ${active.map(row).join("") || `<p class="sub">—</p>`}
      ${inactive.length ? `<div class="sect">⏸ ${this.t("active")}: ✗<span class="line"></span></div>${inactive.map(row).join("")}` : ""}</div>`;
  }

  _pKids() {
    const kids = this._data.children;
    return `<div class="panel glass"><h2>👨‍👩‍👧 ${this.t("p_kids")}<span class="sp"></span><button class="btn small primary" data-act="new-kid">${this._icon("plus")}${this.t("new_kid")}</button></h2>
      ${kids.map((k) => `<div class="prow click" data-act="edit-kid" data-id="${k.id}"><div class="pa" style="--c:${kqEsc(k.color)}">${kqEsc(k.avatar)}</div>
      <div class="pt"><b>${kqEsc(k.name)}</b><small>${kqEsc(this._cur)} ${k.points} · 🔥 ${k.streak || 0} · ${k.user_id ? "👤 " + kqEsc(this._userName(k.user_id)) : this.t("no_user")}</small></div>${this._icon("edit")}</div>`).join("") || `<p class="sub">${this.t("no_kids")}</p>`}</div>`;
  }

  _userName(id) {
    const u = (this._users?.users || []).find((x) => x.id === id);
    return u ? u.name : "✓";
  }

  _pShop() {
    const d = this._data;
    const items = d.shop;
    const purchases = d.purchases.slice(-30).reverse();
    return `<div class="panel glass"><h2>🎁 ${this.t("p_shop")}<span class="sp"></span><button class="btn small primary" data-act="new-item">${this._icon("plus")}${this.t("new_item")}</button></h2>
      <div class="rewards">${items.map((it) => this._rewardCard(it, null, { editable: true })).join("")}</div></div>
      ${purchases.length ? `<div class="panel glass" style="margin-top:14px"><h2>🧾 ${this.t("purchases")}</h2>${purchases.map((p) => {
        const k = this._kid(p.child_id) || {};
        return `<div class="prow"><div class="pa">${p.image ? `<img src="${kqEsc(p.image)}" alt="" data-fb="${kqEsc(p.icon || "🎁")}">` : kqEsc(p.icon || "🎁")}</div>
        <div class="pt"><b>${kqEsc(p.name)}</b><small>${kqEsc(k.avatar || "")} ${kqEsc(k.name || "?")} · ${p.price} ${kqEsc(this._cur)} · ${this._ago(p.ts)}</small></div>
        ${p.refunded ? `<span class="chip">${this.t("refunded")}</span>` : `${!p.delivered_at ? `<button class="sq ok" data-act="deliver" data-id="${p.id}">${this._icon("check")}</button>` : `<span class="chip ok">✓</span>`}<button class="sq" data-act="refund" data-id="${p.id}" title="${this.t("refund")}">💸</button>`}</div>`;
      }).join("")}</div>` : ""}`;
  }

  _pHistory() {
    const d = this._data;
    const hist = d.history.filter((h) => !this._hfilter || h.child_id === this._hfilter).slice(-80).reverse();
    return `<div class="panel glass"><h2>🕘 ${this.t("p_history")}<span class="sp"></span><button class="btn small danger" data-act="clear-ask">${this._icon("trash")}${this.t("clear_history")}</button></h2>
      <div class="filters seg ${d.children.length < 2 ? "hidden" : ""}"><button class="${!this._hfilter ? "on" : ""}" data-act="hfilter" data-v="">${this.t("all_kids")}</button>${d.children.map((k) => `<button class="${this._hfilter === k.id ? "on" : ""}" data-act="hfilter" data-v="${k.id}">${kqEsc(k.avatar)} ${kqEsc(k.name)}</button>`).join("")}</div>
      <div class="hist">${hist.map((h) => this._histRow(h, true)).join("") || `<p class="sub">${this.t("nothing_yet")}</p>`}</div></div>`;
  }

  _tg(key, label, hint) {
    const v = !!this._s[key];
    return `<label class="toggle"><input type="checkbox" data-s="${key}" ${v ? "checked" : ""}><span class="sw"></span><span class="grow">${label}${hint ? `<small>${hint}</small>` : ""}</span></label>`;
  }

  _pSettings() {
    const s = this._s;
    const u = this._users;
    if (!u) this._loadUsers();
    const me = this._data.me || {};
    const parents = (u?.users || []).filter((x) => !x.is_admin);
    const notify = u?.notify || [];
    const game = `<div class="panel glass"><h2>📋 ${this.t("s_game")}</h2>
      <div class="field"><label>${this.t("s_currency")}</label><button class="curbtn" data-act="cur-open"><span class="curic">${kqEsc(s.currency_icon)}</span><span class="grow"><b>${kqEsc(s.currency_name)}</b><small>${this.t("cur_change")}</small></span>${this._icon("edit")}</button></div>
      <div class="field"><label>${this.t("s_parent_names")}</label><div class="pnames">${(() => { const n = [...this._parentNames()]; while (n.length < Math.max(2, this._pnExtra || 0)) n.push(""); return n.slice(0, 4).map((v, i) => `<input class="inp" maxlength="30" data-pn="${i}" value="${kqEsc(v)}" placeholder="${kqEsc(this.t("pn_ph")[i] || "")}">`).join(""); })()}</div>
        ${this._parentNames().length < 4 ? `<button class="btn small" style="margin-top:8px" data-act="pn-add">${this._icon("plus")}${this.t("pn_add")}</button>` : ""}<small class="sub hint">${this.t("pn_hint", { p: kqEsc(this._parents()) })}</small></div>
      ${this._tg("approval_required", this.t("s_approval"))}${this._tg("kid_undo", this.t("s_kid_undo"))}${this._tg("shop_lock", this.t("s_shop_lock"))}${this._tg("carry_over", this.t("s_carry"))}
      ${this._tg("slot_windows", this.t("s_slot_windows"), this.t("s_slot_windows_hint"))}
      ${s.slot_windows !== false ? `<div class="cols2"><div class="field"><label>🌅 ${this.t("s_morning_end")}</label><input class="inp" type="time" data-s="morning_end" value="${kqEsc(s.morning_end || "12:00")}"></div><div class="field"><label>🌙 ${this.t("s_evening_start")}</label><input class="inp" type="time" data-s="evening_start" value="${kqEsc(s.evening_start || "17:00")}"></div></div>` : ""}
      <div class="cols2" style="margin-top:8px"><div class="field"><label>${this.t("s_day_start")}</label><input class="inp" type="time" data-s="day_start" value="${kqEsc(s.day_start)}"></div><div></div>
      <div class="field"><label>${this.t("s_streak_days")}</label><input class="inp" type="number" min="0" data-s="streak_days" value="${s.streak_days}"></div>
      <div class="field"><label>${this.t("s_streak_bonus")}</label><input class="inp" type="number" min="0" data-s="streak_bonus" value="${s.streak_bonus}"></div></div></div>`;
    const show = `<div class="panel glass"><h2>🎨 ${this.t("s_show")}</h2>${this._tg("show_leaderboard", this.t("s_leaderboard"))}${this._tg("sounds", this.t("s_sounds"))}${this._tg("confetti", this.t("s_confetti"))}${this._tg("sidebar", this.t("s_sidebar"))}</div>`;
    const sec = `<div class="panel glass"><h2>🔐 ${this.t("s_security")}</h2>
      ${parents.length ? `<div class="field"><span class="lbl">${this.t("s_parents")}</span><div class="seg">${parents.map((p) => `<button class="${(s.parents || []).includes(p.id) ? "on" : ""}" data-act="parent-toggle" data-id="${p.id}">👤 ${kqEsc(p.name)}</button>`).join("")}</div></div>` : ""}
      <div class="field"><span class="lbl">${this.t("s_pin")} · ${s.has_pin ? "✅ " + this.t("s_pin_set") : this.t("s_pin_none")}</span>
      <div class="row"><input class="inp grow" type="password" inputmode="numeric" maxlength="8" placeholder="${this.t("s_pin_new")}" data-pin-new autocomplete="new-password"><button class="btn" data-act="pin-save">${this.t("s_pin_save")}</button></div>
      ${s.has_pin && me.is_parent ? `<button class="btn small danger" style="margin-top:8px" data-act="pin-remove">${this.t("s_pin_remove")}</button>` : ""}</div></div>`;
    const sel = s.notify_services || [];
    const note = `<div class="panel glass"><h2>📲 ${this.t("s_notify")}</h2>
      <div class="field"><span class="lbl">${this.t("s_notify_devices")}</span>${notify.length ? `<div class="seg">${notify.map((n) => `<button class="${sel.includes(n) ? "on" : ""}" data-act="notify-toggle" data-id="${kqEsc(n)}">📱 ${kqEsc(n.replace("notify.", "").replace("mobile_app_", ""))}</button>`).join("")}</div>` : `<p class="sub" style="margin:0">${u ? this.t("s_none_found") : "…"}</p>`}</div>
      ${this._tg("notify_persistent", this.t("s_notify_persistent"), this.t("s_notify_persistent_hint"))}
      ${this._tg("notify_done", this.t("s_notify_done"))}${this._tg("notify_purchase", this.t("s_notify_buy"))}</div>`;
    return `<div class="twocol"><div style="display:flex;flex-direction:column;gap:14px">${game}${show}</div><div style="display:flex;flex-direction:column;gap:14px">${sec}${note}</div></div>`;
  }

  async _loadUsers() {
    if (this._usersLoading) return;
    this._usersLoading = true;
    try {
      this._users = await this._hass.connection.sendMessagePromise({ type: "kidquest/users", token: this._token || undefined });
    } catch (e) { this._users = { users: [], notify: [] }; }
    this._usersLoading = false;
    if (this._admin || this._route?.view === "parent") this._render();
    if (this._modal) this._renderModal();
  }

  _yamlFull() {
    const d = this._data;
    const de = this._lang === "de";
    const admins = (this._users?.users || []).filter((u) => u.is_admin).map((u) => u.id);
    const parentIds = [...new Set([...admins, ...(this._s.parents || [])])];
    const vis = (ids) => ids.length ? `    visible:\n${ids.map((id) => `      - user: ${id}`).join("\n")}\n` : "";
    const slug = (n) => String(n).toLowerCase().normalize("NFKD").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "") || "kind";
    let y = `title: KidQuest\nviews:\n  - title: ${de ? "Familie" : "Family"}\n    path: ${de ? "familie" : "family"}\n    icon: mdi:shield-star\n    type: panel\n    cards:\n      - type: custom:kidquest-card\n        mode: family\n`;
    for (const k of d.children) {
      y += `  - title: ${JSON.stringify(k.name)}\n    path: ${slug(k.name)}\n    icon: mdi:account-star\n    type: panel\n${k.user_id ? vis([k.user_id, ...parentIds]) : ""}    cards:\n      - type: custom:kidquest-card\n        mode: kid\n        child: ${JSON.stringify(k.name)}\n`;
    }
    y += `  - title: ${de ? "Eltern" : "Parents"}\n    path: ${de ? "eltern" : "parents"}\n    icon: mdi:shield-account\n    type: panel\n${vis(parentIds)}    cards:\n      - type: custom:kidquest-card\n        mode: parent\n`;
    return y;
  }

  _pDashboard() {
    if (!this._users) this._loadUsers();
    const d = this._data;
    const block = (id, title, sub, yaml) => `<div class="dcard glass"><div class="row"><div class="grow"><h3>${title}</h3><p>${sub}</p></div><button class="btn small" data-act="copy" data-id="${id}">${this._icon("copy")}${this.t("copy")}</button></div><pre class="code" data-code="${id}">${kqEsc(yaml)}</pre></div>`;
    const kidYaml = d.children.map((k) => `type: custom:kidquest-card\nmode: kid\nchild: ${JSON.stringify(k.name)}`).join("\n\n# ---\n\n") || "type: custom:kidquest-card\nmode: kid\nchild: Name";
    return `<p class="sub" style="font-weight:700;margin:0 4px 14px">${this.t("d_intro")}</p><div class="twocol">
      ${block("auto", "✨ " + this.t("d_auto"), this.t("d_auto_sub"), "type: custom:kidquest-card")}
      ${block("kid", "🧒 " + this.t("d_kid"), this.t("d_kid_sub"), kidYaml)}
      ${block("parent", "🛡️ " + this.t("d_parent"), this.t("d_parent_sub"), "type: custom:kidquest-card\nmode: parent")}
      ${block("family", "🖼️ " + this.t("d_family"), this.t("d_family_sub"), "type: custom:kidquest-card\nmode: family")}
      </div><div style="margin-top:14px">${block("full", "🧩 " + this.t("d_full"), this.t("d_full_sub"), this._yamlFull())}</div>`;
  }

  /* ------------------------------------------------------------ modals */
  _openModal(m) { this._modal = m; this._renderModal(); }
  _closeModal() { this._modal = null; this._mw.innerHTML = ""; }

  _renderModal() {
    const m = this._modal;
    if (!m) { this._mw.innerHTML = ""; return; }
    let inner = "";
    let narrow = false;
    switch (m.kind) {
      case "pin": inner = this._mPin(); narrow = true; break;
      case "confirm": inner = this._mConfirm(); narrow = true; break;
      case "buy": inner = this._mBuy(); narrow = true; break;
      case "cele": inner = this._mCele(); narrow = true; break;
      case "task": inner = this._mTask(); break;
      case "kid": inner = this._mKid(); break;
      case "item": inner = this._mItem(); break;
      case "points": inner = this._mPoints(); narrow = true; break;
      case "grade": inner = this._mGrade(); narrow = true; break;
      case "currency": inner = this._mCurrency(); narrow = true; break;
      case "info": inner = `<div class="cele"><div class="big">🔐</div><p style="margin-top:12px">${kqEsc(m.text)}</p><button class="btn primary" data-act="close-modal">OK</button></div>`; narrow = true; break;
    }
    const scroll = this._mw.querySelector(".modal")?.scrollTop || 0;
    this._mw.innerHTML = `<div class="layer" data-act="layer"><div class="modal ${narrow ? "narrow" : ""}" role="dialog">${inner}</div></div>`;
    const mod = this._mw.querySelector(".modal");
    if (mod) mod.scrollTop = scroll;
    this._wireImages(this._mw);
    if (m.focus) { const f = this._mw.querySelector(m.focus); if (f) f.focus(); m.focus = null; }
  }

  _mhead(title) { return `<div class="mhead"><h2 class="grow">${title}</h2><button class="iconbtn" data-act="close-modal">${this._icon("close")}</button></div>`; }

  _mPin() {
    const m = this._modal;
    const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "back", "0", "ok"];
    return `<div class="pin">${this._mhead("🔐 " + this.t("pin_title"))}<p class="sub" style="font-weight:700;margin:0">${this.t("pin_sub")}</p>
      <div class="dots ${m.shake ? "shake" : ""}">${Array.from({ length: Math.max(4, m.value.length) }, (_, n) => `<i class="${n < m.value.length ? "on" : ""}"></i>`).join("")}</div>
      <div class="err">${m.err ? kqEsc(m.err) : ""}</div>
      <div class="pad">${keys.map((k) => `<button data-act="pin" data-v="${k}">${k === "back" ? this._icon("back") : k === "ok" ? this._icon("check") : k}</button>`).join("")}</div></div>`;
  }

  _mConfirm() {
    const m = this._modal;
    return `<div class="cele"><div class="big" style="font-size:60px">${m.emoji || "❓"}</div><h2 style="font-size:20px">${kqEsc(m.text)}</h2>
      <div class="mfoot"><button class="btn grow" data-act="close-modal">${this.t("cancel")}</button><button class="btn ${m.danger ? "danger" : "primary"} grow" data-act="confirm-yes">${kqEsc(m.yes)}</button></div></div>`;
  }

  _mBuy() {
    const it = (this._data.shop || []).find((x) => x.id === this._modal.id);
    const kid = this._kid(this._modal.kid);
    if (!it || !kid) return "";
    return `<div class="cele"><div style="max-width:240px;margin:0 auto 14px">${this._rewardCard(it, null)}</div>
      <h2 style="font-size:20px">${this.t("buy_q", { t: kqEsc(it.name), p: `${it.price} ${kqEsc(this._cur)}` })}</h2>
      <p>${kqEsc(this._cur)} ${kid.points} → ${kid.points - it.price}</p>
      <div class="howbox"><b>${this.t("how_title")}</b><span>${this._howText(it)}</span></div>
      <div class="mfoot"><button class="btn grow" data-act="close-modal">${this.t("cancel")}</button><button class="btn primary grow" data-act="buy" data-id="${it.id}">${this._icon("gift")}${this.t("buy")}</button></div></div>`;
  }

  _mCele() {
    const m = this._modal;
    return `<div class="cele"><div class="big ${m.anim ? "fx-" + m.anim : ""}">${m.image ? `<img src="${kqEsc(m.image)}" alt="" data-fb="${kqEsc(m.icon || "🎉")}">` : kqEsc(m.icon || "🎉")}</div>
      <h2>${this.t("bought")}</h2><p>${this.t("bought_lead", { t: kqEsc(m.name) })} ${this._howText(m.item || {}, { e: kqEsc(m.entity || "") })}</p>
      <button class="btn primary" data-act="close-modal">🎉 OK</button></div>`;
  }

  _mCurrency() {
    const d = this._modal.draft;
    const presets = this.t("cur_presets");
    return `${this._mhead("🪙 " + this.t("s_currency"))}
      <div class="curpre">${presets.map(([ic, nm]) => `<button class="${d.icon === ic && d.name === nm ? "on" : ""}" data-act="cur-preset" data-v="${kqEsc(ic)}|${kqEsc(nm)}"><span>${ic}</span>${kqEsc(nm)}</button>`).join("")}</div>
      <div class="field" style="margin-top:14px"><label>${this.t("cur_own_icon")}</label>${this._emojiGrid("icon", ["⭐", "🌟", "💎", "🪙", "🏅", "🏆", "❤️", "🍀", "🍪", "⚽", "⚡", "🔥", "🦄", "🎈", "🧸", "🍬", "🌈", "👑", "🚀", "🐾"], d.icon)}
        <input class="inp" style="margin-top:6px;max-width:140px" data-f="icon" value="${kqEsc(d.icon)}"></div>
      <div class="field"><label>${this.t("s_currency_name")}</label><input class="inp" data-f="name" maxlength="20" value="${kqEsc(d.name)}"></div>
      <div class="curprev"><span>${kqEsc(d.icon)}</span> 42 ${kqEsc(d.name)}</div>
      <div class="mfoot"><span class="sp"></span><button class="btn" data-act="close-modal">${this.t("cancel")}</button><button class="btn primary" data-act="cur-save">${this.t("save")}</button></div>`;
  }

  _mGrade() {
    const inst = this._data.instances.find((i) => i.id === this._modal.id);
    const task = inst && this._task(inst.task_id);
    const kid = inst && this._kid(inst.child_id);
    if (!task || !kid) return "";
    const r = this._rating(task);
    const levels = this._ratingLevels(task);
    return `${this._mhead("🏅 " + this.t(r === "grade" ? "grade_q" : "rate_q"))}<p class="sub" style="margin:0 0 12px;font-weight:700">${kqEsc(kid.avatar)} ${kqEsc(kid.name)} · ${kqEsc(task.title)} · +${inst.points} ${kqEsc(this._cur)}</p>
      <div class="gpick ${r}">${levels.map((l) => `<button data-act="grade-pick" data-v="${l.key}"><b>${kqEsc(l.big)}</b>${l.small ? `<small>${kqEsc(l.small)}</small>` : ""}<span class="${l.bonus ? "plus" : ""}">${l.bonus ? `+${l.bonus} ${kqEsc(this._cur)}` : "–"}</span></button>`).join("")}</div>
      <button class="btn" style="width:100%;margin-top:10px" data-act="grade-pick" data-v="">${this.t(r === "grade" ? "approve_no_grade" : "approve_no_rating")}</button>`;
  }

  _mPoints() {
    const m = this._modal;
    const kid = this._kid(m.id);
    if (!kid) return "";
    return `${this._mhead(`${kqEsc(kid.avatar)} ${kqEsc(kid.name)}`)}
      <div class="field"><label>${this.t("points")} (+/−)</label><div class="stepper"><button class="sq" data-act="step" data-f="delta" data-v="-1">−</button><input class="inp" type="number" data-f="delta" value="${m.draft.delta}"><button class="sq" data-act="step" data-f="delta" data-v="1">+</button></div></div>
      <div class="field"><label>${this.t("reason")}</label><input class="inp" data-f="reason" value="${kqEsc(m.draft.reason)}"></div>
      <div class="mfoot"><span class="sp"></span><button class="btn primary" data-act="save-points">${this.t("save")}</button></div>`;
  }

  _seg(field, options, value) {
    return `<div class="seg">${options.map(([v, l]) => `<button class="${String(value) === String(v) ? "on" : ""}" data-act="set" data-f="${field}" data-v="${kqEsc(v)}">${l}</button>`).join("")}</div>`;
  }
  _kidChips(field, ids) {
    const kids = this._data.children;
    if (kids.length === 1) return `<div class="seg kids"><button class="on" disabled>${kqEsc(kids[0].avatar)} ${kqEsc(kids[0].name)}</button></div>`;
    return `<div class="seg kids"><button class="${!ids.length ? "on" : ""}" data-act="set-all" data-f="${field}">👨‍👩‍👧 ${this.t("everyone")}</button>${kids.map((k) => `<button class="${ids.includes(k.id) ? "on" : ""}" data-act="toggle" data-f="${field}" data-v="${k.id}">${kqEsc(k.avatar)} ${kqEsc(k.name)}</button>`).join("")}</div>`;
  }
  _emojiGrid(field, list, value) {
    this._egrid = this._egrid || {};
    this._egrid[field] = list;
    const q = (this._modal && this._modal.esearch && this._modal.esearch[field]) || "";
    return `<input class="inp esearch" type="search" enterkeyhint="search" placeholder="🔍 ${this.t("icon_search")}" data-esearch="${field}" value="${kqEsc(q)}" autocomplete="off">
      <div class="emojis" data-egrid="${field}">${this._emojiItems(field, q, value)}</div>`;
  }
  _emojiItems(field, q, value) {
    let list = this._egrid[field] || [];
    let hint = "";
    const query = String(q || "").trim();
    if (/^mdi:[a-z0-9-]+$/.test(query)) list = [query];
    else if (query) {
      list = kqEmojiSearch(query);
      if (!list.length) hint = `<p class="sub ehint">${this.t("icon_none", { q: kqEsc(query) })}</p>`;
    }
    return list.map((e) => `<button class="${value === e ? "on" : ""}" data-act="set" data-f="${field}" data-v="${kqEsc(e)}" title="${kqEsc(e)}">${this._emojiOrImg(e)}</button>`).join("") + hint;
  }
  _toggleF(field, label, value, hint) {
    return `<label class="toggle"><input type="checkbox" data-f="${field}" ${value ? "checked" : ""}><span class="sw"></span><span class="grow">${label}${hint ? `<small>${hint}</small>` : ""}</span></label>`;
  }
  _stepper(field, value, min = 0) {
    return `<div class="stepper"><button class="sq" data-act="step" data-f="${field}" data-v="-1" data-min="${min}">−</button><input class="inp" type="number" min="${min}" data-f="${field}" value="${kqEsc(value)}"><button class="sq" data-act="step" data-f="${field}" data-v="1">+</button></div>`;
  }

  _defaultLevels() {
    return this._lang === "de"
      ? [{ label: "Super gemacht 🌟", bonus: 3 }, { label: "Gut gemacht 👍", bonus: 1 }, { label: "Okay", bonus: 0 }]
      : [{ label: "Awesome 🌟", bonus: 3 }, { label: "Well done 👍", bonus: 1 }, { label: "Okay", bonus: 0 }];
  }

  _ratingFields(d) {
    const r = d.rating || "none";
    let body = "";
    const cur = kqEsc(this._cur);
    if (r === "grade") body = `<div class="grades">${["1", "2", "3", "4", "5", "6"].map((g) => `<label class="gcell"><span>${this.t("grade")} ${this._gradeLabel(g)}</span><input class="inp" type="number" min="0" inputmode="numeric" data-gb="grade_bonus:${g}" value="${Number((d.grade_bonus || {})[g] || 0)}"></label>`).join("")}</div>`;
    if (r === "stars") body = `<div class="grades stars">${["5", "4", "3", "2", "1"].map((g) => `<label class="gcell"><span>${"★".repeat(Number(g))}</span><input class="inp" type="number" min="0" inputmode="numeric" data-gb="stars_bonus:${g}" value="${Number((d.stars_bonus || {})[g] || 0)}"></label>`).join("")}</div>`;
    if (r === "custom") {
      const lv = d.custom_levels || [];
      body = `<div class="levels">${lv.map((l, i) => `<div class="lvrow"><input class="inp grow" maxlength="40" placeholder="${this.t("level_ph")}" data-lv="${i}:label" value="${kqEsc(l.label)}"><span class="plusl">+</span><input class="inp lvb" type="number" min="0" inputmode="numeric" data-lv="${i}:bonus" value="${Number(l.bonus || 0)}"><button class="sq" data-act="lv-del" data-v="${i}" title="${this.t("delete")}">${this._icon("trash")}</button></div>`).join("")}
        ${lv.length < 6 ? `<button class="btn small addbtn" data-act="lv-add">${this._icon("plus")}${this.t("level_add")}</button>` : ""}</div>`;
    }
    return `<div class="field actbox"><label>🏅 ${this.t("rating_title")}</label>
      ${this._seg("rating", [["none", this.t("rating_none")], ["grade", "📝 " + this.t("rating_grade")], ["stars", "⭐ " + this.t("rating_stars")], ["custom", "✏️ " + this.t("rating_custom")]], r)}
      ${r !== "none" ? `<div style="margin-top:10px">${body}</div><small class="sub hint">${this.t("rating_hint_" + r, { cur })}</small>` : `<small class="sub hint">${this.t("rating_hint_none")}</small>`}</div>`;
  }

  _mTask() {
    const d = this._modal.draft;
    const isNew = !d.task_id;
    const days = this.t("days");
    return `${this._mhead(isNew ? "✨ " + this.t("new_task") : "✏️ " + this.t("edit_task"))}
      <div class="field"><label>${this.t("icon")}</label>${this._emojiGrid("icon", KQ_TASK_EMOJI, d.icon)}<input class="inp" style="margin-top:6px;max-width:120px" data-f="icon" value="${kqEsc(d.icon)}"></div>
      <div class="field"><label>${this.t("title")}</label><input class="inp" data-f="title" value="${kqEsc(d.title)}" maxlength="60" data-autofocus></div>
      <div class="field"><label>${this.t("description")}</label><input class="inp" data-f="description" value="${kqEsc(d.description || "")}" maxlength="240"></div>
      <div class="field"><label>${this.t("points")} ${kqEsc(this._cur)}</label>${this._stepper("points", d.points)}</div>
      <div class="field"><label>${this.t("for_whom")}</label>${this._kidChips("child_ids", d.child_ids)}</div>
      <div class="field"><label>${this.t("repeat")}</label>${this._seg("schedule", [["once", this.t("sch_once")], ["daily", this.t("sch_daily")], ["weekdays", this.t("sch_weekdays")], ["weekly", this.t("sch_weekly")], ["monthly", this.t("sch_monthly")]], d.schedule)}</div>
      ${d.schedule === "weekdays" ? `<div class="field"><div class="seg">${days.map((n, i) => `<button class="${d.days.includes(i) ? "on" : ""}" data-act="toggle-day" data-v="${i}">${n}</button>`).join("")}</div></div>` : ""}
      ${d.schedule === "monthly" ? `<div class="field"><label>${this.t("day_of_month")}</label>${this._stepper("day_of_month", d.day_of_month, 1)}</div>` : ""}
      ${["daily", "weekdays"].includes(d.schedule) ? `<div class="field"><label>${this.t("time_of_day")}</label><div class="seg">${[["any", "✨ " + this.t("slot_any_l")], ["morning", "🌅 " + this.t("slot_morning")], ["noon", "☀️ " + this.t("slot_noon")], ["evening", "🌙 " + this.t("slot_evening")]].map(([v, l]) => `<button class="${d.slots.includes(v) ? "on" : ""}" data-act="toggle-slot" data-v="${v}">${l}</button>`).join("")}</div><small class="sub hint">${this.t("slots_hint")}</small></div>` : ""}
      <div class="field"><label>${this.t("per_day")}</label>${this._stepper("per_day", d.per_day, 1)}${Number(d.per_day) > 1 ? `<small class="sub hint">${this.t("per_day_hint")}</small>
        <label class="lbl" style="margin-top:10px;display:block">${this.t("cooldown")}</label><div class="seg" style="margin-top:6px">${[[0, this.t("cd_0")], [30, "30 " + this.t("min")], [60, this.t("cd_h", { n: 1 })], [120, this.t("cd_h", { n: 2 })], [180, this.t("cd_h", { n: 3 })], [240, this.t("cd_h", { n: 4 })]].map(([v, l]) => `<button class="${Number(d.cooldown || 0) === v ? "on" : ""}" data-act="set" data-f="cooldown" data-v="${v}">${l}</button>`).join("")}</div><small class="sub hint">${this.t("cooldown_hint")}</small>` : ""}</div>
      ${["daily", "weekdays"].includes(d.schedule) ? `<div class="field">${this._toggleF("streak", "🔥 " + this.t("streak_toggle"), d.streak, this.t("streak_hint"))}</div>` : ""}
      ${this._ratingFields(d)}
      <details class="adv" ${d._adv ? "open" : ""} data-adv><summary>${this.t("advanced")}</summary>
        <div class="cols2"><div class="field"><label>${this.t("due_time")}</label><input class="inp" type="time" data-f="due_time" value="${kqEsc(d.due_time || "")}"></div>
        <div class="field"><label>${this.t("penalty")}</label>${this._stepper("penalty", d.penalty)}</div>
        </div>
        ${this._toggleF("approval_on", this.t("approval_toggle"), d.approval_on, (d.rating || "none") !== "none" ? this.t("approval_rating_hint") : this.t("approval_hint"))}
        ${this._toggleF("required", this.t("required"), d.required)}${this._toggleF("active", this.t("active"), d.active)}
      </details>
      <div class="mfoot">${!isNew ? `<button class="btn danger" data-act="del-task">${this._icon("trash")}</button>` : ""}<span class="sp"></span><button class="btn" data-act="close-modal">${this.t("cancel")}</button><button class="btn primary" data-act="save-task">${this.t("save")}</button></div>`;
  }

  _mKid() {
    const d = this._modal.draft;
    const isNew = !d.child_id;
    if (!this._users) this._loadUsers();
    const users = (this._users?.users || []);
    return `${this._mhead(isNew ? "✨ " + this.t("new_kid") : "✏️ " + this.t("edit_kid"))}
      <div class="row" style="margin-bottom:14px">${this._avatar({ avatar: d.avatar, avatar_anim: d.avatar_anim }, `style="--accent:${kqEsc(d.color)};background:linear-gradient(145deg,${kqEsc(d.color)},color-mix(in srgb,${kqEsc(d.color)} 65%,#000))"`)}
      <div class="field grow" style="margin:0"><label>${this.t("name")}</label><input class="inp" data-f="name" value="${kqEsc(d.name)}" maxlength="40"></div></div>
      <div class="field"><label>${this.t("avatar")}</label>${this._emojiGrid("avatar", KQ_AVATARS, d.avatar)}<input class="inp" style="margin-top:6px;max-width:120px" data-f="avatar" value="${kqEsc(d.avatar)}"></div>
      <div class="field"><label>✨ ${this.t("avatar_anim")}</label>${this._seg("avatar_anim", this._animOptions().filter(([v]) => !["shine"].includes(v)), d.avatar_anim || "none")}</div>
      <div class="field"><label>${this.t("color")}</label><div class="colors">${KQ_COLORS.map((c) => `<button class="${d.color === c ? "on" : ""}" style="--c:${c}" data-act="set" data-f="color" data-v="${c}"></button>`).join("")}</div></div>
      <div class="field"><label>${this.t("linked_user")}</label><select class="inp" data-f="user_id"><option value="">${this.t("no_user")}</option>${users.filter((u) => !u.is_admin).map((u) => `<option value="${u.id}" ${d.user_id === u.id ? "selected" : ""}>${kqEsc(u.name)}</option>`).join("")}</select><small class="sub" style="font-weight:650;font-size:12px">${this.t("linked_hint")}</small></div>
      ${!isNew ? `<div class="field"><label>${this.t("set_points")} ${kqEsc(this._cur)}</label>${this._stepper("points", d.points)}</div>` : ""}
      <div class="mfoot">${!isNew ? `<button class="btn danger" data-act="del-kid">${this._icon("trash")}</button>` : ""}<span class="sp"></span><button class="btn" data-act="close-modal">${this.t("cancel")}</button><button class="btn primary" data-act="save-kid">${this.t("save")}</button></div>`;
  }

  _mItem() {
    const d = this._modal.draft;
    const isNew = !d.item_id;
    const preview = { ...d, id: "preview", active: true, stock: d.stock === "" ? null : Number(d.stock) };
    return `${this._mhead(isNew ? "✨ " + this.t("new_item") : "✏️ " + this.t("edit_item"))}
      <div class="upl" style="margin-bottom:14px"><div>${this._rewardCard(preview, null)}</div>
        <div><div class="field"><label>${this.t("image")}</label>
          <div class="row" style="flex-wrap:wrap"><label class="btn small primary" style="cursor:pointer">${this._icon("image")}${d.image ? this.t("replace") : this.t("upload")}<input type="file" accept="image/*" data-file hidden></label>
          ${d.image ? `<button class="btn small danger" data-act="img-remove">${this.t("remove")}</button>` : ""}${this._modal.uploading ? `<span class="sub">⏳</span>` : ""}</div></div>
          ${d.image ? `<div class="field"><label>${this.t("preview")}</label>${this._seg("image_fit", [["contain", "🖼️ " + this.t("fit_contain")], ["cover", "🔲 " + this.t("fit_cover")]], d.image_fit)}</div>` : ""}
        </div></div>
      <div class="field"><label>${this.t("name")}</label><input class="inp" data-f="name" value="${kqEsc(d.name)}" maxlength="60" data-live></div>
      <div class="field"><label>${this.t("description")}</label><input class="inp" data-f="description" value="${kqEsc(d.description || "")}" maxlength="200" data-live></div>
      <div class="cols2"><div class="field"><label>${this.t("price")} ${kqEsc(this._cur)}</label>${this._stepper("price", d.price)}</div>
      <div class="field"><label>${this.t("stock")}</label><input class="inp" type="number" min="0" data-f="stock" value="${kqEsc(d.stock)}"></div></div>
      ${!d.image ? `<div class="field"><label>${this.t("icon")}</label>${this._emojiGrid("icon", KQ_REWARD_EMOJI, d.icon)}<input class="inp" style="margin-top:6px;max-width:160px" data-f="icon" value="${kqEsc(d.icon)}" data-live placeholder="${this.t("own_icon")}"></div>` : ""}
      <div class="field"><label>✨ ${this.t("animation")}</label>${this._seg("animation", this._animOptions(), d.animation || "none")}<small class="sub hint">${this.t("anim_hint")}</small></div>
      <div class="field"><label>${this.t("color")}</label><div class="colors"><button class="${!d.color ? "on" : ""}" style="--c:conic-gradient(#7c5cff,#ec4899,#22c3a6,#7c5cff)" data-act="set" data-f="color" data-v=""></button>${KQ_COLORS.map((c) => `<button class="${d.color === c ? "on" : ""}" style="--c:${c}" data-act="set" data-f="color" data-v="${c}"></button>`).join("")}</div></div>
      <div class="field"><label>${this.t("for_whom")}</label>${this._kidChips("child_ids", d.child_ids)}</div>
      ${this._deliveryFields(d)}
      ${this._toggleF("active", this.t("active"), d.active)}
      <div class="mfoot">${!isNew ? `<button class="btn danger" data-act="del-item">${this._icon("trash")}</button>` : ""}<span class="sp"></span><button class="btn" data-act="close-modal">${this.t("cancel")}</button><button class="btn primary" data-act="save-item" ${this._modal.uploading ? "disabled" : ""}>${this.t("save")}</button></div>`;
  }

  /* ------------------------------------------------------------ events */
  _onDown(e) {
    const el = e.composedPath().find((n) => n.dataset && n.dataset.hold);
    if (!el) return;
    el.classList.add("holding");
    this._holdEl = el;
    this._holdTimer = setTimeout(() => {
      el.classList.remove("holding");
      this._holdFired = true;
      setTimeout(() => { this._holdFired = false; }, 700);
      if (navigator.vibrate) navigator.vibrate(30);
      this._openParent();
    }, 900);
  }
  _cancelHold() {
    clearTimeout(this._holdTimer);
    if (this._holdEl) this._holdEl.classList.remove("holding");
    this._holdEl = null;
  }

  _touchIdle() {
    clearTimeout(this._idleTimer);
    if (!this._admin) return;
    this._idleTimer = setTimeout(() => this._closeAdmin(), 5 * 60 * 1000);
  }

  _deliveryFields(d) {
    const mode = d.delivery_mode || "pickup";
    const names = this._parentNames();
    const opts = [["pickup", "🤝 " + this.t("dm_pickup")], ["bring", "🚚 " + this.t("dm_bring")], ["appointment", "📅 " + this.t("dm_appointment")], ["instant", "⚡ " + this.t("dm_instant")], ["auto", "🏠 " + this.t("dm_auto")]];
    let extra = "";
    if (["pickup", "bring", "appointment"].includes(mode) && names.length > 1) {
      extra += `<div class="field" style="margin-top:10px"><label>${this.t("dm_giver")}</label><div class="seg"><button class="${!d.giver ? "on" : ""}" data-act="set" data-f="giver" data-v="">👨‍👩‍👧 ${kqEsc(this._parents())}</button>${names.map((n) => `<button class="${d.giver === n ? "on" : ""}" data-act="set" data-f="giver" data-v="${kqEsc(n)}">${kqEsc(n)}</button>`).join("")}</div></div>`;
    }
    if (mode === "auto") extra += `<div style="margin-top:10px">${this._actionFields(d, true)}</div>`;
    extra += `<div class="field" style="margin-top:10px"><label>${this.t("dm_note")}</label><input class="inp" maxlength="120" data-f="delivery_note" value="${kqEsc(d.delivery_note || "")}" placeholder="${this.t("dm_note_ph_" + mode)}"></div>`;
    const preview = this._howText({ ...d, delivery_mode: mode, action: mode === "auto" ? d.action : { type: "none" } });
    return `<div class="field actbox"><label>🎁 ${this.t("dm_title")}</label>${this._seg("delivery_mode", opts, mode)}${extra}
      <div class="howprev"><span>💬</span><div><small>${this.t("dm_preview")}</small>${preview}</div></div></div>`;
  }

  _actionFields(d, inAuto = false) {
    const a = { type: "none", entity_id: "", minutes: 30, value: 30, ...(d.action || {}) };
    if (inAuto && a.type === "none") a.type = "timer";
    const domains = { timer: ["switch", "input_boolean", "light", "fan", "media_player", "remote", "siren"], number: ["number", "input_number"], script: ["script", "automation", "scene"] }[a.type] || [];
    const states = Object.values((this._hass && this._hass.states) || {})
      .filter((st) => domains.includes(st.entity_id.split(".")[0]))
      .map((st) => ({ id: st.entity_id, name: st.attributes.friendly_name || st.entity_id }))
      .sort((x, y) => x.name.localeCompare(y.name));
    if (a.entity_id && !states.some((x) => x.id === a.entity_id)) states.unshift({ id: a.entity_id, name: a.entity_id });
    let extra = "";
    if (a.type !== "none") {
      extra = `<div class="field" style="margin-top:10px"><label>${this.t("act_entity_" + a.type)}</label><select class="inp" data-af="entity_id"><option value="">${this.t("act_choose")}</option>${states.map((x) => `<option value="${kqEsc(x.id)}" ${x.id === a.entity_id ? "selected" : ""}>${kqEsc(x.name)} · ${kqEsc(x.id)}</option>`).join("")}</select></div>`;
      if (a.type === "timer") extra += `<div class="field"><label>${this.t("act_minutes")}</label><div class="stepper"><button class="sq" data-act="astep" data-k="minutes" data-v="-5">−</button><input class="inp" type="number" min="1" inputmode="numeric" data-af="minutes" value="${a.minutes}"><button class="sq" data-act="astep" data-k="minutes" data-v="5">+</button></div></div>`;
      if (a.type === "number") extra += `<div class="field"><label>${this.t("act_value")}</label><div class="stepper"><button class="sq" data-act="astep" data-k="value" data-v="-5">−</button><input class="inp" type="number" inputmode="numeric" data-af="value" value="${a.value}"><button class="sq" data-act="astep" data-k="value" data-v="5">+</button></div></div>`;
      extra += `<small class="sub hint">${this.t("act_hint_" + a.type)}</small>`;
    }
    return `<div><label class="lbl">🔗 ${this.t("act_title")}</label><div class="seg" style="margin-top:6px">${[["timer", "⏱️ " + this.t("act_timer")], ["number", "➕ " + this.t("act_number")], ["script", "⚡ " + this.t("act_script")]].map(([v, l]) => `<button class="${a.type === v ? "on" : ""}" data-act="set-action" data-v="${v}">${l}</button>`).join("")}</div>${extra}</div>`;
  }

  _onInput(e) {
    const el = e.composedPath()[0];
    if (!el.dataset) return;
    if (el.dataset.esearch && this._modal) {
      const field = el.dataset.esearch;
      this._modal.esearch = { ...(this._modal.esearch || {}), [field]: el.value };
      const grid = this._mw.querySelector(`[data-egrid="${field}"]`);
      if (grid) grid.innerHTML = this._emojiItems(field, el.value, this._modal.draft && this._modal.draft[field]);
      return;
    }
    if (el.dataset.gb && this._modal?.draft) {
      const [field, key] = el.dataset.gb.split(":");
      this._modal.draft[field] = { ...(this._modal.draft[field] || {}), [key]: Number(el.value) || 0 };
      return;
    }
    if (el.dataset.lv && this._modal?.draft) {
      const [idx, key] = el.dataset.lv.split(":");
      const lv = (this._modal.draft.custom_levels || []).map((l) => ({ ...l }));
      if (lv[Number(idx)]) lv[Number(idx)][key] = key === "bonus" ? Number(el.value) || 0 : el.value;
      this._modal.draft.custom_levels = lv;
      return;
    }
    if (el.dataset.af && this._modal?.draft) {
      this._modal.draft.action = { ...(this._modal.draft.action || {}), [el.dataset.af]: el.type === "number" ? Number(el.value) : el.value };
      return;
    }
    if (el.dataset.f && this._modal && this._modal.draft) {
      const f = el.dataset.f;
      let v = el.type === "checkbox" ? el.checked : el.value;
      this._modal.draft[f] = v;
      if (el.hasAttribute("data-live") && this._modal.kind === "item") {
        const card = this._mw.querySelector(".upl .reward");
        if (card) {
          const tmp = document.createElement("div");
          const d = this._modal.draft;
          tmp.innerHTML = this._rewardCard({ ...d, id: "preview", active: true, stock: d.stock === "" ? null : Number(d.stock) }, null);
          card.replaceWith(tmp.firstElementChild);
        }
      }
    }
  }

  async _onChange(e) {
    const el = e.composedPath()[0];
    if (!el.dataset) return;
    if (el.hasAttribute("data-file")) return this._onFile(el);
    if (el.dataset.af && this._modal?.draft) {
      this._modal.draft.action = { ...(this._modal.draft.action || {}), [el.dataset.af]: el.type === "number" ? Number(el.value) : el.value };
      return;
    }
    if (el.dataset.f && this._modal?.draft) {
      this._modal.draft[el.dataset.f] = el.type === "checkbox" ? el.checked : el.value;
      if ((this._modal.kind === "item" && ["stock", "icon"].includes(el.dataset.f)) || this._modal.kind === "currency") { this._syncDetails(); this._renderModal(); }
      return;
    }
    if (el.dataset.pn !== undefined) {
      const vals = [...this._root.querySelectorAll("[data-pn]")].map((x) => x.value.trim()).filter(Boolean);
      try { await this._act("settings", { parent_names: vals, parent_title: "" }); this._toast(this.t("saved")); } catch (_) { /* toast */ }
      return;
    }
    if (el.dataset.s) {
      const key = el.dataset.s;
      let v = el.type === "checkbox" ? el.checked : el.value;
      if (el.type === "number") v = Number(v);
      try { await this._act("settings", { [key]: v }); this._toast(this.t("saved")); } catch (_) { /* toast shown */ }
    }
  }

  async _onFile(input) {
    const file = input.files && input.files[0];
    if (!file) return;
    this._modal.uploading = true;
    this._renderModal();
    try {
      const dataUrl = await this._prepareImage(file);
      if (!dataUrl) return;
      const res = await this._hass.connection.sendMessagePromise({ type: "kidquest/upload", content: dataUrl, token: this._token || undefined });
      if (this._modal?.draft) {
        this._modal.draft.image = res.url;
        this._modal.draft.image_fit = this._modal.draft.image_fit || "contain";
      }
    } catch (err) {
      this._toast(this._errText(err), true);
    }
    if (this._modal) { this._modal.uploading = false; this._renderModal(); }
  }

  async _isAnimated(file) {
    if (!/image\/(gif|webp|png|apng)/.test(file.type)) return false;
    const buf = new Uint8Array(await file.slice(0, Math.min(file.size, 4 * 1024 * 1024)).arrayBuffer());
    const has = (txt) => { const c = [...txt].map((ch) => ch.charCodeAt(0)); outer: for (let n = 0; n < buf.length - c.length; n++) { for (let k = 0; k < c.length; k++) if (buf[n + k] !== c[k]) continue outer; return true; } return false; };
    if (file.type === "image/gif") {
      let frames = 0;
      for (let n = 0; n < buf.length - 3; n++) if (buf[n] === 0x21 && buf[n + 1] === 0xf9 && buf[n + 2] === 0x04) { if (++frames > 1) return true; }
      return false;
    }
    if (file.type === "image/webp") return has("ANIM");
    return has("acTL");
  }

  _readDataUrl(file) {
    return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
  }

  async _prepareImage(file) {
    if (await this._isAnimated(file)) {
      // Keep animations intact: upload the original file instead of re-encoding it.
      if (file.size > 2.8 * 1024 * 1024) { this._toast(this.t("e_anim_too_large"), true); return null; }
      return this._readDataUrl(file);
    }
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
      const max = 1200;
      let w = img.naturalWidth, h = img.naturalHeight;
      const sc = Math.min(1, max / Math.max(w, h));
      w = Math.max(1, Math.round(w * sc)); h = Math.max(1, Math.round(h * sc));
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      const ctx = c.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, w, h);
      let out = c.toDataURL("image/webp", 0.86);
      if (!out.startsWith("data:image/webp")) {
        let alpha = false;
        try {
          const px = ctx.getImageData(0, 0, w, h).data;
          for (let n = 3; n < px.length; n += 4 * 7) if (px[n] < 250) { alpha = true; break; }
        } catch (_) { /* ignore */ }
        out = alpha ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", 0.86);
      }
      return out;
    } finally { URL.revokeObjectURL(url); }
  }

  _onClick(e) {
    if (this._holdFired) { this._holdFired = false; e.preventDefault(); return; }
    const path = e.composedPath();
    const el = path.find((n) => n.dataset && n.dataset.act);
    if (!el) return;
    const act = el.dataset.act;
    const id = el.dataset.id;
    const v = el.dataset.v;
    if (act === "layer") { if (path[0] === el && !["pin"].includes(this._modal?.kind)) this._closeModal(); return; }
    const m = this._modal;
    const H = {
      tab: () => { this._tab = v; this._render(); },
      ptab: () => { this._ptab = v; this._render(); },
      family: () => { this._kidId = null; this._tab = "tasks"; this._render(); },
      pick: () => { this._kidId = id; this._tab = "tasks"; this._render(); },
      parent: () => this._openParent(),
      "close-admin": () => this._closeAdmin(),
      "close-modal": () => this._closeModal(),
      complete: () => this._complete(id, el),
      "undo-ask": () => {
        const inst = this._data.instances.find((i) => i.id === id);
        if (!inst) return;
        const canUndo = inst.status === "pending" ? (this._s.kid_undo || this._isParent()) : this._isParent();
        if (!canUndo) { el.closest(".task")?.classList.add("pop"); return; }
        const t = this._task(inst.task_id) || {};
        this._openModal({ kind: "confirm", emoji: "↩️", text: this.t("undo_q", { t: t.title }), yes: this.t("undo"), run: () => this._act("undo", { instance_id: id }) });
      },
      "confirm-yes": async () => { const run = m && m.run; this._closeModal(); if (run) { try { await run(); } catch (_) { /* toast */ } } },
      "buy-ask": () => this._openModal({ kind: "buy", id, kid: this._route?.kid?.id }),
      buy: () => this._buy(id),
      approve: () => {
        const inst = this._data.instances.find((i) => i.id === id);
        const task = inst && this._task(inst.task_id);
        if (task && this._rating(task) !== "none" && this._ratingLevels(task).length) { this._openModal({ kind: "grade", id }); return; }
        this._act("approve", { instance_id: id }).catch(() => {});
      },
      reject: () => this._act("reject", { instance_id: id }).catch(() => {}),
      "approve-all": () => this._act("approve_all", {}).catch(() => {}),
      deliver: () => this._act("deliver", { purchase_id: id }).catch(() => {}),
      refund: () => this._openModal({ kind: "confirm", emoji: "💸", text: this.t("refund") + "?", yes: this.t("refund"), run: () => this._act("refund", { purchase_id: id }) }),
      pts: () => this._act("adjust_points", { child_id: id, delta: Number(v) }).then(() => this._toast(`${Number(v) > 0 ? "+" : ""}${v} ${this._cur}`)).catch(() => {}),
      "pts-ask": () => this._openModal({ kind: "points", id, draft: { delta: 5, reason: "" } }),
      "save-points": async () => {
        const dd = m.draft;
        try { await this._act("adjust_points", { child_id: m.id, delta: Number(dd.delta), reason: dd.reason }); this._closeModal(); } catch (_) { /* */ }
      },
      hfilter: () => { this._hfilter = v; this._render(); },
      "clear-ask": () => this._openModal({ kind: "confirm", emoji: "🧹", danger: true, text: this.t("clear_q"), yes: this.t("delete"), run: () => this._act("clear_history", {}) }),
      "new-task": () => this._openModal({ kind: "task", focus: "[data-autofocus]", draft: { icon: "✅", title: "", description: "", points: 2, child_ids: [], schedule: "daily", days: [0, 1, 2, 3, 4], day_of_month: 1, slots: ["any"], due_time: "", per_day: 1, penalty: 0, approval: "inherit", approval_on: !!this._s.approval_required, streak: true, required: true, active: true, rating: "none", grade_bonus: { 1: 5, 2: 3, 3: 1, 4: 0, 5: 0, 6: 0 }, stars_bonus: { 5: 5, 4: 3, 3: 1, 2: 0, 1: 0 }, custom_levels: this._defaultLevels() } }),
      "edit-task": () => { const t = this._task(id); if (t) this._openModal({ kind: "task", draft: { ...t, task_id: t.id, days: [...(t.days || [])], child_ids: [...(t.child_ids || [])], slots: [...(t.slots || [t.slot || "any"])], grade_bonus: { ...(t.grade_bonus || { 1: 5, 2: 3, 3: 1 }) }, stars_bonus: { ...(t.stars_bonus || { 5: 5, 4: 3, 3: 1 }) }, custom_levels: (t.custom_levels && t.custom_levels.length ? t.custom_levels : this._defaultLevels()).map((l) => ({ ...l })), rating: this._rating(t), approval_on: t.approval === "yes" || (t.approval !== "no" && !!this._s.approval_required), streak: t.streak !== false, due_time: t.due_time || "" } }); },
      "lv-add": () => { this._syncDetails(); m.draft.custom_levels = [...(m.draft.custom_levels || []), { label: "", bonus: 1 }]; this._renderModal(); },
      "lv-del": () => { this._syncDetails(); m.draft.custom_levels = (m.draft.custom_levels || []).filter((_, i) => i !== Number(v)); this._renderModal(); },
      "pn-add": () => { this._pnExtra = Math.min(4, Math.max(this._parentNames().length, 2) + 1); this._render(); },
      "cur-open": () => this._openModal({ kind: "currency", draft: { icon: this._s.currency_icon || "⭐", name: this._s.currency_name || "" } }),
      "cur-preset": () => { const [ic, nm] = v.split("|"); m.draft.icon = ic; m.draft.name = nm; this._renderModal(); },
      "cur-save": () => { const dd = m.draft; if (!String(dd.icon || "").trim() || !String(dd.name || "").trim()) { this._toast(this.t("e_name_required"), true); return; } this._act("settings", { currency_icon: dd.icon.trim(), currency_name: dd.name.trim() }).then(() => { this._closeModal(); this._toast(this.t("saved")); }).catch(() => {}); },
      "toggle-slot": () => { this._syncDetails(); let sl = m.draft.slots.filter((x) => x !== "any"); if (v === "any") sl = []; else if (sl.includes(v)) sl = sl.filter((x) => x !== v); else sl.push(v); m.draft.slots = sl.length ? sl : ["any"]; this._renderModal(); },
      "grade-pick": () => { const inst = m.id; const ins = this._data.instances.find((x) => x.id === inst); const tk = ins && this._task(ins.task_id); const lv = this._ratingLevels(tk).find((l) => l.key === v); this._closeModal(); this._act("approve", { instance_id: inst, grade: v || null }).then(() => this._toast(lv ? `🏅 ${this._levelText(tk, v, lv.big)}${lv.bonus ? ` +${lv.bonus} ${this._cur}` : ""}` : this.t("approved"))).catch(() => {}); },
      "end-timer": () => this._openModal({ kind: "confirm", emoji: "⏱️", text: this.t("end_timer_q"), yes: this.t("end_timer"), run: () => this._act("end_timer", { timer_id: id }) }),
      "set-action": () => { this._syncDetails(); m.draft.action = { ...(m.draft.action || {}), type: v }; if (v !== "none" && !m.draft.action.entity_id) m.draft.action.entity_id = ""; this._renderModal(); },
      "save-task": () => this._saveTask(),
      "del-task": () => { const tid = m.draft.task_id; this._openModal({ kind: "confirm", emoji: "🗑️", danger: true, text: this.t("delete_q"), yes: this.t("delete"), run: () => this._act("delete_task", { task_id: tid }) }); },
      "new-kid": () => { const n = this._data.children.length; this._openModal({ kind: "kid", draft: { name: "", avatar: KQ_AVATARS[n % KQ_AVATARS.length], avatar_anim: "none", color: KQ_COLORS[n % KQ_COLORS.length], user_id: "" } }); },
      "edit-kid": () => { const k = this._kid(id); if (k) this._openModal({ kind: "kid", draft: { child_id: k.id, name: k.name, avatar: k.avatar, avatar_anim: k.avatar_anim || "none", color: k.color, user_id: k.user_id || "", points: k.points, _points0: k.points } }); },
      "save-kid": () => this._saveKid(),
      "del-kid": () => { const cid = m.draft.child_id; this._openModal({ kind: "confirm", emoji: "⚠️", danger: true, text: `${m.draft.name}: ${this.t("delete_q")}`, yes: this.t("delete"), run: () => this._act("remove_child", { child_id: cid }) }); },
      "new-item": () => this._openModal({ kind: "item", draft: { name: "", description: "", price: 10, icon: "🎁", image: null, image_fit: "contain", stock: "", child_ids: [], delivery: true, delivery_mode: "pickup", delivery_note: "", giver: "", active: true, color: "", animation: "none", action: { type: "none", entity_id: "", minutes: 30, value: 30 } } }),
      "edit-item": () => { const it = (this._data.shop || []).find((x) => x.id === id); if (it) this._openModal({ kind: "item", draft: { ...it, item_id: it.id, stock: it.stock === null || it.stock === undefined ? "" : it.stock, child_ids: [...(it.child_ids || [])], color: it.color || "", animation: it.animation || "none", delivery_mode: this._mode(it), delivery_note: it.delivery_note || "", giver: it.giver || "", action: { type: "none", entity_id: "", minutes: 30, value: 30, ...(it.action || {}) } } }); },
      astep: () => { this._syncDetails(); const k = el.dataset.k; const a = { minutes: 30, value: 30, ...(m.draft.action || {}) }; a[k] = Math.max(k === "minutes" ? 1 : -100000, (Number(a[k]) || 0) + Number(v)); m.draft.action = a; this._renderModal(); },
      "save-item": () => this._saveItem(),
      "del-item": () => { const iid = m.draft.item_id; this._openModal({ kind: "confirm", emoji: "🗑️", danger: true, text: this.t("delete_q"), yes: this.t("delete"), run: () => this._act("delete_item", { item_id: iid }) }); },
      "img-remove": () => { m.draft.image = null; this._renderModal(); },
      set: () => { this._syncDetails(); m.draft[el.dataset.f] = v; this._renderModal(); },
      "set-all": () => { this._syncDetails(); m.draft[el.dataset.f] = []; this._renderModal(); },
      toggle: () => { this._syncDetails(); const arr = m.draft[el.dataset.f]; const n = arr.indexOf(v); n >= 0 ? arr.splice(n, 1) : arr.push(v); this._renderModal(); },
      "toggle-day": () => { this._syncDetails(); const dd = m.draft.days; const x = Number(v); const n = dd.indexOf(x); n >= 0 ? dd.splice(n, 1) : dd.push(x); dd.sort(); this._renderModal(); },
      step: () => { this._syncDetails(); const f = el.dataset.f; const min = el.dataset.min !== undefined ? Number(el.dataset.min) : -Infinity; m.draft[f] = Math.max(min, (Number(m.draft[f]) || 0) + Number(v)); this._renderModal(); },
      pin: () => this._pinKey(v),
      "parent-toggle": () => { const list = [...(this._s.parents || [])]; const n = list.indexOf(id); n >= 0 ? list.splice(n, 1) : list.push(id); this._act("settings", { parents: list }).then(() => this._toast(this.t("saved"))).catch(() => {}); },
      "notify-toggle": () => { const list = [...(this._s.notify_services || [])]; const n = list.indexOf(id); n >= 0 ? list.splice(n, 1) : list.push(id); this._act("settings", { notify_services: list }).then(() => this._toast(this.t("saved"))).catch(() => {}); },
      "pin-save": () => { const inp = this._root.querySelector("[data-pin-new]"); const val = (inp?.value || "").trim(); if (!/^\d{4,8}$/.test(val)) { this._toast(this.t("e_pin_format"), true); return; } this._act("set_pin", { pin: val }).then(() => { inp.value = ""; this._toast(this.t("saved")); }).catch(() => {}); },
      "pin-remove": () => this._act("set_pin", { pin: "" }).then(() => this._toast(this.t("saved"))).catch(() => {}),
      copy: () => this._copy(id),
    };
    if (H[act]) { e.stopPropagation(); H[act](); }
  }

  _syncDetails() {
    const det = this._mw.querySelector("[data-adv]");
    if (det && this._modal?.draft) this._modal.draft._adv = det.open;
  }

  /* ------------------------------------------------------------ actions */
  _errText(err) {
    const code = err && (err.code || err.message);
    const txt = code && (KQ_I18N[this._lang] || KQ_I18N.en)["e_" + code];
    return txt || this.t("e_generic");
  }

  async _act(action, data) {
    try {
      const r = await this._hass.connection.sendMessagePromise({ type: "kidquest/action", action, data, token: this._token || undefined });
      return r && r.result;
    } catch (err) {
      if (err && err.code === "parent_required" && this._token) { this._token = null; }
      this._toast(this._errText(err), true);
      throw err;
    }
  }

  async _complete(id, el) {
    const inst = this._data.instances.find((i) => i.id === id);
    if (!inst || inst.status !== "open") return;
    const task = this._task(inst.task_id);
    const needs = task && (task.approval === "yes" || (task.approval !== "no" && this._s.approval_required));
    inst.status = needs ? "pending" : "done";
    const rect = el.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    this._render();
    const tile = [...this._main.querySelectorAll("[data-g]")].find((x) => x.dataset.g === this._gkey(inst));
    if (tile) tile.classList.add("pop");
    this._celebrate(x, y, needs ? 40 : 90);
    if (!needs && inst.points) this._fly(x, y, `+${inst.points} ${this._cur}`);
    try { await this._act("complete", { instance_id: id }); } catch (_) { inst.status = "open"; this._render(); }
  }

  async _buy(id) {
    const kid = this._route?.kid;
    const it = (this._data.shop || []).find((x) => x.id === id);
    if (!kid || !it) return;
    try {
      await this._act("buy", { item_id: id, child_id: kid.id });
      const act = it.action || {};
      const st = act.entity_id && this._hass.states[act.entity_id];
      this._openModal({ kind: "cele", item: it, name: it.name, icon: it.icon, image: it.image, delivery: it.delivery, anim: it.animation && it.animation !== "none" ? it.animation : "", action: act.type || "none", minutes: act.minutes, entity: (st && st.attributes.friendly_name) || act.entity_id });
      this._celebrate(window.innerWidth / 2, window.innerHeight / 3, 160);
    } catch (_) { this._closeModal(); }
  }

  async _saveTask() {
    const d = { ...this._modal.draft };
    const payload = {
      title: d.title, description: d.description, icon: d.icon, points: Number(d.points) || 0, child_ids: d.child_ids,
      schedule: d.schedule, days: d.days, day_of_month: Number(d.day_of_month) || 1, slots: ["daily", "weekdays"].includes(d.schedule) ? d.slots : ["any"],
      rating: d.rating || "none", grade_bonus: d.grade_bonus || {}, stars_bonus: d.stars_bonus || {},
      custom_levels: (d.custom_levels || []).filter((l) => String(l.label || "").trim()),
      due_time: d.due_time || null, per_day: Number(d.per_day) || 1, cooldown: Number(d.per_day) > 1 ? Number(d.cooldown) || 0 : 0, penalty: Number(d.penalty) || 0, approval: d.approval_on ? "yes" : "no", streak: d.streak !== false,
      required: !!d.required, active: !!d.active,
    };
    if (!String(payload.title || "").trim()) { this._toast(this.t("e_title_required"), true); return; }
    if (payload.rating === "custom" && !payload.custom_levels.length) { this._toast(this.t("e_levels_required"), true); return; }
    try {
      if (d.task_id) await this._act("update_task", { task_id: d.task_id, ...payload });
      else await this._act("add_task", payload);
      this._closeModal();
      this._toast(this.t("saved"));
    } catch (_) { /* toast */ }
  }

  async _saveKid() {
    const d = this._modal.draft;
    if (!String(d.name || "").trim()) { this._toast(this.t("e_name_required"), true); return; }
    try {
      if (d.child_id) {
        await this._act("update_child", { child_id: d.child_id, name: d.name, avatar: d.avatar, avatar_anim: d.avatar_anim || "none", color: d.color, user_id: d.user_id || null });
        if (Number(d.points) !== Number(d._points0)) await this._act("set_points", { child_id: d.child_id, points: Number(d.points) });
      } else {
        const res = await this._act("add_child", { name: d.name, avatar: d.avatar, color: d.color, user_id: d.user_id || null });
        if (res && res.id && d.avatar_anim && d.avatar_anim !== "none") await this._act("update_child", { child_id: res.id, avatar_anim: d.avatar_anim });
      }
      this._closeModal();
      this._toast(this.t("saved"));
    } catch (_) { /* toast */ }
  }

  async _saveItem() {
    const d = this._modal.draft;
    if (!String(d.name || "").trim()) { this._toast(this.t("e_name_required"), true); return; }
    const payload = {
      name: d.name, description: d.description, price: Number(d.price) || 0, icon: d.icon, image: d.image || "",
      image_fit: d.image_fit, stock: d.stock === "" || d.stock === null ? null : Number(d.stock), child_ids: d.child_ids,
      delivery_mode: d.delivery_mode || "pickup", delivery_note: d.delivery_note || "", giver: d.giver || "",
      active: !!d.active, color: d.color || "", animation: d.animation || "none",
      action: { type: "none", minutes: 30, value: 30, ...(d.action || {}) },
    };
    if (payload.delivery_mode === "auto") { if (!payload.action.type || payload.action.type === "none") payload.action.type = "timer"; }
    else payload.action = { ...payload.action, type: "none" };
    const a = payload.action;
    if (a.type !== "none" && !a.entity_id) { this._toast(this.t("e_entity_required"), true); return; }
    try {
      if (d.item_id) await this._act("update_item", { item_id: d.item_id, ...payload });
      else await this._act("add_item", payload);
      this._closeModal();
      this._toast(this.t("saved"));
    } catch (_) { /* toast */ }
  }

  _openParent() {
    if (this._data?.me?.is_parent || this._token) { this._admin = true; this._ptab = this._ptab || "overview"; this._render(); this._touchIdle(); return; }
    if (!this._s.has_pin) { this._openModal({ kind: "info", text: this.t("no_pin") }); return; }
    this._openModal({ kind: "pin", value: "", err: "" });
  }

  _closeAdmin() {
    if (this._token) {
      this._hass.connection.sendMessagePromise({ type: "kidquest/lock", token: this._token }).catch(() => {});
      this._token = null;
      this._users = null;
    }
    this._admin = false;
    clearTimeout(this._idleTimer);
    this._closeModal();
    this._render();
  }

  async _pinKey(k) {
    const m = this._modal;
    if (!m || m.kind !== "pin" || m.busy) return;
    m.shake = false;
    if (k === "back") m.value = m.value.slice(0, -1);
    else if (k === "ok") {
      if (m.value.length < 4) { m.shake = true; this._renderModal(); return; }
      m.busy = true;
      try {
        const res = await this._hass.connection.sendMessagePromise({ type: "kidquest/unlock", pin: m.value });
        this._token = res.token || null;
        this._closeModal();
        this._admin = true;
        this._ptab = "overview";
        this._render();
        this._touchIdle();
        return;
      } catch (err) {
        m.busy = false;
        m.value = "";
        m.shake = true;
        m.err = err && err.code === "locked_out" ? this.t("pin_locked") : err && err.code === "no_pin" ? this.t("no_pin") : this.t("pin_wrong");
      }
    } else if (m.value.length < 8) { m.value += k; m.err = ""; }
    this._renderModal();
  }

  async _copy(id) {
    const pre = this._root.querySelector(`[data-code="${id}"]`);
    const text = pre ? pre.textContent : "";
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (_) {
      const ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand("copy"); } catch (__) { ok = false; }
      ta.remove();
    }
    if (ok) this._toast(this.t("copied"));
    else if (pre) { const r = document.createRange(); r.selectNodeContents(pre); const sel = this._root.getSelection ? this._root.getSelection() : window.getSelection(); sel.removeAllRanges(); sel.addRange(r); }
  }

  /* ------------------------------------------------------------ effects */
  _toast(text, err = false) {
    const old = this._pkq.querySelector(".toast");
    if (old) old.remove();
    const el = document.createElement("div");
    el.className = `toast${err ? " err" : ""}`;
    el.textContent = text;
    this._pkq.appendChild(el);
    setTimeout(() => el.remove(), 3100);
  }

  _fly(x, y, text) {
    const el = document.createElement("div");
    el.className = "fly";
    el.textContent = text;
    el.style.left = `${x - 30}px`;
    el.style.top = `${y - 30}px`;
    this._pkq.appendChild(el);
    setTimeout(() => el.remove(), 1200);
  }

  _chime(big) {
    if (this._s.sounds === false) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this._ac = this._ac || new Ctx();
      const ac = this._ac;
      const notes = big ? [523.25, 659.25, 783.99, 1046.5] : [659.25, 987.77];
      notes.forEach((f, n) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = "triangle";
        o.frequency.value = f;
        const t0 = ac.currentTime + n * 0.09;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.18, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.45);
        o.connect(g).connect(ac.destination);
        o.start(t0);
        o.stop(t0 + 0.5);
      });
    } catch (_) { /* audio not available */ }
  }

  _celebrate(x, y, count) {
    this._chime(count > 100);
    if (this._s.confetti === false || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = document.createElement("canvas");
    canvas.className = "confetti";
    this._pkq.appendChild(canvas);
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    const colors = ["#fde68a", "#fb7185", "#a78bfa", "#34d399", "#60a5fa", "#f472b6", getComputedStyle(this._kq).getPropertyValue("--accent").trim() || "#7c5cff"];
    const parts = Array.from({ length: count }, () => {
      const a = Math.random() * Math.PI * 2;
      const sp = 4 + Math.random() * 7;
      return { x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 5, r: 3 + Math.random() * 4, c: colors[(Math.random() * colors.length) | 0], rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, shape: Math.random() < 0.3 ? 1 : 0, life: 0 };
    });
    const t0 = performance.now();
    const step = (now) => {
      const el = now - t0;
      ctx.clearRect(0, 0, rect.width, rect.height);
      for (const p of parts) {
        p.vy += 0.28; p.vx *= 0.985; p.vy *= 0.985;
        p.x += p.vx; p.y += p.vy; p.rot += p.vr;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - el / 1800);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.c;
        if (p.shape) { ctx.beginPath(); ctx.arc(0, 0, p.r * 0.8, 0, Math.PI * 2); ctx.fill(); }
        else ctx.fillRect(-p.r, -p.r / 2.4, p.r * 2, p.r / 1.2);
        ctx.restore();
      }
      if (el < 1800) requestAnimationFrame(step); else canvas.remove();
    };
    requestAnimationFrame(step);
  }
}
