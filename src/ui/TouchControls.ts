/**
 * On-screen controls for phones and tablets (pointer: coarse or the first real touch).
 * Feeds the same Action API as the keyboard: the floating joystick (it centres itself under the
 * thumb anywhere in the lower left) writes Input.setTouchAxis, the icon buttons press / release real actions (so guard taps keep the anti-mash timing and a
 * held guard / charged cut work), and dragging the open screen feeds Input.addLook for the
 * camera. `?touch=1` forces it on (desktop testing); `?touch=0` disables it.
 */
import type { Action, Input } from "../core/Input";

const LOOK_SCALE = 1.6;

/** Own line icons, drawn on a 48 x 48 grid in the button's text colour. */
const ICONS: Record<Action, string> = {
  // A drawn katana: curved blade, guard, wrapped grip.
  attack: '<path d="M19 29C27 19 34 11 43 5c-3 9-11 18-20 28z" fill="currentColor"/><path d="M14 26l12 12M18 34L8 44"/>',
  // Shield.
  block: '<path d="M24 5l15 5v12c0 11-6.500 17-15 21-8.500-4-15-10-15-21V10z"/><path d="M24 12v23"/>',
  // A dash: speed lines and a double chevron.
  dodge: '<path d="M22 12l12 12-12 12M33 12l12 12-12 12M4 17h13M8 24h15M4 31h13"/>',
  // Leap: rising chevrons over the ground.
  jump: '<path d="M12 22l12-13 12 13M12 33l12-13 12 13M10 42h28"/>',
  // Healing gourd.
  heal: '<path d="M21 5h6v5h-6zM24 10c-5 0-8 3-8 7 0 3 2 4 2 6-4 2-7 6-7 10 0 6 6 10 13 10s13-4 13-10c0-4-3-8-7-10 0-2 2-3 2-6 0-4-3-7-8-7z"/><path d="M18 23h12"/>',
  // Lock-on reticle.
  lock: '<circle cx="24" cy="24" r="13"/><circle cx="24" cy="24" r="3" fill="currentColor"/><path d="M24 4v10M24 34v10M4 24h10M34 24h10"/>',
  // Cursed flame.
  ability1: '<path d="M25 4c2 9 13 14 13 25a14 14 0 0 1-28 0c0-6 3-10 6-13 0 5 2 7 4 8-2-8 1-15 5-20z"/><path d="M24 40c-4 0-6-3-6-6 0-4 4-6 6-10 2 4 6 6 6 10 0 3-2 6-6 6z" fill="currentColor"/>',
  // Firecrackers: a burst.
  ability2: '<path d="M24 3v11M24 34v11M3 24h11M34 24h11M9 9l8 8M31 31l8 8M39 9l-8 8M17 31l-8 8"/><circle cx="24" cy="24" r="4" fill="currentColor"/>',
  // Crow feather.
  ability3: '<path d="M8 42C10 22 22 8 42 5c0 20-14 32-30 31z"/><path d="M6 44l24-25M17 33h11M23 27h11"/>',
};
const icon = (a: Action) =>
  `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[a]}</svg>`;

/**
 * Right-thumb cluster, as action games lay it out: the attack in the corner, the moves on an arc
 * round it, abilities on a wider arc. x / y: centre, in units left of and above the attack's
 * centre; d: diameter in the same units.
 */
const BUTTONS: { a: Action; aria: string; x: number; y: number; d: number }[] = [
  { a: "attack", aria: "Strike (hold for a charged cut)", x: 0, y: 0, d: 21 },
  { a: "block", aria: "Guard (hold, tap on impact to deflect)", x: 21, y: -1, d: 15 },
  { a: "dodge", aria: "Dodge (hold to run)", x: 16, y: 16, d: 15 },
  { a: "jump", aria: "Jump", x: -1, y: 21, d: 14 },
  { a: "ability1", aria: "Cursed blade", x: 36, y: 7, d: 12 },
  { a: "ability2", aria: "Firecrackers", x: 31, y: 23, d: 12 },
  { a: "ability3", aria: "Crow step", x: 18, y: 33, d: 12 },
  { a: "heal", aria: "Drink from the gourd", x: 1, y: 36, d: 12 },
  { a: "lock", aria: "Lock on", x: 37, y: -6, d: 10 },
];

const CSS = /* css */ `
body.touch #playerbar .abil { display: none; }
body.touch #title .keys, body.touch #title .diff .hint { display: none; }
body.touch #settings { padding: 3vh 4vw 2vh; }
body.touch #settings nav { overflow-x: auto; scrollbar-width: none; }
body.touch #settings nav::-webkit-scrollbar { display: none; }
body.touch #settings nav button { flex: 0 0 auto; padding: 10px 12px; font-size: 12px; }
body.touch #settings .row { flex-wrap: wrap; gap: 6px 12px; padding: 8px 10px; min-height: 44px; }
body.touch #settings .val { width: min(100%, 240px); margin-left: auto; }
body.touch #settings .val button { padding: 8px 14px; min-width: 40px; min-height: 40px; }
body.touch #settings footer span { display: none; }
body.touch #settings footer button { padding: 10px 16px; min-height: 40px; }
body.touch #home button { padding: 12px 18px; }
body.touch #scene .skip { display: none; }
body.touch #scene .choice button { padding: 14px 22px; }
body.touch #playerbar { top: calc(env(safe-area-inset-top, 0px) + 12px); bottom: auto; left: calc(env(safe-area-inset-left, 0px) + 4vw); width: min(46vw, 280px); }
body.touch #playerbar .row { bottom: auto; top: 22px; }
body.touch #bossbar { width: min(50vw, 520px); }
@media (orientation: portrait) { body.touch #bossbar { top: calc(env(safe-area-inset-top, 0px) + 92px); bottom: auto; width: 88vw; } }
/* Short landscape screens: above the buttons is mid-screen, over the fighters. Sit top right instead. */
@media (max-height: 520px) and (orientation: landscape) {
  body.touch #bossbar { bottom: auto; top: calc(env(safe-area-inset-top, 0px) + 8px); left: auto; right: calc(env(safe-area-inset-right, 0px) + 12px); transform: none; width: 44vw; }
  body.touch #bossbar .name { height: 30px; }
}
#touch { position: fixed; inset: 0; z-index: 35; display: none; pointer-events: none; color: #f1e8dc; font-family: Georgia, serif; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
body.touch.fighting #touch { display: block; }
#touch .look { position: absolute; inset: 0; pointer-events: auto; touch-action: none; }
#touch { --u: clamp(3.4px, 1vmin, 5.6px); --stick: calc(34 * var(--u)); }
#touch .zone { position: absolute; z-index: 1; left: 0; bottom: 0; width: 42%; height: 68%; pointer-events: auto; touch-action: none; }
#touch .stick { position: absolute; z-index: 2; left: calc(env(safe-area-inset-left, 0px) + 7 * var(--u)); top: calc(100% - env(safe-area-inset-bottom, 0px) - 6 * var(--u) - var(--stick)); width: var(--stick); height: var(--stick); pointer-events: none; opacity: .65; }
#touch .stick.active { opacity: 1; }
#touch .stick .base { position: absolute; inset: 0; border-radius: 50%; background: radial-gradient(circle, rgba(8,8,11,.18) 40%, rgba(8,8,11,.45)); border: 2px solid rgba(236,226,214,.4); box-shadow: 0 2px 14px rgba(0,0,0,.35); }
#touch .stick .base svg { position: absolute; inset: 0; width: 100%; height: 100%; fill: rgba(244,236,224,.6); }
#touch .stick .knob { position: absolute; left: 50%; top: 50%; width: 44%; height: 44%; margin: -22% 0 0 -22%; border-radius: 50%; background: radial-gradient(circle at 40% 35%, rgba(250,244,234,.9), rgba(205,190,170,.65) 65%, rgba(120,104,90,.6)); border: 1px solid rgba(255,250,240,.7); box-shadow: 0 3px 12px rgba(0,0,0,.55); will-change: transform; transition: transform .08s ease-out; }
#touch .stick.active .knob { transition: none; }
#touch .pad { position: absolute; z-index: 2; right: calc(env(safe-area-inset-right, 0px) + 15 * var(--u)); bottom: calc(env(safe-area-inset-bottom, 0px) + 15 * var(--u)); width: 0; height: 0; }
#touch .pad button { appearance: none; -webkit-appearance: none; position: absolute; display: grid; place-items: center; margin: 0; padding: 0; width: calc(var(--d) * var(--u)); height: calc(var(--d) * var(--u)); border-radius: 50%; border: 2px solid rgba(236,226,214,.42); background: radial-gradient(circle at 50% 35%, rgba(52,46,50,.55), rgba(8,8,11,.62)); color: #f4ece0; box-shadow: 0 3px 12px rgba(0,0,0,.4); touch-action: none; pointer-events: auto; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; cursor: pointer; }
#touch .pad button { left: calc((var(--x) * -1 - var(--d) / 2) * var(--u)); top: calc((var(--y) * -1 - var(--d) / 2) * var(--u)); }
#touch .pad svg { width: 60%; height: 60%; filter: drop-shadow(0 1px 2px rgba(0,0,0,.8)); pointer-events: none; }
#touch .pad button[data-a="attack"] { border-color: rgba(255,214,190,.75); background: radial-gradient(circle at 50% 35%, rgba(168,56,40,.72), rgba(58,14,12,.72)); }
#touch .pad button[data-a="ability1"] { color: #d9c8f2; border-color: rgba(150,95,255,.65); }
#touch .pad button[data-a="ability2"] { color: #ffd9b0; border-color: rgba(255,150,70,.65); }
#touch .pad button[data-a="ability3"] { color: #e6e9f0; border-color: rgba(190,205,240,.65); }
#touch .pad button[data-a="heal"] { color: #cdeab8; }
#touch .pad button.on { transform: scale(.9); filter: brightness(1.7); }
#touch .pad button:focus { outline: none; }
/* Recharge: a dark wedge that unwinds, with the seconds left over it. */
#touch .pad .cd { position: absolute; inset: 0; border-radius: 50%; display: none; place-items: center; background: conic-gradient(transparent calc(var(--c) * 1turn), rgba(0,0,0,.72) 0); font: 700 calc(4.2 * var(--u))/1 Georgia, serif; color: #fff; text-shadow: 0 1px 3px #000; pointer-events: none; }
#touch .pad button.cooling .cd { display: grid; }
#touch .pad .count { position: absolute; right: -2px; bottom: -2px; min-width: calc(4.6 * var(--u)); height: calc(4.6 * var(--u)); border-radius: 99px; background: #14110f; border: 1px solid rgba(236,226,214,.6); font: 700 calc(3 * var(--u))/calc(4.4 * var(--u)) Georgia, serif; text-align: center; color: #f4ece0; pointer-events: none; }
#touch .pad button.empty svg { opacity: .3; }
`;

export interface TouchControls {
  readonly root: HTMLDivElement;
  readonly enabled: boolean;
}

function isTouchDevice(): boolean {
  return (
    (typeof matchMedia === "function" && (matchMedia("(pointer: coarse)").matches || matchMedia("(hover: none)").matches)) ||
    (navigator.maxTouchPoints ?? 0) > 0
  );
}

/** What the buttons show besides their icons. */
export interface TouchState {
  /** Per ability button: recharge 0..1 (1 = ready) and the seconds left. */
  abilities: { charge: number; left: number }[];
  gourd: number;
}

export function mountTouchControls(input: Input, state: () => TouchState): TouchControls {
  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.append(style);

  const root = document.createElement("div");
  root.id = "touch";
  root.setAttribute("aria-hidden", "true");
  root.innerHTML =
    '<div class="look"></div><div class="zone"></div>' +
    '<div class="stick"><div class="base"><svg viewBox="0 0 100 100"><path d="M50 5l7 10H43zM50 95l-7-10h14zM5 50l10-7v14zM95 50l-10 7V43z"/></svg><div class="knob"></div></div></div>' +
    '<div class="pad">' +
    BUTTONS.map((b) => {
      const extra = b.a.startsWith("ability") ? '<span class="cd"></span>' : b.a === "heal" ? '<span class="count"></span>' : "";
      return `<button type="button" tabindex="-1" data-a="${b.a}" aria-label="${b.aria}" style="--x:${b.x};--y:${b.y};--d:${b.d}">${icon(b.a)}${extra}</button>`;
    }).join("") +
    "</div>";
  document.body.append(root);

  const look = root.querySelector(".look") as HTMLDivElement;
  const stick = root.querySelector(".stick") as HTMLDivElement;
  const knob = stick.querySelector(".knob") as HTMLDivElement;
  const base = stick.querySelector(".base") as HTMLDivElement;
  const zone = root.querySelector(".zone") as HTMLDivElement;

  const q = new URLSearchParams(location.search);
  const forced = q.get("touch");
  let on = forced === "1" || (forced !== "0" && isTouchDevice());
  const apply = () => document.body.classList.toggle("touch", on);
  apply();

  if (forced !== "0") {
    // Hybrid laptops / tablets that do not advertise a coarse pointer switch on at the first touch.
    window.addEventListener(
      "pointerdown",
      (e) => {
        if (on || (e.pointerType !== "touch" && e.pointerType !== "pen")) return;
        on = true;
        apply();
      },
      { capture: true, passive: true },
    );
  }

  const capture = (el: Element, id: number) => {
    try {
      el.setPointerCapture(id);
    } catch {
      /* synthetic pointer or capture unavailable */
    }
  };

  // ------------------------------------------------------------------ look
  let lookId: number | null = null;
  let lookX = 0;
  let lookY = 0;
  look.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (lookId !== null) return;
    lookId = e.pointerId;
    lookX = e.clientX;
    lookY = e.clientY;
    capture(look, e.pointerId);
  });
  look.addEventListener("pointermove", (e) => {
    if (e.pointerId !== lookId) return;
    e.preventDefault();
    const dx = e.clientX - lookX;
    const dy = e.clientY - lookY;
    lookX = e.clientX;
    lookY = e.clientY;
    if (dx || dy) input.addLook(dx * LOOK_SCALE, dy * LOOK_SCALE);
  });
  const endLook = (e: PointerEvent) => {
    if (e.pointerId !== lookId) return;
    lookId = null;
  };
  look.addEventListener("pointerup", endLook);
  look.addEventListener("pointercancel", endLook);
  look.addEventListener("lostpointercapture", endLook);

  // ------------------------------------------------------------------ stick
  let stickId: number | null = null;
  const setStick = (e: PointerEvent) => {
    const r = base.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const maxR = Math.max(1, r.width * 0.36);
    let ox = e.clientX - cx;
    let oy = e.clientY - cy;
    const len = Math.hypot(ox, oy);
    if (len > maxR) {
      ox *= maxR / len;
      oy *= maxR / len;
    }
    const nx = ox / maxR;
    const ny = oy / maxR;
    if (Math.hypot(nx, ny) < 0.12) input.setTouchAxis(0, 0);
    else input.setTouchAxis(nx, -ny);
    knob.style.transform = `translate(${ox.toFixed(1)}px, ${oy.toFixed(1)}px)`;
  };
  const resetStick = () => {
    stickId = null;
    stick.classList.remove("active");
    knob.style.transform = "translate(0px, 0px)";
    stick.style.left = stick.style.top = "";
    input.setTouchAxis(0, 0);
  };
  // The zone takes the touch; the stick jumps under the thumb (kept on screen) until it lifts.
  zone.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (stickId !== null) return;
    stickId = e.pointerId;
    stick.classList.add("active");
    const half = stick.offsetWidth / 2;
    const clamp = (v: number, max: number) => Math.min(Math.max(v, half + 4), max - half - 4);
    stick.style.left = `${clamp(e.clientX, innerWidth) - half}px`;
    stick.style.top = `${clamp(e.clientY, innerHeight) - half}px`;
    capture(zone, e.pointerId);
    setStick(e);
  });
  zone.addEventListener("pointermove", (e) => {
    if (e.pointerId !== stickId) return;
    e.preventDefault();
    setStick(e);
  });
  const endStick = (e: PointerEvent) => {
    if (e.pointerId !== stickId) return;
    resetStick();
  };
  zone.addEventListener("pointerup", endStick);
  zone.addEventListener("pointercancel", endStick);
  zone.addEventListener("lostpointercapture", endStick);

  // ------------------------------------------------------------------ action buttons
  interface Active {
    el: HTMLButtonElement;
    action: Action;
    src: string;
  }
  const active = new Map<number, Active>();
  const releasePointer = (id: number) => {
    const a = active.get(id);
    if (!a) return;
    active.delete(id);
    a.el.classList.remove("on");
    input.release(a.action, a.src);
  };
  for (const el of root.querySelectorAll<HTMLButtonElement>("button[data-a]")) {
    const action = el.dataset.a as Action;
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.pointerType === "mouse" && e.button !== 0) return;
      releasePointer(e.pointerId);
      const src = `TouchBtn${e.pointerId}`;
      active.set(e.pointerId, { el, action, src });
      el.classList.add("on");
      capture(el, e.pointerId);
      input.press(action, src);
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const)
      el.addEventListener(type, (e) => releasePointer((e as PointerEvent).pointerId));
  }

  const clearAll = () => {
    for (const id of [...active.keys()]) releasePointer(id);
    if (stickId !== null) resetStick();
    lookId = null;
  };
  window.addEventListener("blur", clearAll);
  // Leaving the fight hides the overlay; let go of anything a finger was still holding.
  new MutationObserver(() => {
    if (!document.body.classList.contains("fighting")) clearAll();
  }).observe(document.body, { attributes: true, attributeFilter: ["class"] });

  // Recharge rings and the gourd count, refreshed while the overlay is up.
  const rings = [...root.querySelectorAll<HTMLButtonElement>('button[data-a^="ability"]')];
  const heal = root.querySelector('button[data-a="heal"]') as HTMLButtonElement;
  const count = heal.querySelector(".count") as HTMLSpanElement;
  const refresh = () => {
    requestAnimationFrame(refresh);
    if (!on || !document.body.classList.contains("fighting")) return;
    const s = state();
    rings.forEach((el, i) => {
      const a = s.abilities[i];
      const cooling = a.left > 0;
      el.classList.toggle("cooling", cooling);
      if (!cooling) return;
      const cd = el.querySelector(".cd") as HTMLSpanElement;
      cd.style.setProperty("--c", a.charge.toFixed(3));
      const text = String(Math.ceil(a.left));
      if (cd.textContent !== text) cd.textContent = text;
    });
    heal.classList.toggle("empty", s.gourd <= 0);
    if (count.textContent !== String(s.gourd)) count.textContent = String(s.gourd);
  };
  requestAnimationFrame(refresh);

  return {
    root,
    get enabled() {
      return on;
    },
  };
}
