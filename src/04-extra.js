class KidQuestCardEditor extends HTMLElement {
  setConfig(config) { this._config = { ...config }; this._render(); }
  set hass(hass) { this._hass = hass; this._render(); }
  _t(k) {
    const lang = String(this._hass?.language || "en").startsWith("de") ? "de" : "en";
    return KQ_I18N[lang][k] || KQ_I18N.en[k] || k;
  }
  _children() {
    if (!this._hass) return [];
    return Object.values(this._hass.states)
      .filter((s) => s.entity_id.startsWith("sensor.") && s.attributes && s.attributes.child_id && s.attributes.child)
      .map((s) => s.attributes.child);
  }
  _render() {
    if (!this._hass || !this._config) return;
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.addEventListener("value-changed", (ev) => {
        const cfg = { ...this._config, ...ev.detail.value };
        if (cfg.mode !== "kid") delete cfg.child;
        Object.keys(cfg).forEach((k) => (cfg[k] === undefined || cfg[k] === "") && delete cfg[k]);
        this._config = cfg;
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: cfg }, bubbles: true, composed: true }));
      });
      this.appendChild(this._form);
    }
    const opt = (v, l) => ({ value: v, label: l });
    const schema = [
      { name: "mode", selector: { select: { mode: "list", options: [opt("auto", this._t("ed_auto")), opt("kid", this._t("ed_kid")), opt("parent", this._t("ed_parent")), opt("family", this._t("ed_family"))] } } },
    ];
    if (this._config.mode === "kid") {
      const kids = this._children();
      schema.push({ name: "child", selector: kids.length ? { select: { mode: "dropdown", options: kids.map((k) => opt(k, k)) } } : { text: {} } });
    }
    schema.push(
      { type: "grid", name: "", schema: [
        { name: "theme", selector: { select: { mode: "dropdown", options: [opt("dark", this._t("ed_theme_dark")), opt("light", this._t("ed_theme_light")), opt("auto", this._t("ed_theme_auto"))] } } },
        { name: "language", selector: { select: { mode: "dropdown", options: [opt("auto", this._t("ed_lang_auto")), opt("de", "Deutsch"), opt("en", "English")] } } },
      ] },
      { name: "parent_button", selector: { boolean: {} } },
    );
    const labels = { mode: this._t("ed_mode"), child: this._t("ed_child"), theme: this._t("ed_theme"), language: this._t("ed_language"), parent_button: this._t("ed_parent_button") };
    this._form.hass = this._hass;
    this._form.data = { mode: "auto", theme: "dark", language: "auto", parent_button: true, ...this._config };
    this._form.schema = schema;
    this._form.computeLabel = (s) => labels[s.name] || s.name;
  }
}

class KidQuestPanel extends HTMLElement {
  constructor() {
    super();
    this._root = this.attachShadow({ mode: "open" });
    this._root.innerHTML = `<style>
      :host{display:block;height:100%;background:#0d0b26;overflow:auto;-webkit-overflow-scrolling:touch}
      .menu{position:fixed;top:max(10px,env(safe-area-inset-top));left:10px;z-index:30;width:42px;height:42px;border-radius:14px;border:1px solid rgba(255,255,255,.15);
        background:rgba(20,16,50,.65);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);color:#fff;display:none;place-items:center;cursor:pointer}
      .menu svg{width:22px;height:22px;fill:currentColor}
      :host([narrow]) .menu{display:grid}
      :host([narrow]) kidquest-card{--kq-top-pad:58px}
            .wrap{min-height:100%;display:flex;flex-direction:column}
      kidquest-card{flex:1;display:block}
    </style><button class="menu" aria-label="Menu">${KQ_ICON.menu}</button><div class="wrap"></div>`;
    this._root.querySelector(".menu").addEventListener("click", () => {
      this.dispatchEvent(new CustomEvent("hass-toggle-menu", { bubbles: true, composed: true }));
    });
    this._card = document.createElement("kidquest-card");
    this._card.setConfig({ mode: "auto", fullpage: true, theme: "dark" });
    this._card.style.minHeight = "100%";
    this._root.querySelector(".wrap").appendChild(this._card);
  }
  set hass(h) { this._card.hass = h; }
  set narrow(n) { this.toggleAttribute("narrow", !!n); }
  set panel(p) {
    const cfg = (p && p.config) || {};
    if (cfg.theme) this._card.setConfig({ mode: "auto", fullpage: true, theme: cfg.theme });
  }
  set route(_r) {}
}

if (!customElements.get("kidquest-card")) customElements.define("kidquest-card", KidQuestCard);
if (!customElements.get("kidquest-card-editor")) customElements.define("kidquest-card-editor", KidQuestCardEditor);
if (!customElements.get("kidquest-panel")) customElements.define("kidquest-panel", KidQuestPanel);

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "kidquest-card")) {
  window.customCards.push({
    type: "kidquest-card",
    name: "KidQuest",
    description: "Aufgaben, Sterne und Belohnungen für Kinder / Chores, stars and rewards for kids",
    preview: false,
    documentationURL: "https://github.com/Snake-23/kidquest",
  });
}
console.info(`%c 🛡️ KidQuest %c v${KQ_VERSION} `, "background:linear-gradient(90deg,#8b5cf6,#ec4899);color:#fff;font-weight:900;border-radius:6px 0 0 6px;padding:3px 6px", "background:#1d1748;color:#fde68a;font-weight:700;border-radius:0 6px 6px 0;padding:3px 6px");
