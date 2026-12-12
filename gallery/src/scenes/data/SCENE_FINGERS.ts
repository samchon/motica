import { AutoMovieArchetypeFrame } from "@automovie/archetypes";
import type { IAutoMovieMotionFrameTargetSite, IAutoMovieMotionHumanPlay, IAutoMovieVector3 } from "@automovie/interface";
import type { AutoMovieMotionHumanFingerActs } from "@automovie/motions";

import { ArchetypeRegistry } from "../../archetypes/ArchetypeRegistry";
import type { IScene } from "../structures/IScene";
import { SceneBuild } from "./SceneBuild";

const { act, object, person, scene, seat } = SceneBuild;
const IDENTITY = { x: 0, y: 0, z: 0, w: 1 } as const;

/** Match the counter, paper and keys to the actual stock supports. */
const BAR_TOP = ArchetypeRegistry.build("createTable", { kind: "bar" }).affordance("top").frame.translation.y;
const PIANO = ArchetypeRegistry.build("createUprightPiano", {});
const PIANO_Z = 0.38 + PIANO.affordance("keybed").frame.translation.z;
const PAPER = { type: "site", entity: "paper", site: "face" } as const;
const READY: IAutoMovieVector3 = { x: -0.035, y: 0.025, z: 0.025 };
const SCREEN = { type: "site", entity: "phone", site: "screen" } as const satisfies IAutoMovieMotionFrameTargetSite;

/** A short two-note pattern on the stock guitar's third and second strings. */
const GUITAR: IAutoMovieMotionHumanPlay = {
  instrument: {
    type: "fretted", prop: "guitar", frets: 20, stop: "left", sound: "strum",
    strings: [64, 59, 55, 50, 45, 40].map((pitch, index) => ({ site: `string${index + 1}`, pitch })),
  },
  support: { type: "lap", side: "left", site: "lap" },
  strums: [{ time: 0.8, start: 0.7, end: 1.05 }],
  notes: [
    { pitch: 59, time: 0.8, duration: 0.42, fretTiming: { site: "string3", stop: 0.58, sound: 0.8 } },
    { pitch: 64, time: 0.8, duration: 0.42, fretTiming: { site: "string2", stop: 0.58, sound: 0.86 } },
  ],
};

/** One right-thumb key and lift relative to the screen in the left hand. */
function tap(x: number, z: number): AutoMovieMotionHumanFingerActs.IThumbTap {
  return {
    side: "right",
    key: { type: "offset", of: SCREEN, transform: { position: { x, y: 0, z }, rotation: IDENTITY } },
    hover: { type: "offset", of: SCREEN, transform: { position: { x, y: 0.012, z }, rotation: IDENTITY } },
    approach: 0.28, dwell: 0.09, lift: 0.15,
  };
}

/** Hand contact on actual keys, strings, a pen and a held screen. */
export const SCENE_FINGERS: IScene = scene(
  {
    id: "fingers",
    title: "Fingers at work",
    summary: "A typist enters a note, a pianist and a guitarist play a phrase, and a writer turns her pen after writing and taps a reply on her phone.",
    setting: "work",
    roles: { typ: "typist", pia: "pianist", gui: "guitarist", wri: "writer" },
    needs: [],
  },
  "fingers",
  [
    person("typ", "f1", -3, 0, 0, [
      act("typeText", { keyboard: "keyboard", text: "room twelve" }, { anchor: "typing" }),
    ]),
    person("pia", "f2", -1, 0, 0, [
      act("everydaySit", { seat: seat("piano-seat"), hold: 0.5 }),
      act("play", {
        instrument: { type: "keys", prop: "piano", travel: PIANO.dimensions.dip! },
        sides: ["right"],
        notes: [
          { pitch: 60, time: 0.3, duration: 0.25, side: "right", digit: "indexTip" },
          { pitch: 62, time: 0.72, duration: 0.22, side: "right", digit: "middleTip" },
          { pitch: 64, time: 1.12, duration: 0.3, side: "right", digit: "ringTip" },
        ],
      }, { anchor: "piano-phrase" }),
    ]),
    person("gui", "m1", 1, 0, 0, [
      act("everydaySit", { seat: seat("guitar-seat"), hold: 0.5 }),
      act("play", GUITAR, { anchor: "guitar-phrase" }),
    ]),
    person("wri", "f1", 3, 0, 0, [
      act("pickUp", { prop: "pen", handle: "grip", hand: "right" }),
      act("bring", { hands: { right: { prop: "pen", site: "face", target: {
        type: "offset", of: PAPER, transform: { position: READY, rotation: { x: 1, y: 0, z: 0, w: 0 } },
      } } } }),
      act("write", {
        tool: "pen", tip: "face", side: "right", surface: PAPER, ready: READY,
        first: { x: -0.035, z: 0.025 },
        segments: [
          { point: { x: -0.015, z: 0.02 }, seconds: 0.23 },
          { point: { x: 0.007, z: -0.018 }, seconds: 0.32 },
        ],
        lifted: { x: 0.007, y: 0.018, z: -0.018 }, approach: 0.2, lift: 0.25,
      }, { anchor: "written-mark" }),
      act("regrasp", { prop: "pen", side: "right", move: { type: "twist", axis: "grip", angle: 25 }, duration: 0.55 }, { anchor: "pen-turn" }),
      act("putDown", { prop: "pen", to: { x: 2.78, y: BAR_TOP, z: 0.45 } }),
      act("pickUp", { prop: "phone", handle: "grip", hand: "left" }),
      act("bring", { hands: { left: { prop: "phone", site: "screen", target: {
        type: "world",
        transform: {
          position: { x: 3.04, y: 1.22, z: 0.39 },
          rotation: AutoMovieArchetypeFrame.facing({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 }, { x: -1, y: 0, z: 0 }).rotation,
        },
      } } } }),
      act("text", {
        held: { prop: "phone", screen: "screen", wrist: { position: { x: 0.088, y: 0.035, z: 0.063 }, rotation: IDENTITY } },
        taps: [tap(0.016, 0.016), tap(0.001, 0.021), tap(0.013, 0.031)],
        settle: 0.35,
      }, { anchor: "text-reply" }),
    ]),
  ],
  [
    object("typing-counter", "createTable", "bar", -3, 0.68, 180),
    object("keyboard", "createDesktopKeyboard", undefined, -3, 0.36, 180, BAR_TOP),
    object("piano", "createUprightPiano", undefined, -1, PIANO_Z, 180),
    object("piano-seat", "createSeat", "dining", -1, -0.18),
    object("guitar-seat", "createSeat", "dining", 1, -0.18),
    {
      ...object("guitar", "createGuitar", undefined, 1, 0),
      worn: {
        subject: "gui", bone: "leftUpperLeg", contact: { site: "lap", region: "thighFrontLeft" },
        offset: { position: { x: 0, y: 0, z: 0 }, rotation: IDENTITY },
      },
    },
    object("writing-counter", "createTable", "bar", 3, 0.68, 180),
    object("paper", "createPaper", "sheet", 2.93, 0.39, 0, BAR_TOP),
    object("pen", "createPen", undefined, 2.78, 0.39, 0, BAR_TOP),
    object("phone", "createPhone", undefined, 3.22, 0.4, 180, BAR_TOP),
  ],
);
