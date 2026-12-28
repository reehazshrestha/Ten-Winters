/**
 * Mode menu (Story / Duel) and the story chain: directed cutscenes (CutscenePlayer) over the live
 * rooftop, then three fights. Story save/state machine lives here; shot data is in shots.ts.
 */
import type { Game } from "../game/Game";
import { CutscenePlayer } from "./cutscene";
import { JINPACHI, KAGEMARU, MASATORA, type BossProfile } from "./profiles";

const CHAPTERS: { before: string[]; boss: BossProfile; after: string[] }[] = [
  { before: ["C00", "C01"], boss: JINPACHI, after: ["C02"] },
  { before: ["C03"], boss: KAGEMARU, after: ["C04"] },
  { before: ["C05"], boss: MASATORA, after: ["C07"] },
];
const KEY = "ten-winters.chapter";

const CSS = `
#home{position:fixed;left:6vw;bottom:8vh;z-index:40;display:none;flex-direction:column;align-items:flex-start;gap:4px;font-family:Georgia,serif}
#home.open{display:flex;animation:homeIn 1.2s ease .8s both}
@keyframes homeIn{from{opacity:0;transform:translateX(-20px)}}
#home button{min-width:260px;text-align:left;background:none;border:0;border-left:3px solid transparent;padding:8px 18px;color:#cfc5b8;font:clamp(17px,2.9vh,24px) Georgia,serif;letter-spacing:.22em;text-transform:uppercase;text-shadow:0 2px 6px #000,0 0 14px #000;cursor:pointer;transition:padding .2s}
#home button small{display:block;font-size:12px;letter-spacing:.05em;text-transform:none;color:#a89f93;visibility:hidden}
#home button.on{color:#fff;border-left-color:#c0261a;padding-left:28px;background:linear-gradient(90deg,rgba(192,38,26,.45),rgba(192,38,26,0))}
#home button.on small{visibility:visible}
body.home #title .press.begin{display:none}
`;

export function mountStory(game: Game, settings: { open(): void }): void {
  const style = document.createElement("style");
  style.textContent = CSS;
  const menu = document.createElement("div");
  menu.id = "home";
  document.head.append(style);
  document.body.append(menu);

  const cutscene = new CutscenePlayer(game);

  const saved = () => {
    const n = Number(localStorage.getItem(KEY));
    return Number.isInteger(n) && n > 0 && n < CHAPTERS.length ? n : 0;
  };

  let chapter = -1; // -1 = not in the story

  /** Play the given scenes, then continue. */
  const play = (ids: string[], done: () => void) => {
    hideMenu();
    cutscene.play(ids, done);
  };

  const startChapter = (n: number) => {
    chapter = n;
    localStorage.setItem(KEY, String(n));
    play(CHAPTERS[n].before, () => game.beginStoryFight(CHAPTERS[n].boss));
  };

  let pick = 0;
  const buttons = () => [...menu.querySelectorAll("button")];
  const highlight = (i: number) => {
    const all = buttons();
    const next = (i + all.length) % all.length;
    if (next !== pick) game.audio.uiSelect();
    pick = next;
    all.forEach((el, n) => el.classList.toggle("on", n === pick));
  };
  const hideMenu = () => {
    menu.classList.remove("open");
    document.body.classList.remove("home");
  };
  const showMenu = () => {
    chapter = -1;
    game.showHome();
    const n = saved();
    const item = (a: string, name: string, about: string) => `<button data-a="${a}">${name}<small>${about}</small></button>`;
    menu.innerHTML =
      (n ? item("continue", "Continue", `Story, chapter ${n + 1}`) : "") +
      item("story", "Story Mode", "Three bosses, one gate") +
      item("duel", "Duel Mode", "Face the general") +
      item("settings", "Settings", "Graphics, sound, controls");
    menu.classList.add("open");
    document.body.classList.add("home");
    highlight(0);
  };

  const choose = (a: string | undefined) => {
    if (!a || !window.__duel.ready) return;
    game.audio.start(); // the menu swallows the keys that would otherwise start sound
    if (a === "settings") return settings.open();
    hideMenu();
    if (a === "duel") game.startDuel();
    else startChapter(a === "continue" ? saved() : 0);
  };
  menu.addEventListener("click", (e) => choose((e.target as HTMLElement).closest("button")?.dataset.a));
  menu.addEventListener("mouseover", (e) => {
    const b = (e.target as HTMLElement).closest("button");
    if (b) highlight(buttons().indexOf(b));
  });

  window.addEventListener("blur", () => cutscene.setSkipHeld(false));

  // Capture phase. In a cutscene the game sees nothing; the skip keys are tracked here. On the
  // home screen only the menu keys are taken, so A / D and 1-3 still choose the difficulty.
  for (const type of ["keydown", "keyup", "mousedown", "mouseup"] as const)
    window.addEventListener(
      type,
      (e) => {
        const k = e as KeyboardEvent;
        if (cutscene.active) {
          e.stopPropagation();
          if (type === "keydown" || type === "keyup") {
            if (k.code === "Space" || k.code === "Enter") {
              e.preventDefault();
              cutscene.setSkipHeld(type === "keydown");
            }
          }
        } else if (type === "keydown" && menu.classList.contains("open")) {
          const by = k.code === "ArrowUp" || k.code === "KeyW" ? -1 : k.code === "ArrowDown" || k.code === "KeyS" ? 1 : 0;
          const go = k.code === "Enter" || k.code === "Space";
          if (!by && !go) return;
          e.preventDefault();
          e.stopPropagation();
          if (by) highlight(pick + by);
          else if (!k.repeat) choose(buttons()[pick]?.dataset.a);
        }
      },
      true,
    );

  game.onStoryVictory = () => {
    if (chapter < 0) return false;
    const n = chapter;
    play(CHAPTERS[n].after, () => {
      if (n + 1 < CHAPTERS.length) return startChapter(n + 1);
      localStorage.removeItem(KEY);
      showMenu();
    });
    return true;
  };
  game.onLeaveFight = showMenu;
  // `?duel` opens straight on the duel title (the test tools use it).
  if (!new URLSearchParams(location.search).has("duel")) showMenu();
}
