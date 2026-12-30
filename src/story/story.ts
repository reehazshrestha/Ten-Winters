/**
 * Mode menu (Story / Duel), the story state machine and its save (localStorage, versioned),
 * and the cutscene/fight order from docs/01-STORY.md:
 *   C00 C01 → Jinpachi → C02 → C03 → Kagemaru → C04 → C05 → Masatora (C06 between phases,
 *   C07 choice: SPARE → C08A, END → finisher → C08B).
 * Seen scenes are remembered and skipped on replay; progress saves after each boss and clears
 * at the ending. Shot data is in shots.ts, playback in cutscene.ts.
 */
import type { Game } from "../game/Game";
import { CutscenePlayer, type ChoiceOption } from "./cutscene";
import { JINPACHI, KAGEMARU, MASATORA, type BossProfile } from "./profiles";

interface Chapter {
  before: string[];
  boss: BossProfile;
  /** Scenes after the boss is beaten (absent for the final chapter, handled by the choice). */
  after?: string[];
}

const CHAPTERS: Chapter[] = [
  { before: ["C00", "C01"], boss: JINPACHI, after: ["C02"] },
  { before: ["C03"], boss: KAGEMARU, after: ["C04"] },
  { before: ["C05"], boss: MASATORA },
];

const SCENE_IDS = ["C00D", "C00", "C01", "C02", "C03", "C04", "C05", "C06", "C07", "C08A", "C08K", "C08B"];
const KNOWN_SCENES = new Set(SCENE_IDS);
const SAVE_KEY = "ten-winters.story";
const LEGACY_KEY = "ten-winters.chapter";
const SAVE_VERSION = 1;

interface SaveData {
  version: number;
  chapter: number;
  seen: string[];
}

/** Read and validate the save (versioned JSON; falls back to the old chapter number once). */
function readSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw !== null) {
      const o = JSON.parse(raw) as Partial<SaveData> | null;
      if (
        !o ||
        o.version !== SAVE_VERSION ||
        !Number.isInteger(o.chapter) ||
        (o.chapter as number) < 0 ||
        (o.chapter as number) >= CHAPTERS.length ||
        !Array.isArray(o.seen)
      )
        return null;
      const seen = o.seen.filter((s): s is string => typeof s === "string" && KNOWN_SCENES.has(s));
      return { version: SAVE_VERSION, chapter: o.chapter as number, seen };
    }
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy !== null) {
      const n = Number(legacy);
      if (Number.isInteger(n) && n >= 0 && n < CHAPTERS.length) {
        return { version: SAVE_VERSION, chapter: n, seen: [] };
      }
    }
  } catch {
    /* storage blocked or corrupt: start fresh */
  }
  return null;
}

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

  let chapter = -1; // -1 = not in the story
  let seen = new Set<string>();

  const persist = () => {
    if (chapter < 0) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, chapter, seen: [...seen] } satisfies SaveData));
      localStorage.removeItem(LEGACY_KEY);
    } catch {
      /* storage unavailable: play continues without saving */
    }
  };

  const clearSave = () => {
    try {
      localStorage.removeItem(SAVE_KEY);
      localStorage.removeItem(LEGACY_KEY);
    } catch {
      /* ignore */
    }
  };

  const markSeen = (ids: string[]) => {
    for (const id of ids) seen.add(id);
    persist();
  };

  /** Play the unseen scenes among ids, marking them seen when done, then continue. */
  const play = (ids: string[], done: () => void, opts: Parameters<CutscenePlayer["play"]>[2] = {}) => {
    hideMenu();
    const todo = ids.filter((id) => !seen.has(id));
    if (!todo.length && !opts.choice) {
      done();
      return;
    }
    cutscene.play(todo, () => {
      markSeen(todo);
      done();
    }, opts);
  };

  /** The narrator, then the walk up, then the face-to-face, then the duel. */
  const startChapter = (n: number) => {
    chapter = n;
    persist();
    const { before, boss } = CHAPTERS[n];
    const meet = before.filter((id) => id !== "C00");
    play(before.filter((id) => id === "C00"), () => {
      game.startExplore(boss, () => play(meet, () => game.beginStoryFight(boss)), n > 0 ? CHAPTERS[n - 1].boss : null);
    });
  };

  /** The final choice after Masatora's second deathblow (C07): SPARE → C08A, END → finisher → C08B. */
  const startFinalChoice = () => {
    const options: ChoiceOption[] = [
      { id: "spare", label: "Spare" },
      { id: "end", label: "End" },
    ];
    const run = () =>
      play(["C07"], () => {}, {
        soft: true, // the fight stays as it is, for the finisher that may follow
        choice: {
          options,
          onPick: (id) => {
            if (id === "spare") {
              play(["C08A"], finishStory);
            } else {
              // END: he says his last words on his knees, then the finisher; C08B follows.
              play(["C08K"], () => game.startFinisher(), { soft: true });
            }
          },
        },
      });
    run();
  };

  const finishStory = () => {
    chapter = -1;
    seen = new Set<string>();
    clearSave();
    showMenu();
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
    hideMenu();
    game.showHome();
    const save = readSave();
    const item = (a: string, name: string, about: string) => `<button data-a="${a}">${name}<small>${about}</small></button>`;
    menu.innerHTML =
      (save ? item("continue", "Continue", `Chapter ${save.chapter + 1} of ${CHAPTERS.length}`) : "") +
      item("story", "Story Mode", "Three bosses, one gate") +
      item("duel", "Duel Mode", "Face the general") +
      item("settings", "Settings", "Graphics, sound, controls");
    menu.classList.add("open");
    document.body.classList.add("home");
    pick = 0;
    highlight(0);
  };

  const choose = (a: string | undefined) => {
    if (!a || !window.__duel.ready) return;
    game.audio.start(); // the menu swallows the keys that would otherwise start sound
    if (a === "settings") return settings.open();
    hideMenu();
    if (a === "duel") {
      chapter = -1;
      game.startDuel();
    } else if (a === "continue") {
      const save = readSave();
      if (!save) {
        seen = new Set<string>();
        startChapter(0);
      } else {
        seen = new Set<string>(save.seen);
        startChapter(save.chapter);
      }
    } else {
      // New story: fresh seen set.
      seen = new Set<string>();
      startChapter(0);
    }
  };
  menu.addEventListener("click", (e) => choose((e.target as HTMLElement).closest("button")?.dataset.a));
  menu.addEventListener("mouseover", (e) => {
    const b = (e.target as HTMLElement).closest("button");
    if (b) highlight(buttons().indexOf(b));
  });

  window.addEventListener("blur", () => cutscene.setSkipHeld(false));

  // Capture phase. In a cutscene the game sees nothing; the skip keys are tracked here (and the
  // choice buttons take the arrows + Enter/Space). On the home screen only the menu keys are
  // taken, so A / D and 1-3 still choose the difficulty.
  for (const type of ["keydown", "keyup", "mousedown", "mouseup"] as const)
    window.addEventListener(
      type,
      (e) => {
        const k = e as KeyboardEvent;
        if (cutscene.active) {
          e.stopPropagation();
          if (cutscene.asking) {
            if (type === "keydown") {
              const left = k.code === "ArrowLeft" || k.code === "ArrowUp" || k.code === "KeyA";
              const right = k.code === "ArrowRight" || k.code === "ArrowDown" || k.code === "KeyD";
              const ok = k.code === "Enter" || k.code === "Space";
              if (!left && !right && !ok) return;
              e.preventDefault();
              if (left) cutscene.moveChoice(-1);
              else if (right) cutscene.moveChoice(1);
              else if (!k.repeat) cutscene.confirmChoice();
            }
          } else if (type === "keydown" || type === "keyup") {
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

  // C06: Masatora's phase-change scene after the first deathblow. A soft cutscene keeps the
  // fight's vitals; resumeSecondPhase() puts him into phase 2 with one marker left.
  game.onDeathblowEnd = () => {
    if (chapter !== 2) return false;
    const resume = () => game.resumeSecondPhase();
    if (seen.has("C06")) {
      resume();
      return true;
    }
    play(["C06"], resume, { soft: true });
    return true;
  };

  // C07: the second deathblow opens the choice instead of the automatic finisher.
  game.onFinalBlow = () => {
    if (chapter !== 2) return false;
    game.bowDown(startFinalChoice);
    return true;
  };

  // Bosses who speak afterwards stay on a knee. The last one only reaches the finisher if Ren chose End.
  game.sparesBoss = () => chapter >= 0 && chapter < CHAPTERS.length - 1;

  game.onStoryVictory = () => {
    if (chapter < 0) return false;
    const n = chapter;
    if (n === CHAPTERS.length - 1) {
      // END of the final fight: the finisher played; now C08B and back to the title.
      play(["C08B"], finishStory);
      return true;
    }
    // Boss beaten: progress is saved straight away (the next chapter).
    chapter = n + 1;
    persist();
    const next = CHAPTERS[n + 1];
    play(CHAPTERS[n].after ?? [], () => {
      hideMenu();
      // Say where the road starts from: the cutscene has cleared who was last fought.
      game.startExplore(next.boss, () => play(next.before, () => game.beginStoryFight(next.boss)), CHAPTERS[n].boss);
    });
    return true;
  };
  game.onLeaveFight = showMenu;
  // `?duel` opens straight on the duel title (the test tools use it).
  if (!new URLSearchParams(location.search).has("duel")) showMenu();
}
