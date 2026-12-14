import { View, div, image, svg } from "gpui-kit";
import { Button, Progress, ProgressTrack, ProgressIndicator, h_flex, v_flex } from "gpui-base";
import { appHome, checking, exec, home, props, settings, theme } from "herdr";
import { refreshCached } from "./cache.js";
import { readCodex } from "./providers/openai.js";
import { readAntigravity } from "./providers/antigravity.js";

const iconRoot = "mods/ai-quotas/icons/";
const providerIcons = {
  openai: "icons/codex.svg",
  antigravity: "icons/antigravity.svg",
};

const messages = {
  session: "Sign in with codex login",
  limited: "Rate limited. Try again later",
  unavailable: "Usage unavailable",
  noData: "No quota data returned",
  cliUnavailable: "agy unavailable or timed out",
  agySession: "Sign in with agy login",
  codexUnavailable: "Codex CLI or Node unavailable",
};

function resetText(at, now) {
  if (at === null) return "Reset unknown";
  const mins = Math.ceil((at - now) / 60_000);
  if (mins <= 0) return "Reset due";
  if (mins >= 1_440) return `Resets in ${Math.floor(mins / 1_440)}d ${Math.floor(mins % 1_440 / 60)}h`;
  if (mins >= 60) return `Resets in ${Math.floor(mins / 60)}h ${mins % 60}m`;
  return mins === 1 ? "Resets in <1m" : `Resets in ${mins}m`;
}

function ageText(at, now) {
  if (at === 0) return "Not updated";
  const elapsed = Math.max(0, Math.floor((now - at) / 1000));
  const age = elapsed < 60 ? `${elapsed}s` : elapsed < 3600
    ? `${Math.floor(elapsed / 60)}m` : `${Math.floor(elapsed / 3600)}h`;
  return `Updated ${age} ago`;
}

function quotaRow(id, row, now, t) {
  const pct = row.remaining;
  const color = pct > 50 ? t.ansi2 : pct >= 20 ? t.ansi3 : t.ansi1;
  const display = `${Number(pct.toFixed(1))}%`;
  return v_flex().gap(4)
    .child(h_flex().justify_between().items_center().gap(6)
      .child(div().min_w(0).truncate().text_size(11).text_color(t.foreground).child(row.label))
      .child(div().flex_none().text_size(10).text_color(t.muted).child(resetText(row.resetAt, now)))
      .child(div().flex_none().text_size(11).font_semibold().text_color(t.foreground).child(display)))
    .child(Progress.new(id).w_full().value(pct).accessibility_label(`${row.group} ${row.label} remaining`.trim())
      .child(ProgressTrack.new().w_full().h(4).rounded(2).bg(t.input).overflow_hidden()
        .child(ProgressIndicator.new().w(`${pct}%`).h_full().bg(color))));
}

function section(id, title, entry, now, t) {
  const el = v_flex().gap(6)
    .child(h_flex().items_center().gap(6)
      .child(image(providerIcons[id]).size(13).flex_none())
      .child(div().text_size(12).font_semibold().text_color(t.foreground).child(title)));
  if (!entry?.rows) {
    return el.child(div().text_size(11).text_color(t.muted)
      .child(entry ? messages[entry.error] : "Checking usage…"));
  }
  let previousGroup = "";
  entry.rows.forEach((row, index) => {
    if (row.group && row.group !== previousGroup) {
      el.child(div().text_size(10).font_semibold().text_color(t.muted).child(row.group));
    }
    previousGroup = row.group;
    el.child(quotaRow(`${id}-${index}`, row, now, t));
  });
  return el;
}

export default class AIQuotas extends View {
  init(_props, cx) {
    this.entries = {};
    this.busy = false;
    this.narrow = false;
    if (checking()) return;
    const options = props();
    this.codexCommand = typeof options?.codexExecutable === "string" ? options.codexExecutable : "codex";
    cx.timer.every(60_000, tick => {
      tick.notify();
      this.refresh(tick);
    });
    this.refresh(cx);
  }

  refresh(cx, force = false) {
    if (checking() || this.busy) return;
    this.busy = true;
    cx.notify();
    cx.spawn(async task => {
      const providers = [
        ["openai", () => readCodex({
          exec, helper: `${appHome()}/mods/ai-quotas/providers/codex-stdio.mjs`,
          command: this.codexCommand, cwd: home(),
        }), "codex-cli"],
        ["antigravity", () => readAntigravity(exec), ""],
      ];
      try {
        await Promise.all(providers.map(async ([id, load, scope]) => {
          this.entries[id] = await refreshCached(localStorage, id, load, { force, scope });
          task.notify();
        }));
      } finally {
        this.busy = false;
        task.notify();
      }
    });
  }

  render() {
    const t = theme();
    const now = Date.now();
    const lastUpdate = Math.max(0, ...Object.values(this.entries)
      .filter(entry => entry.rows).map(entry => entry.checkedAt));
    const refresh = Button.new("refresh-quotas").size(26).flex_none().justify_center().items_center()
      .rounded(5)
      .hover(style => style.bg(t.hover)).disabled(this.busy)
      .tooltip(this.busy ? "Checking AI quotas" : "Refresh AI quotas")
      .accessibility_label("Refresh AI quotas")
      .on_click((_event, cx) => this.refresh(cx, true))
      .child(this.busy
        ? svg("mods/workspace-chrome/spinner.svg").size(13).text_color(t.muted).spin(900)
        : svg(`${iconRoot}refresh.svg`).size(13).text_color(t.foreground));

    const root = v_flex().id("ai-quotas-root").size_full().min_h(0).bg(t.chrome)
      .on_size_change(({ width }, cx) => {
        const narrow = width / (settings().zoom || 1) < 164;
        if (this.narrow !== narrow) {
          this.narrow = narrow;
          cx.notify();
        }
      });
    if (this.narrow) return root.items_center().pt(6).child(refresh);

    return root
      .child(h_flex().flex_none().h(34).px(10).items_center().justify_between().gap(8)
        .border_t(1).border_color(t.border)
        .child(h_flex().flex_none().items_center().gap(6)
          .child(svg(`${iconRoot}quotas.svg`).size(13).text_color(t.muted))
          .child(div().text_size(11).font_semibold().text_color(t.foreground).child("AI QUOTAS")))
        .child(div().flex_1().min_w(0).truncate().text_right().text_size(10).text_color(t.muted)
          .child(this.busy ? "Refreshing…" : ageText(lastUpdate, now)))
        .child(refresh))
      .child(v_flex().id("ai-quotas-scroll").flex_1().min_h(0).overflow_y_scrollbar()
        .px(10).pb(10).gap(8)
        .child(section("openai", "OpenAI", this.entries.openai, now, t))
        .child(div().h(1).flex_none().bg(t.border))
        .child(section("antigravity", "Antigravity", this.entries.antigravity, now, t)));
  }
}
