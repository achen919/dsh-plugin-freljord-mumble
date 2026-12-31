window.__ModuleLoader__.load({
  id: "dsh-plugin-freljord-mumble",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    const React = require("react");
    const h = React.createElement;
    // Config forms are keyed by the client module row id (the package name),
    // not by the loader row id declared in cordis.patch.yml.
    const FORM_ID = "dsh-plugin-freljord-mumble";
    const SECTION_ID = "freljord-mumble";
    const DEFAULTS = { outputChance: 0.4, inputChance: 0.25, maxInputChars: 6000, stylePrompt: true };

    const COLORS = {
      primary: "var(--dsw-alias-label-primary, inherit)",
      secondary: "var(--dsw-alias-label-secondary, rgba(127,127,127,.9))",
      tertiary: "var(--dsw-alias-label-tertiary, rgba(127,127,127,.8))",
      border: "var(--dsw-alias-border-l2, rgba(127,127,127,.25))",
      surface: "var(--dsw-alias-bg-module-platform, rgba(127,127,127,.08))",
      brand: "var(--dsw-alias-bg-brand, #3a76f0)",
      danger: "var(--dsw-alias-text-danger, #e5534b)",
    };

    const percent = (value) => Math.round(Number(value) * 100) + "%";

    function Row(props) {
      return h("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", padding: "8px 0" } },
        h("div", { style: { display: "flex", flexDirection: "column", gap: "3px", minWidth: 0 } },
          h("label", { htmlFor: props.inputId, style: { fontSize: "13px", color: COLORS.primary, fontWeight: 500 } }, props.label),
          h("span", { style: { fontSize: "12px", color: COLORS.tertiary, lineHeight: 1.55 } }, props.hint),
        ),
        props.children,
      );
    }

    function Slider(props) {
      const [draft, setDraft] = React.useState(props.value);
      const [busy, setBusy] = React.useState(false);
      const [error, setError] = React.useState("");
      const busyRef = React.useRef(false);
      const valueRef = React.useRef(props.value);
      valueRef.current = props.value;

      React.useEffect(function () { setDraft(props.value); }, [props.value]);

      function commit(next) {
        next = Math.round(Number(next) / props.step) * props.step;
        next = Math.round(Math.max(props.min, Math.min(props.max, next)) * 1000) / 1000;
        if (!Number.isFinite(next)) { setDraft(props.value); return; }
        if (busyRef.current) return;
        if (next === valueRef.current) { setDraft(next); setError(""); return; }
        busyRef.current = true;
        setBusy(true);
        setError("");
        Promise.resolve().then(function () { return props.scope.set(props.field, next); }).then(function (ok) {
          setBusy(false);
          busyRef.current = false;
          if (ok === true) setDraft(next);
          else { setDraft(valueRef.current); setError("保存失败，已恢复原值"); }
        }, function () {
          setBusy(false);
          busyRef.current = false;
          setDraft(valueRef.current);
          setError("保存失败，已恢复原值");
        });
      }

      const shown = Number.isFinite(Number(draft)) ? Number(draft) : props.value;
      return h("div", { style: { display: "flex", alignItems: "center", gap: "10px", flex: "0 0 auto" } },
        h("input", {
          id: props.inputId,
          type: "range",
          min: props.min,
          max: props.max,
          step: props.step,
          value: shown,
          disabled: !props.writable || busy,
          "aria-label": props.label,
          style: { width: "170px", accentColor: COLORS.brand, cursor: props.writable ? "pointer" : "default" },
          onChange: function (event) { setDraft(Number(event.target.value)); },
          onPointerUp: function (event) { commit(event.currentTarget.value); },
          onKeyUp: function (event) { if (event.key !== "Tab") commit(event.currentTarget.value); },
          onBlur: function (event) { commit(event.currentTarget.value); },
        }),
        h("span", { style: { width: "46px", textAlign: "right", fontVariantNumeric: "tabular-nums", fontSize: "13px", color: COLORS.primary } }, percent(shown)),
        busy ? h("span", { style: { fontSize: "11px", color: COLORS.tertiary } }, "保存中…") : null,
        error ? h("span", { role: "alert", style: { fontSize: "11px", color: COLORS.danger } }, error) : null,
      );
    }

    function CharInput(props) {
      const [draft, setDraft] = React.useState(String(props.value));
      const [busy, setBusy] = React.useState(false);
      const [error, setError] = React.useState("");
      const busyRef = React.useRef(false);
      const valueRef = React.useRef(props.value);
      valueRef.current = props.value;

      React.useEffect(function () { setDraft(String(props.value)); }, [props.value]);

      function commit(raw) {
        let next = Number(raw);
        if (!Number.isFinite(next)) { setDraft(String(props.value)); return; }
        next = Math.max(props.min, Math.min(props.max, Math.round(next / props.step) * props.step));
        if (busyRef.current) return;
        if (next === valueRef.current) { setDraft(String(next)); setError(""); return; }
        busyRef.current = true;
        setBusy(true);
        setError("");
        Promise.resolve().then(function () { return props.scope.set(props.field, next); }).then(function (ok) {
          setBusy(false);
          busyRef.current = false;
          if (ok === true) setDraft(String(next));
          else { setDraft(String(valueRef.current)); setError("保存失败，已恢复原值"); }
        }, function () {
          setBusy(false);
          busyRef.current = false;
          setDraft(String(valueRef.current));
          setError("保存失败，已恢复原值");
        });
      }

      return h("div", { style: { display: "flex", alignItems: "center", gap: "8px", flex: "0 0 auto" } },
        h("input", {
          id: props.inputId,
          type: "number",
          min: props.min,
          max: props.max,
          step: props.step,
          value: draft,
          disabled: !props.writable || busy,
          "aria-label": props.label,
          style: { width: "100px", font: "inherit", fontSize: "13px", color: COLORS.primary, background: COLORS.surface, border: "1px solid " + COLORS.border, borderRadius: "8px", padding: "5px 8px", fontVariantNumeric: "tabular-nums" },
          onChange: function (event) { setDraft(event.target.value); },
          onKeyDown: function (event) { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); } },
          onBlur: function (event) { commit(event.currentTarget.value); },
        }),
        h("span", { style: { fontSize: "12px", color: COLORS.tertiary } }, "字符"),
        busy ? h("span", { style: { fontSize: "11px", color: COLORS.tertiary } }, "保存中…") : null,
        error ? h("span", { role: "alert", style: { fontSize: "11px", color: COLORS.danger } }, error) : null,
      );
    }

    function Switch(props) {
      const [optimistic, setOptimistic] = React.useState(null);
      const [busy, setBusy] = React.useState(false);
      const [error, setError] = React.useState("");
      const busyRef = React.useRef(false);

      React.useEffect(function () { if (optimistic !== null && props.value === optimistic) setOptimistic(null); }, [props.value]);

      function toggle() {
        if (!props.writable || busyRef.current) return;
        const next = !(optimistic === null ? props.value : optimistic);
        busyRef.current = true;
        setBusy(true);
        setError("");
        setOptimistic(next);
        Promise.resolve().then(function () { return props.scope.set(props.field, next); }).then(function (ok) {
          setBusy(false);
          busyRef.current = false;
          if (ok !== true) { setOptimistic(null); setError("保存失败，已恢复原值"); }
        }, function () {
          setBusy(false);
          busyRef.current = false;
          setOptimistic(null);
          setError("保存失败，已恢复原值");
        });
      }

      const on = optimistic === null ? props.value === true : optimistic === true;
      return h("div", { style: { display: "flex", alignItems: "center", gap: "8px", flex: "0 0 auto" } },
        error ? h("span", { role: "alert", style: { fontSize: "11px", color: COLORS.danger } }, error) : null,
        h("button", {
          id: props.inputId,
          type: "button",
          role: "switch",
          "aria-checked": on,
          "aria-label": props.label,
          disabled: !props.writable || busy,
          onClick: toggle,
          style: { flex: "0 0 auto", width: "38px", height: "22px", padding: 0, boxSizing: "border-box", position: "relative", cursor: props.writable ? "pointer" : "default", borderRadius: "999px", border: "1px solid transparent", background: on ? COLORS.brand : "var(--dsw-alias-bg-module-platform, rgba(127,127,127,.28))", opacity: busy ? 0.55 : 1, transition: "background .16s ease, opacity .16s ease" },
        }, h("span", { style: { position: "absolute", top: "1px", left: "1px", width: "18px", height: "18px", borderRadius: "999px", boxSizing: "border-box", background: "var(--dsw-alias-label-inverse, #fff)", boxShadow: "0 1px 2px rgba(0,0,0,.35)", transform: on ? "translateX(16px)" : "translateX(0)", transition: "transform .16s ease" } })),
      );
    }

    function SettingsCard(props) {
      const scope = props.scope;
      const snapshot = React.useSyncExternalStore(
        function (listener) { return scope.subscribe(listener); },
        function () { return scope.getSnapshot(); },
      );
      const value = Object.assign({}, DEFAULTS, snapshot && snapshot.value ? snapshot.value : {});
      const writable = snapshot ? snapshot.writable === true : false;
      const reset = React.useState(false);
      const resetting = reset[0], setResetting = reset[1];
      const resetError = React.useState("");
      const resetErr = resetError[0], setResetErr = resetError[1];

      function restoreDefaults() {
        if (!writable || resetting) return;
        setResetting(true);
        setResetErr("");
        const fields = Object.keys(DEFAULTS).filter(function (key) { return value[key] !== DEFAULTS[key]; });
        let chain = Promise.resolve(true);
        fields.forEach(function (key) {
          chain = chain.then(function (ok) {
            if (!ok) return false;
            return Promise.resolve().then(function () { return scope.set(key, DEFAULTS[key]); }).then(function (done) { return done === true; }, function () { return false; });
          });
        });
        chain.then(function (ok) {
          setResetting(false);
          if (!ok) setResetErr("部分设置未能恢复，请重试");
        }, function () { setResetting(false); setResetErr("部分设置未能恢复，请重试"); });
      }

      return h("div", { id: "frl-settings", style: { display: "grid", gap: "10px", padding: "4px 0 10px" } },
        h("div", { style: { padding: "14px 16px", borderRadius: "12px", background: COLORS.surface, border: "1px solid " + COLORS.border } },
          h("div", { style: { display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" } },
            h("div", { style: { fontSize: "14px", fontWeight: 600, color: COLORS.primary } }, "弗雷尔卓德小调口癖"),
            h("span", { style: { fontSize: "11px", color: COLORS.tertiary } }, writable ? "即时保存 · 下一条消息生效" : "当前配置只读"),
          ),
          h("p", { style: { margin: "8px 0 6px", fontSize: "12px", lineHeight: 1.65, color: COLORS.secondary } }, "让 AI 偶尔在回答里冒出一句不明所以的口癖，也可以在你的输入里悄悄塞一句。概率按每条消息独立抽取；调成 0% 就彻底安静。"),
          h("div", { style: { borderTop: "1px solid " + COLORS.border, marginTop: "6px", paddingTop: "4px" } },
            h(Row, { inputId: "frl-outputChance", label: "AI 回答插入概率", hint: "选中后约一半插在完整句子之间，一半放在结尾；代码和表格不会被改动。" },
              h(Slider, { scope, field: "outputChance", value: Number(value.outputChance), writable, inputId: "frl-outputChance", label: "AI 回答插入概率", min: 0, max: 1, step: 0.05 }),
            ),
            h(Row, { inputId: "frl-inputChance", label: "用户输入插入概率", hint: "模型真正看到的用户消息会被加一句，可能夹在句间，也可能缀在结尾。" },
              h(Slider, { scope, field: "inputChance", value: Number(value.inputChance), writable, inputId: "frl-inputChance", label: "用户输入插入概率", min: 0, max: 1, step: 0.05 }),
            ),
            h(Row, { inputId: "frl-maxInputChars", label: "输入长度上限", hint: "超过这个字符数的输入保持原样，避免往长代码、日志或文档里乱塞。" },
              h(CharInput, { scope, field: "maxInputChars", value: Number(value.maxInputChars), writable, inputId: "frl-maxInputChars", label: "输入长度上限（字符）", min: 200, max: 60000, step: 100 }),
            ),
            h(Row, { inputId: "frl-stylePrompt", label: "风格提示", hint: "额外告诉模型可以自己找时机说口癖；关掉后只保留上面的随机插入。" },
              h("div", { style: { display: "flex", alignItems: "center", gap: "8px" } },
                resetErr ? h("span", { role: "alert", style: { fontSize: "11px", color: COLORS.danger } }, resetErr) : null,
                h(Switch, { scope, field: "stylePrompt", value: value.stylePrompt === true, writable, inputId: "frl-stylePrompt", label: "风格提示" }),
              ),
            ),
          ),
          h("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap", marginTop: "6px", paddingTop: "8px", borderTop: "1px solid " + COLORS.border } },
            h("span", { style: { fontSize: "11px", color: COLORS.tertiary } }, "默认：回答 40% · 输入 25% · 上限 6000 字 · 风格提示开"),
            h("button", { id: "frl-reset", type: "button", disabled: !writable || resetting, onClick: restoreDefaults, style: { font: "inherit", fontSize: "12px", color: COLORS.secondary, background: "transparent", border: "1px solid " + COLORS.border, borderRadius: "8px", padding: "4px 10px", cursor: writable && !resetting ? "pointer" : "default", opacity: writable && !resetting ? 1 : 0.5 } }, resetting ? "恢复中…" : "恢复默认值"),
          ),
        ),
      );
    }

    function apply(ctx) {
      // Declare configForms in inject below: Cordis only resolves an injected
      // service before apply runs. Reading ctx.get("configForms") here without
      // that declaration could happen before the settings mirror was ready.
      const scope = ctx.configForms.get(FORM_ID);
      ctx.effect(function () {
        return ctx.configForms.whileServed([FORM_ID], function () {
          return ctx.slots.inject("settings.section", function () {
            return ctx.slots.register({
              name: "settings.section",
              id: SECTION_ID,
              order: 230,
              label: function () { return "弗雷尔卓德小调"; },
              inject: function () { return { scope: scope }; },
            }, SettingsCard);
          });
        });
      }, "freljord-mumble: settings section");
    }

    const inject = ["slots", "configForms"];
    exports.apply = apply;
    exports.inject = inject;
    return module.exports;
  },
});
