import type { IAutoMovieMotionHumanSupport } from "@automovie/interface";

import type { IScene } from "../structures/IScene";
import { SceneBuild } from "./SceneBuild";

const { act, counter, object, person, scene, to }: typeof SceneBuild = SceneBuild;

/**
 * A world point a look goes to.
 *
 * @param x To the left of a person facing +Z.
 * @param y Height.
 * @param z Forward.
 * @returns The target.
 */
function point(x: number, y: number, z: number): SceneBuild.PointTarget {
  return {
    kind: "point",
    at: { x, y, z },
    frame: "world",
  };
}

/** The floor below the counter's edge where the right hand's mug lands. */
const FLOOR_RIGHT: SceneBuild.PointTarget = point(-0.2, 0, 0.3);

/** The floor below the counter's edge where the left hand's mug lands. */
const FLOOR_LEFT: SceneBuild.PointTarget = point(0.2, 0, 0.3);

/** A support stance on both feet. */
const FEET: IAutoMovieMotionHumanSupport.IStance = {
  contacts: [
    { part: "leftFoot", kind: "bear" },
    { part: "rightFoot", kind: "bear" },
  ],
};

/** A support stance on both feet and both palms. */
const FEET_AND_HANDS: IAutoMovieMotionHumanSupport.IStance = {
  contacts: [
    { part: "leftFoot", kind: "bear" },
    { part: "rightFoot", kind: "bear" },
    { part: "leftHand", kind: "bear" },
    { part: "rightHand", kind: "bear" },
  ],
};

/**
 * The balance test's push instants, film seconds: each impulse lands as a
 * perturbation starts, so every take reads the same push.
 */
const PUSHES = { initial: 0.5, second: 6.5, third: 10.6 };

/**
 * Contact and force examples: bearing on the floor, pressing a fixed load,
 * releasing a held prop and absorbing an authored impulse. Every record goes
 * through the same public chain and take worker as the gallery's other scenes.
 */
export const SCENES_INTERACTION: readonly IScene[] = [
  scene(
    {
      id: "hands-down-and-up",
      title: "Hands down and up",
      summary:
        "An athlete goes down onto both palms, one palm, then hands and knees, standing each time.",
      setting: "gym",
      roles: { ath: "athlete" },
      needs: [],
      view: "side",
    },
    "hands-down-and-up",
    [
      person("ath", "m1", 0, 0, 0, [
        act("support", { stances: [FEET, FEET_AND_HANDS, FEET] }),
        act("gesture", { kind: "rubHands" }),
        act("support", {
          stances: [
            FEET,
            {
              contacts: [
                { part: "leftFoot", kind: "bear" },
                { part: "rightFoot", kind: "bear" },
                { part: "rightHand", kind: "bear" },
              ],
            },
            FEET,
          ],
        }),
        act("selfAction", { kind: "neckRoll", count: 1 }),
        act("support", {
          stances: [
            FEET,
            {
              contacts: [
                { part: "leftKnee", kind: "bear" },
                { part: "rightKnee", kind: "bear" },
                { part: "leftHand", kind: "bear" },
                { part: "rightHand", kind: "bear" },
              ],
            },
            FEET,
          ],
        }),
        act("gesture", { kind: "nod" }),
      ]),
    ],
  ),
  scene(
    {
      id: "stuck-sled",
      title: "A sled that will not move",
      summary:
        "An athlete pushes a sled harder and harder, then pulls it, but it never moves.",
      setting: "gym",
      roles: { ath: "athlete" },
      needs: [],
      view: "side",
    },
    "stuck-sled",
    [
      person("ath", "m1", 0, 0, 0, [
        act("pushPull", {
          prop: "sled",
          way: "push",
          left: "left",
          right: "right",
          load: "light",
          moves: false,
          duration: 2,
        }, { anchor: "push-light" }),
        act("selfAction", { kind: "neckRoll", count: 1 }),
        act("pushPull", {
          prop: "sled",
          way: "push",
          left: "left",
          right: "right",
          // 400.5 N exceeds the other published body's 0.6-body-weight traction.
          load: "moderate",
          moves: false,
          duration: 2,
        }, { anchor: "push-firm" }),
        act("gesture", { kind: "shakeHead" }),
        // Reach the far sides of the poles from a closer standing mark.
        act("walk", { to: to(0, 0.14) }),
        act("pushPull", {
          prop: "sled",
          way: "pull",
          left: "left",
          right: "right",
          load: "light",
          moves: false,
          duration: 2,
        }, { anchor: "pull-light" }),
        act("rest", { left: "hip", right: "hip", hold: 1.6 }),
        act("look", { target: point(0, 0.5, 0.35), duration: 1.6 }),
        act("gesture", { kind: "shrug" }),
      ]),
    ],
    [{ ...object("sled", "createSled", undefined, 0, 0.35), fixed: true }],
  ),
  scene(
    {
      id: "trailing-sled",
      title: "Dragging a sled",
      summary: "An athlete takes the poles behind her, pulls the sled along the floor and lets go.",
      setting: "gym",
      roles: { ath: "athlete" },
      needs: [],
      view: "side",
    },
    "trailing-sled",
    [
      person("ath", "f1", 0, 0, 0, [
        act("pushPull", {
          prop: "sled",
          way: "drag",
          left: "right",
          right: "left",
          load: "light",
          to: to(0, 1.3),
        }, { anchor: "drag" }),
        act("stand", { hold: 0.6 }),
      ]),
    ],
    [object("sled", "createSled", undefined, 0, -0.08, 180, 0, { model: "Slice", spacing: 0.45 })],
  ),
  scene(
    {
      id: "letting-go",
      title: "Letting go",
      summary:
        "A guest drops one mug, shrugs, drops a second and covers her face.",
      setting: "everyday",
      roles: { gst: "guest" },
      needs: [],
    },
    "letting-go",
    [
      person("gst", "f1", 0, 0, 0, [
        act("pickUp", { prop: "mug", handle: "handle", hand: "right" }),
        act(
          "stand",
          { hold: 1 },
          { over: [act("release", { prop: "mug", hand: "right" })] },
        ),
        act("look", { target: FLOOR_RIGHT, duration: 1.2 }),
        act("dontKnow"),
        act("pickUp", { prop: "mug2", handle: "handle", hand: "left" }),
        act(
          "stand",
          { hold: 1 },
          { over: [act("release", { prop: "mug2", hand: "left" })] },
        ),
        act("look", { target: FLOOR_LEFT, duration: 1.2 }),
        act("touch", {
          target: { kind: "self", region: "forehead" },
          effector: "palm",
          kind: "hold",
        }),
        act("crouch", { hold: 1 }),
        act("stand", { hold: 0.5 }),
      ]),
    ],
    [
      ...counter("counter", "mug", "createDrinkware", "mug", 0, 0),
      object(
        "mug2",
        "createDrinkware",
        "mug",
        0.18,
        0.3,
        0,
        SceneBuild.COUNTER_TOP,
      ),
    ],
  ),
  scene(
    {
      id: "balance-impulse",
      title: "Three pushes",
      summary:
        "A participant takes pushes from behind, the side and the front, and steps back to his mark.",
      setting: "gym",
      roles: { bal: "participant" },
      needs: [],
      view: "side",
    },
    "balance-impulse",
    [
      person("bal", "m1", 0, 0, 0, [
        act("stand", { hold: 0.5 }, { anchor: "bi-start" }),
        act("perturb"),
        act("look", {
          target: point(0, 1.5, -1.5),
          cue: "signal",
          duration: 1.2,
        }),
        act("gesture", { kind: "squareShoulders" }),
        act("stand", { hold: 3 }),
        act(
          "perturb",
          {},
          { sync: { of: "bi-start", event: "start", offset: PUSHES.second } },
        ),
        act("look", {
          target: point(1.5, 1.5, 0),
          cue: "signal",
          duration: 1.4,
        }),
        act("stand", { hold: 3 }),
        act(
          "perturb",
          {},
          { sync: { of: "bi-start", event: "start", offset: PUSHES.third } },
        ),
        act("step", { direction: "forward", steps: 1 }),
        act("gesture", { kind: "nod" }),
      ]),
    ],
    [],
    [],
    [
      {
        kind: "impulse",
        subject: "bal",
        at: { type: "region", region: "sternum" },
        time: PUSHES.initial,
        impulse: { x: 0, y: 0, z: 3 },
      },
      {
        kind: "impulse",
        subject: "bal",
        at: { type: "region", region: "sternum" },
        time: PUSHES.second,
        impulse: { x: -6, y: 0, z: 0 },
      },
      {
        kind: "impulse",
        subject: "bal",
        at: { type: "region", region: "sternum" },
        time: PUSHES.third,
        impulse: { x: 0, y: 0, z: -24 },
      },
    ],
  ),
];
