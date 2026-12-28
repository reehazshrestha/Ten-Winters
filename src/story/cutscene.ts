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
#scene .who{font-size:13px;letter-spacing:.3em;color:#c8955c;margin-bottom:6px}
#scene .text{font-size:clamp(17px,2.5vw,27px);line-height:1.35;text-shadow:0 2px 8px #000,0 0 16px #000}
#scene .skip{position:absolute;right:3vw;bottom:2.2vh;font-size:12px;letter-spacing:.14em;color:#bdb3a6;opacity:.6;text-align:right}
#scene .skip i{display:block;height:2px;width:0%;margin-top:4px;margin-left:auto;background:#c0261a}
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
  }

  get active(): boolean {
    return this.playing;
  }

  /** Play every shot of the given scenes in order, then call done. */
  play(sceneIds: string[], done: () => void): void {
    const shots = shotsForScenes(sceneIds);
    if (!shots.length) {
      done();
      return;
    }
    this.shots = shots;
    this.done = done;
    this.playing = true;
    this.shotI = -1;
    this.skipHeld = false;
    this.skipT = 0;
    this.skipFill.style.width = "0%";
    this.game.beginCutscene();
    this.game.onCutsceneTick = (dt) => this.tick(dt);
    this.game.audio.cutscene(true);
    this.root.classList.add("open");
    this.nextLine(false);
  }

  /** Space / Enter held state while a scene is on screen. */
  setSkipHeld(held: boolean): void {
    if (!this.playing) return;
    this.skipHeld = held;
    if (!held) {
      this.skipT = 0;
      this.skipFill.style.width = "0%";
    }
  }

  private tick(dt: number): void {
    if (!this.playing) return;
    if (this.skipHeld) {
      this.skipT += dt;
      this.skipFill.style.width = `${Math.min(100, (this.skipT / SKIP_HOLD) * 100)}%`;
      if (this.skipT >= SKIP_HOLD) {
        this.finish(true);
        return;
      }
    }
    this.t += dt;
    this.shotT += dt;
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
      this.finish(false);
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

  private finish(skipped: boolean): void {
    void skipped;
    if (!this.playing) return;
    this.playing = false;
    this.phase = "idle";
    this.shot = null;
    this.voiceToken++;
    this.skipHeld = false;
    this.skipT = 0;
    this.skipFill.style.width = "0%";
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
