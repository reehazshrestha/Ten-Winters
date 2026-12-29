/**
 * Data-driven cutscene player (docs/03-CUTSCENES.md): plays shot lists from shots.ts over the
 * live rooftop, staging actors and the camera, showing letterboxed subtitles, and holding Space
 * or Enter for 0.6 s to skip. All timing advances in the game's fixed step, so pausing the game
 * pauses the cutscene; voice lines are ducked/played through GameAudio when a recording exists
 * and fall back to a reading-time estimate when it does not.
 */
import type { Game } from "../game/Game";
import dialogue from "./dialogue.json";
import { shotsForScenes, type ShotSpec } from "./shots";

interface LineData {
  id: string;
  speaker: string;
  text: string;
  direction?: string;
  scene: string;
}

const LINES = new Map<string, LineData>((dialogue as LineData[]).map((l) => [l.id, l]));
const SKIP_HOLD = 0.6;
const LINE_GAP = 0.2;

export interface ChoiceOption {
  id: string;
  label: string;
}

export interface PlayOptions {
  /** Mid-fight scene: keep combat state and vitals; the caller resumes the fight. */
  soft?: boolean;
  /** After the last shot, hold the frame and ask the player to pick one of these. */
  choice?: { options: ChoiceOption[]; onPick: (id: string) => void };
}

/** Reading-time estimate when no voice file is present (seconds). */
function estimate(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1.0, 0.55 + words / 2.6);
}

const CSS = `
#scene{position:fixed;inset:0;z-index:40;display:none;color:#ece2d6;font-family:Georgia,serif;pointer-events:none}
#scene.open{display:block}
#scene .bar{position:absolute;left:0;right:0;height:0;background:#000;transition:height .45s ease}
#scene .bar.top{top:0}
#scene .bar.bottom{bottom:0}
#scene.open .bar{height:11%}
#scene .black{position:absolute;inset:0;background:#000;opacity:0;transition:opacity .3s}
#scene .black.on{opacity:1}
#scene .titlecard{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:clamp(42px,9vw,110px);letter-spacing:.35em;color:#f4ece0;text-shadow:0 0 34px #000,0 3px 10px #000;opacity:0;transition:opacity .8s ease}
#scene .titlecard.on{opacity:1}
#scene .sub{position:absolute;left:50%;bottom:4.5vh;transform:translateX(-50%);width:min(780px,84vw);text-align:center}
#scene .sub.empty{visibility:hidden}
#scene .who{font-size:14px;letter-spacing:.3em;color:#f0b470;margin-bottom:6px;text-shadow:0 1px 3px #000,0 0 8px #000,0 0 14px #000}
#scene .text{font-size:clamp(17px,2.5vw,27px);line-height:1.35;text-shadow:0 2px 8px #000,0 0 16px #000}
#scene .skip{position:absolute;right:3vw;bottom:2.2vh;font-size:12px;letter-spacing:.14em;color:#bdb3a6;opacity:.6;text-align:right}
#scene .skip i{display:block;height:2px;width:0%;margin-top:4px;margin-left:auto;background:#c0261a}
#scene .choice{position:absolute;left:50%;bottom:15vh;transform:translateX(-50%);display:none;gap:2.4vw;pointer-events:auto}
#scene .choice.on{display:flex}
#scene .choice button{min-width:min(190px,36vw);padding:12px 26px;background:rgba(8,8,10,.55);border:0;border-bottom:2px solid transparent;color:#cfc5b8;font:clamp(17px,2.4vw,25px) Georgia,serif;letter-spacing:.28em;text-transform:uppercase;text-shadow:0 2px 6px #000;cursor:pointer;transition:color .15s,background .15s,border-color .15s}
#scene .choice button.on{color:#fff;border-bottom-color:#c0261a;background:rgba(120,20,14,.45)}
`;

export class CutscenePlayer {
  private readonly root: HTMLDivElement;
  private readonly blackEl: HTMLDivElement;
  private readonly titleEl: HTMLDivElement;
  private readonly subEl: HTMLDivElement;
  private readonly whoEl: HTMLDivElement;
  private readonly textEl: HTMLDivElement;
  private readonly skipEl: HTMLDivElement;
  private readonly skipFill: HTMLElement;
  private readonly choiceEl: HTMLDivElement;

  private playing = false;
  private shots: ShotSpec[] = [];
  private shotI = 0;
  private shot: ShotSpec | null = null;
  private lineI = 0;
  private phase: "line" | "gap" | "hold" | "dur" | "idle" = "idle";
  private t = 0;
  private shotT = 0;
  private lineDur = 1;
  private holdFor = 0.4;
  private voiceToken = 0;
  private skipHeld = false;
  private skipT = 0;
  private done: (() => void) | null = null;
  private choiceSpec: { options: ChoiceOption[]; onPick: (id: string) => void } | null = null;
  private choosing = false;
  private pick = 0;

  constructor(private readonly game: Game) {
    const style = document.createElement("style");
    style.textContent = CSS;
    document.head.append(style);
    const el = document.createElement("div");
    el.id = "scene";
    el.innerHTML =
      '<div class="bar top"></div><div class="bar bottom"></div><div class="black"></div>' +
      '<div class="titlecard"></div>' +
      '<div class="sub empty"><div class="who"></div><div class="text"></div></div>' +
      '<div class="choice"></div>' +
      '<div class="skip">Hold Space / Enter to skip<i></i></div>';
    document.body.append(el);
    this.root = el;
    this.blackEl = el.querySelector(".black") as HTMLDivElement;
    this.titleEl = el.querySelector(".titlecard") as HTMLDivElement;
    this.subEl = el.querySelector(".sub") as HTMLDivElement;
    this.whoEl = el.querySelector(".who") as HTMLDivElement;
    this.textEl = el.querySelector(".text") as HTMLDivElement;
    this.skipEl = el.querySelector(".skip") as HTMLDivElement;
    this.skipFill = this.skipEl.querySelector("i") as HTMLElement;
    this.choiceEl = el.querySelector(".choice") as HTMLDivElement;
    this.choiceEl.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("button");
      if (b) this.pickChoice(b.dataset.id);
    });
  }

  get active(): boolean {
    return this.playing;
  }

  /** The cutscene is holding its last frame and waiting for a choice button. */
  get asking(): boolean {
    return this.choosing;
  }

  /** Play every shot of the given scenes in order, then call done (or offer a choice). */
  play(sceneIds: string[], done: () => void, options: PlayOptions = {}): void {
    const shots = shotsForScenes(sceneIds);
    if (!shots.length && !options.choice) {
      done();
      return;
    }
    this.shots = shots;
    this.done = done;
    this.choiceSpec = options.choice ?? null;
    this.choosing = false;
    this.playing = true;
    this.shotI = -1;
    this.skipHeld = false;
    this.skipT = 0;
    this.skipFill.style.width = "0%";
    this.choiceEl.classList.remove("on");
    this.choiceEl.innerHTML = "";
    this.game.beginCutscene(!options.soft);
    this.game.onCutsceneTick = (dt) => this.tick(dt);
    this.game.audio.cutscene(true);
    this.root.classList.add("open");
    if (shots.length) this.nextLine(false);
    else this.showChoice();
  }

  /** Space / Enter held state while a scene is on screen (ignored while asking). */
  setSkipHeld(held: boolean): void {
    if (!this.playing || this.choosing) return;
    this.skipHeld = held;
    if (!held) {
      this.skipT = 0;
      this.skipFill.style.width = "0%";
    }
  }

  /** Keyboard choice: ArrowLeft/Up = -1, ArrowRight/Down = +1. */
  moveChoice(dir: number): void {
    if (!this.choosing || !this.choiceSpec) return;
    const n = this.choiceSpec.options.length;
    const next = (this.pick + dir + n) % n;
    if (next === this.pick) return;
    this.pick = next;
    this.paintChoice();
    this.game.audio.uiSelect();
  }

  /** Keyboard choice: Enter / Space picks the highlighted button. */
  confirmChoice(): void {
    if (!this.choosing || !this.choiceSpec) return;
    this.pickChoice(this.choiceSpec.options[this.pick]?.id);
  }

  private tick(dt: number): void {
    if (!this.playing) return;
    if (this.choosing || this.phase === "idle") return;
    if (this.skipHeld) {
      this.skipT += dt;
      this.skipFill.style.width = `${Math.min(100, (this.skipT / SKIP_HOLD) * 100)}%`;
      if (this.skipT >= SKIP_HOLD) {
        this.complete(true);
        return;
      }
    }
    this.t += dt;
    this.shotT += dt;
    if (this.shot) this.game.moveCutscene(this.shot, this.shotT, this.shot.dur ?? 2);
    if (this.phase === "line") {
      if (this.t >= this.lineDur) {
        const ids = this.shot?.lines ?? [];
        this.lineI++;
        if (this.lineI < ids.length) {
          // A small breath between lines in the same shot.
          this.phase = "gap";
          this.t = 0;
        } else {
          this.clearSub();
          this.phase = "hold";
          this.t = 0;
          this.holdFor = this.shot?.hold ?? 0.4;
        }
        return;
      }
    } else if (this.phase === "gap") {
      if (this.t >= LINE_GAP) this.startLine();
    } else if (this.phase === "hold") {
      if (this.t >= this.holdFor && this.shotT >= (this.shot?.dur ?? 0)) this.nextLine(false);
    } else if (this.phase === "dur") {
      if (this.shotT >= (this.shot?.dur ?? 2)) this.nextLine(false);
    }
  }

  private nextLine(skipped: boolean): void {
    void skipped;
    this.shotI++;
    if (this.shotI >= this.shots.length) {
      this.complete(false);
      return;
    }
    this.shot = this.shots[this.shotI];
    const s = this.shot;
    this.shotT = 0;
    this.t = 0;
    this.lineI = 0;
    this.voiceToken++;
    this.game.audio.stopLine();
    this.blackEl.classList.toggle("on", !!s.black);
    if (s.titleCard) {
      this.titleEl.textContent = s.titleCard;
      this.titleEl.classList.add("on");
    } else {
      this.titleEl.classList.remove("on");
    }
    this.clearSub();
    // Camera push length: the estimated full shot length (voice durations can extend it later).
    const lineSum = (s.lines ?? []).reduce((a, id) => a + estimate(LINES.get(id)?.text ?? ""), 0);
    const gapSum = Math.max(0, (s.lines?.length ?? 0) - 1) * LINE_GAP;
    const camDur = Math.max(0.4, s.lines?.length ? lineSum + gapSum + (s.hold ?? 0.4) : s.dur ?? 2);
    this.game.stageCutsceneShot(s, camDur);
    if (s.lines?.length) {
      this.startLine();
    } else {
      this.phase = "dur";
    }
  }

  private startLine(): void {
    const s = this.shot;
    const id = s?.lines?.[this.lineI];
    if (!id) return;
    const data = LINES.get(id);
    this.phase = "line";
    this.t = 0;
    const tt = data?.text ?? "";
    this.lineDur = estimate(tt);
    this.syncWhoText(data);
    const tok = ++this.voiceToken;
    this.game.audio.sayLine(id, (dur) => {
      if (this.playing && tok === this.voiceToken && this.phase === "line" && dur > 0) {
        this.lineDur = Math.max(0.5, dur);
      }
    });
  }

  private syncWhoText(data: LineData | undefined): void {
    this.subEl.classList.toggle("empty", !data);
    if (!data) return;
    this.whoEl.textContent = data.speaker;
    this.textEl.textContent = data.text;
  }

  private clearSub(): void {
    this.subEl.classList.add("empty");
    this.whoEl.textContent = "";
    this.textEl.textContent = "";
  }

  /** Scene finished: offer the choice on the held frame, or finish the cutscene. */
  private complete(skipped: boolean): void {
    if (this.choiceSpec) this.showChoice();
    else this.finish(skipped);
  }

  /** Hold the last frame and show the choice buttons. */
  private showChoice(): void {
    const spec = this.choiceSpec;
    if (!spec) {
      this.finish(false);
      return;
    }
    this.choosing = true;
    this.phase = "idle";
    this.voiceToken++;
    this.skipHeld = false;
    this.skipT = 0;
    this.skipFill.style.width = "0%";
    this.game.audio.stopLine();
    this.clearSub();
    this.blackEl.classList.remove("on");
    this.titleEl.classList.remove("on");
    this.skipEl.style.visibility = "hidden";
    this.pick = 0;
    this.choiceEl.innerHTML = spec.options.map((o) => `<button data-id="${o.id}">${o.label}</button>`).join("");
    this.choiceEl.classList.add("on");
    this.paintChoice();
  }

  private paintChoice(): void {
    [...this.choiceEl.children].forEach((el, i) => el.classList.toggle("on", i === this.pick));
  }

  private pickChoice(id: string | undefined): void {
    const spec = this.choiceSpec;
    if (!this.choosing || !spec || !id) return;
    this.choiceSpec = null;
    this.choosing = false;
    this.choiceEl.classList.remove("on");
    this.choiceEl.innerHTML = "";
    this.game.audio.uiStart();
    this.finish(false);
    spec.onPick(id);
  }

  private finish(skipped: boolean): void {
    void skipped;
    if (!this.playing) return;
    this.playing = false;
    this.choosing = false;
    this.choiceSpec = null;
    this.phase = "idle";
    this.shot = null;
    this.voiceToken++;
    this.skipHeld = false;
    this.skipT = 0;
    this.skipFill.style.width = "0%";
    this.skipEl.style.visibility = "";
    this.choiceEl.classList.remove("on");
    this.choiceEl.innerHTML = "";
    this.game.audio.stopLine();
    this.game.audio.setDuck(1);
    this.game.audio.cutscene(false);
    this.root.classList.remove("open");
    this.blackEl.classList.remove("on");
    this.titleEl.classList.remove("on");
    this.clearSub();
    this.game.onCutsceneTick = null;
    this.game.endCutscene();
    const cb = this.done;
    this.done = null;
    cb?.();
  }
}
