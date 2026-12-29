/**
 * On-screen controls for phones and tablets (pointer: coarse or the first real touch).
 * Feeds the same Action API as the keyboard: the left stick writes Input.setTouchAxis, the
 * face buttons press / release real actions (so guard taps keep the anti-mash timing and a
 * held guard / charged cut work), and dragging the open screen feeds Input.addLook for the
 * camera. `?touch=1` forces it on (desktop testing); `?touch=0` disables it.
 */
import type { Action, Input } from "../core/Input";

const LOOK_SCALE = 1.6;

const BUTTONS: { a: Action; label: string; aria: string }[] = [
  { a: "dodge", label: "Dodge", aria: "Dodge" },
  { a: "jump", label: "Jump", aria: "Jump" },
  { a: "block", label: "Guard", aria: "Guard (hold, tap on impact to deflect)" },
  { a: "attack", label: "Strike", aria: "Strike (hold for a charged cut)" },
];
const UTIL: { a: Action; label: string; aria: string }[] = [
  { a: "heal", label: "Heal", aria: "Drink from the gourd" },
  { a: "lock", label: "Lock", aria: "Lock on" },
  { a: "ability1", label: "1", aria: "Ability 1" },
  { a: "ability2", label: "2", aria: "Ability 2" },
  { a: "ability3", label: "3", aria: "Ability 3" },
];

const CSS = /* css */ `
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
body.touch #playerbar .abil { bottom: auto; top: 58px; }
body.touch #bossbar { bottom: calc(env(safe-area-inset-bottom, 0px) + clamp(162px, 44vmin, 228px)); width: min(50vw, 520px); }
/* Short landscape screens: above the buttons is mid-screen, over the fighters. Sit top right instead. */
@media (max-height: 520px) and (orientation: landscape) {
  body.touch #bossbar { bottom: auto; top: calc(env(safe-area-inset-top, 0px) + 8px); left: auto; right: calc(env(safe-area-inset-right, 0px) + 12px); transform: none; width: 44vw; }
  body.touch #bossbar .name { height: 30px; }
}
#touch { position: fixed; inset: 0; z-index: 35; display: none; pointer-events: none; color: #f1e8dc; font-family: Georgia, serif; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
body.touch.fighting #touch { display: block; }
#touch .look { position: absolute; inset: 0; pointer-events: auto; touch-action: none; }
#touch .stick { position: absolute; z-index: 2; left: calc(env(safe-area-inset-left, 0px) + 4vmin); bottom: calc(env(safe-area-inset-bottom, 0px) + 4vmin); width: clamp(118px, 30vmin, 170px); height: clamp(118px, 30vmin, 170px); pointer-events: auto; touch-action: none; }
#touch .stick .base { position: absolute; inset: 8%; border-radius: 50%; background: radial-gradient(circle at 50% 45%, rgba(18,16,20,.34), rgba(6,6,9,.38) 68%, rgba(6,6,9,.12)); border: 1px solid rgba(236,226,214,.2); box-shadow: 0 2px 14px rgba(0,0,0,.35); }
#touch .stick .knob { position: absolute; left: 50%; top: 50%; width: 42%; height: 42%; margin: -21% 0 0 -21%; border-radius: 50%; background: radial-gradient(circle at 40% 35%, rgba(244,236,224,.5), rgba(214,200,181,.22) 62%, rgba(140,120,100,.16)); border: 1px solid rgba(244,236,224,.42); box-shadow: 0 2px 10px rgba(0,0,0,.45); will-change: transform; transition: transform .08s ease-out; }
#touch .stick.active .knob { transition: none; }
#touch .util { position: absolute; z-index: 2; right: calc(env(safe-area-inset-right, 0px) + 3vmin); bottom: calc(env(safe-area-inset-bottom, 0px) + 3vmin + 2 * clamp(52px, 13vmin, 76px) + 2 * clamp(5px, 1.4vmin, 9px) + clamp(6px, 1.3vmin, 9px)); display: flex; gap: clamp(4px, 1.2vmin, 7px); align-items: center; pointer-events: none; }
#touch .pad { position: absolute; z-index: 2; right: calc(env(safe-area-inset-right, 0px) + 3vmin); bottom: calc(env(safe-area-inset-bottom, 0px) + 3vmin); display: grid; grid-template-columns: repeat(2, clamp(52px, 13vmin, 76px)); grid-template-rows: repeat(2, clamp(52px, 13vmin, 76px)); gap: clamp(5px, 1.4vmin, 9px); align-items: center; justify-items: center; pointer-events: none; }
#touch .pad button, #touch .util button { appearance: none; -webkit-appearance: none; margin: 0; padding: 0; width: 100%; height: 100%; aspect-ratio: 1; border-radius: 50%; border: 1px solid rgba(236,226,214,.3); background: radial-gradient(circle at 50% 40%, rgba(28,24,28,.42), rgba(8,8,11,.46)); color: #f1e8dc; font: 600 clamp(9px, 2.25vmin, 12px)/1 Georgia, serif; letter-spacing: .07em; text-transform: uppercase; text-shadow: 0 1px 3px rgba(0,0,0,.9); box-shadow: 0 2px 10px rgba(0,0,0,.35); touch-action: none; pointer-events: auto; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; cursor: pointer; }
#touch .util button { width: clamp(40px, 9vmin, 48px); height: clamp(40px, 9vmin, 48px); font-size: clamp(8px, 1.9vmin, 10px); letter-spacing: .04em; }
#touch .pad button[data-a="attack"] { border-color: rgba(236,226,214,.48); background: radial-gradient(circle at 50% 40%, rgba(80,34,28,.46), rgba(14,8,10,.52)); font-size: clamp(10px, 2.6vmin, 14px); }
#touch .pad button[data-a="block"] { border-color: rgba(236,226,214,.4); }
#touch .pad button.on, #touch .util button.on { background: radial-gradient(circle at 50% 40%, rgba(192,38,26,.55), rgba(60,12,10,.55)); border-color: rgba(244,236,224,.75); transform: scale(.94); }
#touch .pad button:focus, #touch .util button:focus { outline: none; }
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

export function mountTouchControls(input: Input): TouchControls {
  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.append(style);

  const root = document.createElement("div");
  root.id = "touch";
  root.setAttribute("aria-hidden", "true");
  root.innerHTML =
    '<div class="look"></div>' +
    '<div class="stick"><div class="base"><div class="knob"></div></div></div>' +
    '<div class="util">' +
    UTIL.map((b) => `<button type="button" tabindex="-1" data-a="${b.a}" aria-label="${b.aria}">${b.label}</button>`).join("") +
    "</div>" +
    '<div class="pad">' +
    BUTTONS.map((b) => `<button type="button" tabindex="-1" data-a="${b.a}" aria-label="${b.aria}">${b.label}</button>`).join("") +
    "</div>";
  document.body.append(root);

  const look = root.querySelector(".look") as HTMLDivElement;
  const stick = root.querySelector(".stick") as HTMLDivElement;
  const knob = stick.querySelector(".knob") as HTMLDivElement;
  const base = stick.querySelector(".base") as HTMLDivElement;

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
    const maxR = Math.max(1, r.width * 0.38);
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
    input.setTouchAxis(0, 0);
  };
  stick.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (stickId !== null) return;
    stickId = e.pointerId;
    stick.classList.add("active");
    capture(stick, e.pointerId);
    setStick(e);
  });
  stick.addEventListener("pointermove", (e) => {
    if (e.pointerId !== stickId) return;
    e.preventDefault();
    setStick(e);
  });
  const endStick = (e: PointerEvent) => {
    if (e.pointerId !== stickId) return;
    resetStick();
  };
  stick.addEventListener("pointerup", endStick);
  stick.addEventListener("pointercancel", endStick);
  stick.addEventListener("lostpointercapture", endStick);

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

  return {
    root,
    get enabled() {
      return on;
    },
  };
}
