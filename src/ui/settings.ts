/**
 * Settings screen (home menu, or Escape): tabbed, game-style rows for graphics, display,
 * audio and controls. Stored in localStorage. The game pauses while it is open.
 */
import type { Game } from "../game/Game";
import type { TimeOfDay, Weather } from "../world/Atmosphere";
import { BINDABLE, type Bindable, binds, codeName, rebind, resetBinds } from "../core/bindings";

export interface Settings {
  preset: "auto" | "low" | "medium" | "high" | "ultra" | "custom";
  /** 0 = automatic, otherwise a fraction of the window size. */
  resolution: number;
  textureDetail: 1024 | 2048 | 4096 | 8192;
  smaa: "low" | "medium" | "high";
  shadows: 0 | 1024 | 2048 | 4096;
  ao: boolean;
  bloom: boolean;
  godRays: boolean;
  depthOfField: boolean;
  film: boolean;
  lanterns: boolean;
  foliage: boolean;
  motionBlur: number;
  reflections: boolean;
  sharpShadows: boolean;
  snow: number;
  brightness: number;
  shake: number;
  sensitivity: number;
  master: number;
  music: number;
  effects: number;
  showFps: boolean;
  timeOfDay: TimeOfDay | "auto";
  weather: Weather | "auto";
}

type Graphics = Pick<Settings, "resolution" | "textureDetail" | "smaa" | "shadows" | "ao" | "bloom" | "godRays" | "depthOfField" | "film" | "lanterns" | "snow" | "foliage" | "motionBlur" | "reflections" | "sharpShadows">;

export const PRESETS: Record<"low" | "medium" | "high" | "ultra", Graphics> = {
  low: { textureDetail: 1024, resolution: 0, smaa: "low", shadows: 0, ao: false, bloom: false, godRays: false, depthOfField: false, film: false, lanterns: false, snow: 0.2, foliage: false, motionBlur: 0, reflections: false, sharpShadows: true },
  medium: { textureDetail: 2048, resolution: 0, smaa: "medium", shadows: 1024, ao: false, bloom: true, godRays: true, depthOfField: true, film: true, lanterns: true, snow: 0.7, foliage: true, motionBlur: 0.5, reflections: true, sharpShadows: true },
  high: { textureDetail: 4096, resolution: 0, smaa: "medium", shadows: 2048, ao: true, bloom: true, godRays: true, depthOfField: true, film: true, lanterns: true, snow: 1, foliage: true, motionBlur: 0.5, reflections: true, sharpShadows: true },
  ultra: { textureDetail: 8192, resolution: 1.25, smaa: "high", shadows: 4096, ao: true, bloom: true, godRays: true, depthOfField: true, film: true, lanterns: true, snow: 1, foliage: true, motionBlur: 0.5, reflections: true, sharpShadows: true },
};

const KEY = "ten-winters.settings";

/** Starting preset from what the browser says about the GPU; the player can override it. */
export function detectPreset(renderer: string): "low" | "medium" | "high" {
  // Phones and tablets (a finger is the main pointer) and older or entry-level graphics start low.
  if (typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches) return "low";
  if (/swiftshader|llvmpipe|software|mali|adreno|powervr|intel.*(iris|u?hd graphics)|radeon\(tm\) graphics|vega [3-8]\b/i.test(renderer)) return "low";
  if (/rtx|radeon rx|apple m\d|arc a\d|geforce gtx 1[0-9]{3}/i.test(renderer)) return "high";
  return "medium";
}

function defaults(renderer: string): Settings {
  return { preset: "auto", ...PRESETS[detectPreset(renderer)], brightness: 1, shake: 1, sensitivity: 1, master: 1, music: 1, effects: 1, showFps: false, timeOfDay: "auto", weather: "auto" };
}

/** Stored values are untrusted: keep only known keys of the right type and within range. */
function load(renderer: string): Settings {
  const out = defaults(renderer);
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, unknown>;
    for (const k of Object.keys(out) as (keyof Settings)[]) if (typeof raw[k] === typeof out[k]) (out as unknown as Record<string, unknown>)[k] = raw[k];
  } catch {
    // Corrupt or blocked storage: defaults.
  }
  if (out.preset === "auto") Object.assign(out, PRESETS[detectPreset(renderer)]);
  // Named presets follow their current values, not the ones stored when they were picked.
  else if (out.preset in PRESETS) Object.assign(out, PRESETS[out.preset as keyof typeof PRESETS]);
  if (![1024, 2048, 4096, 8192].includes(out.textureDetail)) out.textureDetail = 2048;
  return out;
}

type Key = keyof Settings;
type Row =
  | { k: Key; label: string; help: string; options: [string | number | boolean, string][] }
  | { k: Key; label: string; help: string; min: number; max: number };

const ON_OFF: [boolean, string][] = [[false, "Off"], [true, "On"]];
const TABS: { name: string; rows: Row[] }[] = [
  {
    name: "Graphics",
    rows: [
      { k: "preset", label: "Quality preset", help: "Auto picks one for your graphics chip. Changing any graphics row switches to Custom.", options: [["auto", "Auto"], ["low", "Low"], ["medium", "Medium"], ["high", "High"], ["ultra", "Ultra"], ["custom", "Custom"]] },
      { k: "textureDetail", label: "Texture detail", help: "Armour, character and environment detail, including cutscenes. Higher settings use more graphics memory.", options: [[1024, "Low (1K)"], [2048, "Medium (2K)"], [4096, "High (4K)"], [8192, "Ultra (source)"]] },
      { k: "shadows", label: "Shadows", help: "Sharpness of moon and lantern shadows.", options: [[0, "Off"], [1024, "Low"], [2048, "High"], [4096, "Ultra"]] },
      { k: "ao", label: "Contact shadows", help: "Soft shading where things touch. The most expensive effect.", options: ON_OFF },
      { k: "lanterns", label: "Lantern lighting", help: "Warm light cast by the lanterns.", options: ON_OFF },
      { k: "bloom", label: "Glow", help: "Halo around bright lights and sparks.", options: ON_OFF },
      { k: "godRays", label: "Moon rays", help: "Light shafts from the moon.", options: ON_OFF },
      { k: "depthOfField", label: "Depth of field", help: "The distance falls softly out of focus, more so in scenes. Off is sharper and faster.", options: ON_OFF },
      { k: "film", label: "Film effects", help: "Grain and lens effects.", options: ON_OFF },
      { k: "sharpShadows", label: "Close shadows", help: "Puts all shadow detail around the fight.", options: ON_OFF },
      { k: "reflections", label: "Wet reflections", help: "The roof mirrors lanterns and fighters in rain.", options: ON_OFF },
      { k: "motionBlur", label: "Motion blur", help: "How much the picture smears when the camera moves fast. 0% is off.", min: 0, max: 1 },
      { k: "foliage", label: "Grass and leaves", help: "Dead grass in the snow and drifting maple leaves.", options: ON_OFF },
      { k: "snow", label: "Snowfall", help: "How many snowflakes are drawn.", min: 0.1, max: 1 },
    ],
  },
  {
    name: "World",
    rows: [
      { k: "timeOfDay", label: "Time of day", help: "Auto moves through night, dawn, day and dusk as you fight.", options: [["auto", "Auto"], ["night", "Night (moon)"], ["dawn", "Dawn"], ["day", "Day (sun)"], ["dusk", "Dusk"]] },
      { k: "weather", label: "Weather", help: "Auto changes with the time of day.", options: [["auto", "Auto"], ["snow", "Snow"], ["blizzard", "Blizzard"], ["rain", "Rain"], ["clear", "Clear"]] },
    ],
  },
  {
    name: "Display",
    rows: [
      { k: "resolution", label: "Render resolution", help: "Automatic lowers it when the frame rate drops.", options: [[0, "Automatic"], [0.5, "50%"], [0.65, "65%"], [0.75, "75%"], [1, "100%"], [1.25, "125%"]] },
      { k: "smaa", label: "Edge smoothing", help: "Removes jagged edges.", options: [["low", "Low"], ["medium", "Medium"], ["high", "High"]] },
      { k: "brightness", label: "Brightness", help: "Raise it if the night is too dark on your screen.", min: 0.7, max: 1.5 },
      { k: "showFps", label: "Frame rate counter", help: "Frames per second and render size, top left.", options: ON_OFF },
    ],
  },
  {
    name: "Audio",
    rows: [
      { k: "master", label: "Master volume", help: "M mutes everything at any time.", min: 0, max: 1.2 },
      { k: "music", label: "Music", help: "Taiko and flute.", min: 0, max: 1.5 },
      { k: "effects", label: "Effects", help: "Swords, impacts and voices.", min: 0, max: 1.2 },
    ],
  },
  {
    name: "Controls",
    rows: [
      { k: "sensitivity", label: "Mouse sensitivity", help: "How fast the camera turns.", min: 0.3, max: 2 },
      { k: "shake", label: "Camera shake", help: "Shake on heavy hits.", min: 0, max: 1 },
    ],
  },
];

const CSS = `
#settings{position:fixed;inset:0;z-index:60;display:none;flex-direction:column;padding:6vh 8vw 3vh;box-sizing:border-box;color:#ece2d6;font:16px/1.4 Georgia,serif;background:linear-gradient(100deg,rgba(5,5,9,.96) 0%,rgba(9,8,13,.9) 60%,rgba(20,8,8,.78) 100%);user-select:none}
#settings.open{display:flex}
#settings h2{margin:0;font-weight:400;font-size:clamp(24px,4.5vh,40px);letter-spacing:.4em}
#settings nav{display:flex;gap:4px;margin:2.5vh 0 1.5vh;border-bottom:1px solid rgba(236,226,214,.18)}
#settings nav button{background:none;border:0;border-bottom:3px solid transparent;color:#8f877d;font:inherit;letter-spacing:.22em;text-transform:uppercase;font-size:13px;padding:8px 18px;cursor:pointer}
#settings nav button.on{color:#fff;border-bottom-color:#c0261a}
#settings .list{flex:1;overflow:auto;max-width:760px}
#settings .row{display:flex;justify-content:space-between;align-items:center;gap:16px;min-height:clamp(32px,5.2vh,46px);padding:0 16px;border-left:3px solid transparent;border-bottom:1px solid rgba(236,226,214,.07)}
#settings .row.on{border-left-color:#c0261a;background:linear-gradient(90deg,rgba(192,38,26,.28),rgba(192,38,26,0) 85%)}
#settings .val{display:flex;align-items:center;gap:10px;width:250px;justify-content:space-between}
#settings .val button{background:none;border:0;color:#c8955c;font-size:14px;padding:4px 10px;cursor:pointer}
#settings .val button:hover{color:#fff}
#settings .val span{flex:1;text-align:center}
#settings input[type=range]{flex:1;accent-color:#c0261a}
#settings .val output{width:48px;text-align:right;font-size:14px;color:#c8955c}
#settings .help{min-height:2.8em;max-width:760px;margin:1.2vh 0;color:#a89f93;font-size:14px;font-style:italic}
#settings .binds{display:grid;grid-template-columns:1fr 250px;gap:4px 18px;align-items:center;margin:2vh 16px;font-size:14px}
#settings .binds button{background:none;border:1px solid rgba(236,226,214,.18);color:#c8955c;font:14px Georgia,serif;padding:5px 10px;cursor:pointer}
#settings .binds button:hover,#settings .binds button.on{border-color:#c0261a;color:#fff}
#settings footer{display:flex;flex-wrap:wrap;gap:10px;align-items:center;font-size:12px;color:#8f877d}
#settings footer button{background:none;border:1px solid rgba(236,226,214,.25);color:#ece2d6;font:13px Georgia,serif;letter-spacing:.1em;padding:7px 16px;cursor:pointer}
#settings footer button:hover{border-color:#c0261a;background:rgba(192,38,26,.2)}
#settings footer span{margin-left:auto}
#fps{position:fixed;top:14px;left:14px;z-index:50;font:12px monospace;color:#9f9;pointer-events:none}
`;

export function mountSettings(game: Game): { open(): void } {
  const renderer = game.rendererName;
  let s = load(renderer);

  const style = document.createElement("style");
  style.textContent = CSS;
  const panel = document.createElement("div");
  panel.id = "settings";
  const fps = document.createElement("div");
  fps.id = "fps";
  document.head.append(style);
  document.body.append(panel, fps);

  const apply = () => {
    game.applySettings(s);
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      // Settings still apply for this visit.
    }
  };

  let tab = 0;
  let row = 0;
  /** The action waiting for its new key, if any. */
  let listening: Bindable | null = null;
  let boundAt = 0;
  const redrawBinds = () => {
    const top = panel.querySelector(".list")!.scrollTop;
    draw();
    panel.querySelector(".list")!.scrollTop = top;
  };

  const label = (r: Extract<Row, { options: unknown }>) => {
    const text = r.options.find(([v]) => v === s[r.k])?.[1] ?? String(s[r.k]);
    return r.k === "preset" && s.preset === "auto" ? `Auto (${detectPreset(renderer)})` : text;
  };

  const draw = () => {
    const rows = TABS[tab].rows;
    panel.innerHTML = `<h2>SETTINGS</h2>
<nav>${TABS.map((t, i) => `<button data-tab="${i}" class="${i === tab ? "on" : ""}">${t.name}</button>`).join("")}</nav>
<div class="list">${rows
      .map(
        (r, i) =>
          `<div class="row${i === row ? " on" : ""}" data-row="${i}"><div>${r.label}</div><div class="val">${
            "options" in r
              ? `<button data-step="-1">◀</button><span>${label(r)}</span><button data-step="1">▶</button>`
              : `<input type="range" min="${r.min}" max="${r.max}" step="0.05" value="${s[r.k]}"><output>${Math.round(Number(s[r.k]) * 100)}%</output>`
          }</div></div>`,
      )
      .join("")}${TABS[tab].name === "Controls" ? `<div class="binds">${BINDABLE.map(([a, l]) => `<span>${l}</span><button data-bind="${a}" class="${a === listening ? "on" : ""}">${a === listening ? "Press a key or button…" : binds[a].map(codeName).join("  /  ")}</button>`).join("")}</div>` : ""}</div>
<div class="help">${rows[row].help}</div>
<footer><button data-a="close">Back</button><button data-a="reset">Reset to default</button><button data-a="full">Full screen</button><span>↑↓ select · ←→ change · Q / E tab · Esc back</span></footer>`;
  };

  const set = (r: Row, value: string | number | boolean) => {
    (s as unknown as Record<string, unknown>)[r.k] = value;
    if (r.k === "preset") {
      if (value !== "custom") Object.assign(s, PRESETS[value === "auto" ? detectPreset(renderer) : (value as keyof typeof PRESETS)]);
    } else if (r.k in PRESETS.low) s.preset = "custom";
    apply();
  };

  const step = (by: number) => {
    const r = TABS[tab].rows[row];
    if ("options" in r) {
      // "Custom" is a result of editing, not something to pick.
      const list = r.options.filter(([v]) => v !== "custom");
      const i = list.findIndex(([v]) => v === s[r.k]);
      set(r, list[(i + by + list.length) % list.length][0]);
    } else set(r, Math.round(Math.min(r.max, Math.max(r.min, Number(s[r.k]) + by * 0.05)) * 100) / 100);
    draw();
  };

  const goTab = (i: number) => {
    tab = (i + TABS.length) % TABS.length;
    row = 0;
    draw();
  };

  const select = (i: number) => {
    row = i;
    panel.querySelectorAll(".row").forEach((el, n) => el.classList.toggle("on", n === i));
    panel.querySelector(".help")!.textContent = TABS[tab].rows[i].help;
  };

  let open = false;
  let openedAt = 0;
  const toggle = (next = !open) => {
    open = next;
    if (open) openedAt = performance.now();
    listening = null;
    panel.classList.toggle("open", open);
    if (open) {
      row = 0;
      draw();
      document.exitPointerLock?.();
      game.pause();
    } else game.resume();
  };

  panel.addEventListener("input", (e) => {
    const el = e.target as HTMLInputElement;
    const line = el.closest<HTMLElement>(".row");
    if (!line) return;
    select(Number(line.dataset.row));
    set(TABS[tab].rows[row], Number(el.value));
    el.nextElementSibling!.textContent = `${Math.round(Number(el.value) * 100)}%`;
  });
  panel.addEventListener("mouseover", (e) => {
    const line = (e.target as HTMLElement).closest<HTMLElement>(".row");
    if (line) select(Number(line.dataset.row));
  });
  panel.addEventListener("click", (e) => {
    const el = e.target as HTMLElement;
    const line = el.closest<HTMLElement>(".row");
    if (el.dataset.bind) {
      // A mouse button just bound also produces a click: don't start listening again from it.
      if (performance.now() - boundAt < 300) return;
      listening = el.dataset.bind as Bindable;
      redrawBinds();
    } else if (el.dataset.tab) {
      listening = null;
      goTab(Number(el.dataset.tab));
    }
    else if (el.dataset.step && line) {
      row = Number(line.dataset.row);
      step(Number(el.dataset.step));
    } else if (el.dataset.a === "close") toggle(false);
    else if (el.dataset.a === "reset") {
      s = defaults(renderer);
      resetBinds();
      apply();
      draw();
    } else if (el.dataset.a === "full") void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());
  });

  // Capture phase: while the screen is open the game must not see input.
  for (const type of ["keydown", "keyup", "mousedown", "mouseup"] as const)
    window.addEventListener(
      type,
      (e) => {
        const code = (e as KeyboardEvent).code;
        if (!open) {
          // Menus with a prompt up use Escape as "back".
          if (type === "keydown" && code === "Escape" && !(e as KeyboardEvent).repeat && !game.input.promptArmed) {
            e.stopImmediatePropagation();
            toggle(true);
          }
          return;
        }
        // Stop the other menus' capture handlers too.
        e.stopImmediatePropagation();
        if (listening && (type === "keydown" || type === "mousedown")) {
          e.preventDefault();
          const c = type === "keydown" ? code : `Mouse${(e as MouseEvent).button}`;
          if (c !== "Escape" && !rebind(listening, c)) return; // reserved: keep waiting
          if (type === "mousedown") boundAt = performance.now();
          listening = null;
          redrawBinds();
          return;
        }
        if (type !== "keydown") return;
        e.preventDefault();
        const n = TABS[tab].rows.length;
        // The press that freed the pointer may also arrive here: it must not close what it opened.
        if (code === "Escape") {
          if (performance.now() - openedAt > 300) toggle(false);
        }
        else if (code === "ArrowUp" || code === "KeyW") select((row + n - 1) % n);
        else if (code === "ArrowDown" || code === "KeyS") select((row + 1) % n);
        else if (code === "ArrowLeft" || code === "KeyA") step(-1);
        else if (code === "ArrowRight" || code === "KeyD") step(1);
        else if (code === "KeyQ") goTab(tab - 1);
        else if (code === "KeyE" || code === "Tab") goTab(tab + 1);
      },
      true,
    );

  setInterval(() => {
    fps.textContent = s.showFps ? `${Math.round(game.fps)} fps · ${game.renderSize}` : "";
  }, 500);
  // While the mouse is captured the browser keeps Escape for itself and only frees the pointer:
  // that, during play, is the call for settings.
  game.input.onLockLost = () => {
    if (!open && (game.state === "fight" || game.state === "explore")) toggle(true);
  };
  apply();
  // On Auto, a machine that still can't keep up at the smallest picture drops to Low for this visit.
  game.onTooSlow = () => {
    if (s.preset !== "auto") return;
    Object.assign(s, PRESETS.low);
    game.applySettings(s);
  };
  return { open: () => toggle(true) };
}
