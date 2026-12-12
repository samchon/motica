import type {
  IAutoMovieMotionFrameTargetWorld,
  IAutoMovieMotionHumanRun,
  IAutoMovieMotionHumanWalkParams,
  IAutoMovieMotionManner,
} from "@automovie/interface";

import type { IScene } from "../structures/IScene";
import { HUSH } from "./HUSH";
import { SceneBuild } from "./SceneBuild";

const { act, at, person, scene, to }: typeof SceneBuild = SceneBuild;

/**
 * A floor frame facing +Z, as a crouched walk's arrival.
 *
 * @param x World metres.
 * @param z World metres.
 * @returns The frame.
 */
function floor(x: number, z: number): IAutoMovieMotionFrameTargetWorld {
  return {
    type: "world",
    transform: {
      position: { x, y: 0, z },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    },
  };
}

/**
 * An antalgic limp: the slow walk on steps 0.85 of its own, the right leg
 * stood on 0.15 of its stance less (provisional, after Perry and Burnfield's
 * Gait Analysis).
 */
const LIMP: Pick<
  IAutoMovieMotionHumanWalkParams,
  "pace" | "stride" | "limp"
> = { pace: "slow", stride: 0.85, limp: { side: "right", share: 0.15 } };

/** A sad walk: slow, small and bound, the motion manner's `sad` preset. */
const SAD: IAutoMovieMotionManner = {
  effort: { weight: -0.3, time: -0.6, flow: 0.7 },
  pace: 0.85,
  intensity: 0.7,
};

/** A proud walk: large, free and unhurried, the manner's `proud` preset. */
const PROUD: IAutoMovieMotionManner = {
  effort: { weight: 0.5, space: 0.5, flow: -0.6 },
  pace: 0.95,
};

/**
 * Quick time, a normal walk of about 120 steps a minute on steps near the
 * regulation's 30 inches, the arms swung 17 degrees each way against the walk's
 * 15 and half a walk's step-to-step unevenness kept (US Army TC 3-21.5).
 */
const MARCH: Pick<
  IAutoMovieMotionHumanWalkParams,
  "pace" | "armSwing" | "unevenness"
> = { pace: "normal", armSwing: 17 / 15, unevenness: 0.5 };

/**
 * Double time, 180 steps a minute on the same 30-inch step: a jog, about 2.3
 * m/s at 165 steps a minute, on steps 0.91 of its own (TC 3-21.5).
 */
const DOUBLE_TIME: Pick<
  IAutoMovieMotionHumanRun.IParams,
  "pace" | "stride"
> = { pace: "jog", stride: 0.91 };

/**
 * A point at eye height on the street, as a shop window a passer-by looks at.
 *
 * @param x World metres.
 * @param z World metres.
 * @returns The target.
 */
function shop(x: number, z: number): SceneBuild.PointTarget {
  return {
    kind: "point",
    frame: "world",
    at: { x, y: 1.6, z },
  };
}

/** The street scenes of gaits, pursuits and drill. */
export const SCENES_STREET: readonly IScene[] = [
  scene(
    {
      id: "street-corner",
      title: "Street corner",
      summary:
        "Eight passers-by cross a corner, each with their own gait and business.",
      setting: "street",
      roles: {
        a: "stroller",
        b: "in a hurry",
        c: "jogger",
        d: "limping",
        e: "swaggering",
        f: "proud",
        g: "sad",
        h: "reading",
      },
      needs: [],
      view: "top",
      featured: 6,
    },
    "street",
    [
      person("a", "f1", -4, -2, 90, [
        act("stroll", { to: to(-1, -2) }),
        act("look", {
          recruit: "trunk",
          cue: "seen",
          target: shop(-0.5, -3.5),
          duration: 1.5,
        }),
        act("checkWatch"),
        act("stroll", { to: to(4, -2) }),
      ]),
      person("b", "m1", 4, -1, 270, [
        act("hurry", { to: to(1.5, -1) }),
        act("checkWatch"),
        act("hurry", { to: to(-3, -1) }),
        act("gesture", { kind: "raiseHand", hold: 1.5 }),
        act("hurry", { to: to(-5, -1) }),
      ]),
      person("c", "m2", -4, 0, 90, [
        act("jog", { to: to(3, 0) }),
        act("checkWatch"),
        act("selfAction", { kind: "neckRoll" }),
        act("jog", { to: to(-4, 0) }),
      ]),
      person("d", "f2", 4, 1, 270, [
        act("walk", { to: to(1.5, 1), ...LIMP }),
        act("flinch", { intensity: 0.4 }),
        act("rest", { left: "hip", right: "hip", hold: 1.5 }),
        act("walk", { to: to(-2, 1), ...LIMP }),
        act("kneelBriefly"),
        act("flinch", { intensity: 0.4 }),
      ]),
      person("e", "m1", -4, 2, 90, [
        act("swagger", { to: to(-0.5, 2) }),
        act("gesture", { kind: "chinLift" }),
        act("rest", { left: "pocket", right: "pocket", hold: 1.5 }),
        act("swagger", { to: to(4, 2) }),
        act("look", {
          recruit: "trunk",
          cue: "seen",
          target: at("f", "face"),
        }),
        act("gesture", { kind: "wave", count: 3 }),
      ]),
      person("f", "f1", 3, 3, 270, [
        act("walk", { to: to(0.5, 3), manner: PROUD }),
        act("gesture", { kind: "squareShoulders" }),
        act("gesture", { kind: "nod" }),
        act("walk", { to: to(-3.5, 3), manner: PROUD }),
        act("look", {
          recruit: "trunk",
          cue: "seen",
          target: at("e", "face"),
        }),
        act("gesture", { kind: "wave", count: 2 }),
        act("rest", { left: "hip", right: "hip", hold: 1.5 }),
      ]),
      person("g", "m2", -3, 4, 90, [
        act("walk", { to: to(-0.5, 4), manner: SAD }),
        act("rubEyes"),
        act("trudge", { to: to(2.5, 4) }),
        act("touch", {
          target: { kind: "self", region: "forehead" },
          effector: "palm",
          kind: "hold",
        }),
        act("gesture", { kind: "shakeHead" }),
      ]),
      person("h", "f2", 2, -3, 300, [
        act(
          "walk",
          { to: to(-0.5, -3.3), manner: { pace: 2 / 3 } },
          { over: [act("checkPhone", { hold: 2 })] },
        ),
        act("handToFace", { kind: "phone", strokeSeconds: 0, hold: 2 }),
        act(
          "walk",
          { to: to(-4.5, -3.6) },
          {
            over: [
              act("handToFace", { kind: "phone", strokeSeconds: 0, hold: 1.5 }),
            ],
          },
        ),
        act("checkPhone", { hold: 1.5 }),
      ]),
    ],
  ),
  scene(
    {
      id: "pursuit",
      title: "Pursuit",
      summary:
        "A man bolts from an officer; a second officer heads him off and he drops to his knees.",
      setting: "street",
      roles: {
        run: "fleeing",
        cop: "chasing",
        cut: "intercepting",
        tag: "following",
        vip: "escorted",
        esc: "escort",
      },
      needs: [],
      view: "top",
    },
    "pursuit",
    [
      person("run", "m1", 0, -1, 0, [
        act(
          "walk",
          { to: to(0, 0.5), manner: { pace: 2 / 3 } },
          { over: [act("checkPhone", { hold: 1.5 })] },
        ),
        act(
          "look",
          { recruit: "trunk", cue: "seen", target: at("cop", "face") },
          { anchor: "spotted" },
        ),
        // Seven metres straight away from the officer, who stands behind him.
        act("run", { to: to(0, 7.5), pace: "run" }, { anchor: "bolt" }),
        act("flinch", { intensity: 1 }),
        act("handsUp", { hold: 1 }),
        act("kneel", { kind: "both", hold: 1, rise: false }),
      ]),
      person("cop", "m2", 0, -4, 0, [
        act("walk", { to: to(0, -2) }),
        act("gesture", { kind: "point", target: at("run", "upperBack") }),
        act("halt", { hold: 0.5 }, { sync: { of: "spotted", event: "end" } }),
        act("sprint", { to: to(0.3, 6.8) }),
        act("touch", {
          target: at("run", "upperArmRight"),
          effector: "palm",
          kind: "squeeze",
          count: 1,
        }),
        act("gesture", { kind: "point", target: at("run", "upperBack") }),
        act("gesture", { kind: "nod" }),
      ]),
      person("cut", "f1", 3.5, 3, 270, [
        act("checkWatch"),
        act("look", {
          recruit: "trunk",
          cue: "seen",
          target: at("run", "face"),
        }),
        act("flinch", { intensity: 1 }, { sync: { of: "bolt" } }),
        // Heads him off just beyond where his flight ends, facing him.
        act("run", { to: to(0.2, 8.7), pace: "run", face: 180 }),
        act("halt", { hold: 2 }),
        act("gesture", { kind: "point", target: at("run", "face") }),
        act("rest", { left: "hip", right: "hip", hold: 1.5 }),
      ]),
      person("tag", "f2", -2.5, -6, 0, [
        act("stroll", { to: to(-2.5, -3.5) }),
        act("flinch", { intensity: 1 }, { sync: { of: "bolt" } }),
        act("hurry", { to: to(-1.5, 3) }),
        act("handToFace", { kind: "phone", strokeSeconds: 0, hold: 3 }),
      ]),
      person("vip", "f1", -3, 1.6, 90, [
        act("stroll", { to: to(-1, 1.6) }),
        act("flinch", { intensity: 1 }, { sync: { of: "bolt" } }),
        act("touch", {
          target: { kind: "self", region: "mouth" },
          effector: "palm",
          kind: "hold",
        }),
        act("hurry", { to: to(-5, 4.5) }),
        act("look", {
          recruit: "trunk",
          cue: "seen",
          target: at("run", "face"),
        }),
      ]),
      person("esc", "m1", -3, 1, 90, [
        act("stroll", { to: to(-2, 1) }),
        act("look", {
          recruit: "trunk",
          cue: "seen",
          target: at("run", "face"),
        }),
        act("escort", { target: at("vip", "upperArmLeft") }),
        act("look", {
          recruit: "trunk",
          cue: "seen",
          target: at("cop", "face"),
        }),
      ]),
    ],
  ),
  scene(
    {
      id: "sneaking-in",
      title: "Sneaking in",
      summary:
        "Two burglars creep up and take cover; one tiptoes ahead and the other hushes him.",
      setting: "street",
      roles: { ike: "burglar", joy: "burglar" },
      needs: [],
      skill: "novice",
    },
    "sneak",
    [
      person("ike", "m1", -1, -2.5, 0, [
        // A prowl: the pelvis carried 0.12 hip heights low on deeply bent knees.
        act("crouchWalk", {
          target: floor(-1, -0.5),
          pelvis: -0.12,
          seconds: 3.5,
        }),
        act("crouch", { depth: "full", hold: 1 }),
        act("look", {
          recruit: "trunk",
          cue: "seen",
          target: shop(-3, 0.5),
          duration: 1,
        }),
        act("tiptoe", { to: to(-0.6, 1.2) }, { anchor: "ike-in" }),
        act("look", {
          recruit: "trunk",
          cue: "seen",
          target: at("joy", "face"),
        }),
      ]),
      person("joy", "f2", 1, -2.5, 0, [
        // A sneak: slow short steps, the pelvis 0.05 hip heights low.
        act("crouchWalk", {
          target: floor(0.8, -0.6),
          pelvis: -0.05,
          seconds: 3.5,
        }),
        act("crouch", { depth: "full", hold: 1 }),
        act("look", {
          recruit: "trunk",
          cue: "seen",
          target: shop(3, 1),
          duration: 1,
        }),
        act(
          "handToFace",
          HUSH,
          { sync: { of: "ike-in", offset: 0.5 } },
        ),
        act("comeHere", { hand: "left" }),
      ]),
    ],
  ),
  scene(
    {
      id: "parade",
      title: "Parade",
      summary:
        "Six soldiers march, double-time, halt, stand at parade rest and salute.",
      setting: "troops",
      roles: {
        s1: "soldier",
        s2: "soldier",
        s3: "soldier",
        s4: "soldier",
        s5: "soldier",
        s6: "soldier",
      },
      needs: [],
      view: "side",
    },
    "parade",
    [0, 1, 2, 3, 4, 5].map(
      (i: number): SceneBuild.Performer =>
        person(
          `s${i + 1}`,
          ["m1", "m2", "f1", "f2"][i % 4]!,
          (i % 3) - 1,
          Math.floor(i / 3) * -0.9,
          0,
          [
            act("walk", {
              to: to((i % 3) - 1, 5 + Math.floor(i / 3) * -0.9),
              ...MARCH,
            }),
            act("run", {
              to: to((i % 3) - 1, 7.5 + Math.floor(i / 3) * -0.9),
              ...DOUBLE_TIME,
            }),
            act("walk", {
              to: to((i % 3) - 1, 10 + Math.floor(i / 3) * -0.9),
              ...MARCH,
            }),
            act("stand", { hold: 0.8, sway: 0 }),
            act("rest", {
              left: "claspedBehind",
              right: "claspedBehind",
              hold: 1.5,
            }),
            act("stand", { hold: 0.6, sway: 0 }),
            act("touch", {
              target: { kind: "self", region: "templeRight" },
              effector: "forefinger",
              kind: "hold",
              hand: "right",
              elbow: "level",
            }),
          ],
        ),
    ),
  ),
];
