import { AutoMovieArchetypeSled } from "@automovie/archetypes";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionFrameTargetOffset,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanLieDown,
} from "@automovie/interface";

import type { IScene } from "../structures/IScene";
import { FIST_PUMP } from "./FIST_PUMP";
import { SceneBuild } from "./SceneBuild";
import { TAKE_OFF } from "./TAKE_OFF";

const { act, at, object, person, scene, seat, to }: typeof SceneBuild = SceneBuild;

const IDENTITY = { x: 0, y: 0, z: 0, w: 1 };
const FLOOR_CROUCH: IAutoMovieMotionHumanLieDown.IPose = {
  pitch: 48, roll: 0,
  joints: {
    leftUpperLeg: [104, 4, 0], rightUpperLeg: [104, 4, 0],
    leftLowerLeg: [118, 0, 0], rightLowerLeg: [118, 0, 0],
    leftFoot: [34, 0, 0], rightFoot: [34, 0, 0],
    leftUpperArm: [67, 8, 0], rightUpperArm: [67, 8, 0],
    leftLowerArm: [8, 0, 0], rightLowerArm: [8, 0, 0],
  },
};
const FLOOR_PLANK: IAutoMovieMotionHumanLieDown.IPose = {
  pitch: 68, roll: 0,
  joints: {
    leftUpperArm: [68, 5, 0], rightUpperArm: [68, 5, 0],
    leftLowerArm: [5, 0, 0], rightLowerArm: [5, 0, 0],
    leftHand: [-90, 0, 0], rightHand: [-90, 0, 0],
    leftToes: [70, 0, 0], rightToes: [70, 0, 0],
  },
};
const FLOOR_CHEST: IAutoMovieMotionHumanLieDown.IPose = {
  ...FLOOR_PLANK,
  pitch: 82,
  joints: {
    ...FLOOR_PLANK.joints,
    leftUpperArm: [25, 30, 0], rightUpperArm: [25, 30, 0],
    leftLowerArm: [85, 0, 0], rightLowerArm: [85, 0, 0],
  },
};

/** A named floor station beneath one body part. */
function ground(x: number, z: number): IAutoMovieMotionFrameTarget {
  return { type: "surface", under: to(x, z) };
}

/** Use the study's 1.7 Hz condition with a scene-authored flight duration. */
const CARDIO_ROPE = {
  count: 16, period: 1 / 1.7, flight: 0.26, enter: 0.7,
  prop: "rope", rotation: "ropeTurn", leftGrip: "leftGrip", rightGrip: "rightGrip", cord: "cordTop",
};

/** A weighted workout sled's first frame, aligned with the athlete's lane. */
const WORK_SLED = { x: -1, z: -2, model: "Echo Dog" } as const;

/**
 * Leg day's plyo box, its footprint centred on (`x`, `z`): placed with these
 * dimensions, and the box jump lands on the top at the same height, so the
 * feet meet the solid the visitor sees.
 */
const BOX: ICarryStation = {
  x: 0.8,
  z: 0.8,
  height: 0.508,
  side: 0.61,
};

/**
 * A hand's place on a pull-up bar: the bar's own site carried `along` metres
 * down the bar's length, its local +X.
 */
function grip(
  bar: string,
  along: number,
): IAutoMovieMotionFrameTargetOffset<IAutoMovieMotionFrameTargetSite & IEntityTarget> {
  return {
    type: "offset",
    of: { type: "site", entity: bar, site: "bar" },
    transform: {
      position: { x: along, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    },
  };
}

/** The gym scenes of the lexicon's gym, workout and carry rows: free weights, barbell lifts, legs, push-ups, the mat, the bar, cardio, a sled and a cool-down. */
export const SCENES_WORKOUT: readonly IScene[] = [
  scene(
    {
      id: "dumbbell-corner",
      title: "Dumbbell corner",
      summary:
        "Three people work mimed dumbbells: curls and extensions, raises, shrugs and rows.",
      setting: "gym",
      roles: { ann: "member", bud: "member", cid: "member" },
      needs: [],
    },
    "dumbbell-corner",
    [
      person("ann", "f1", -1.8, 0, 0, [
        act("workout", { kind: "curl", count: 2 }),
        act("fanSelf"),
        act("workout", { kind: "tricepsExtension", count: 2 }),
      ]),
      person("bud", "m1", 0, 0, 0, [
        act("workout", { kind: "lateralRaise", count: 2 }),
        act("selfAction", { kind: "shoulderRoll" }),
        act("workout", { kind: "frontRaise", count: 2 }),
      ]),
      person("cid", "m2", 1.8, 0, 0, [
        act("workout", { kind: "shrug", count: 3 }),
        act("workout", { kind: "bentOverRow", count: 2 }),
        act("selfAction", { kind: "neckRoll" }),
      ]),
    ],
  ),
  scene(
    {
      id: "barbell-platform",
      title: "Barbell platform",
      summary:
        "Four lifters run squats, hinges, a clean and a snatch, and presses.",
      setting: "gym",
      roles: { dax: "lifter", eva: "lifter", fox: "lifter", gia: "lifter" },
      needs: [],
      skill: "elite",
    },
    "barbell-platform",
    [
      person("dax", "m2", -2.4, 0, 0, [
        act("workout", { kind: "frontSquat", count: 2 }),
        act("workout", { kind: "gobletSquat", count: 2 }),
      ]),
      person("eva", "f1", -0.8, 0, 0, [
        act("workout", { kind: "romanianDeadlift", count: 2 }),
        act("workout", { kind: "goodMorning", count: 2 }),
      ]),
      person("fox", "m1", 0.8, 0, 0, [
        act("workout", { kind: "powerClean", count: 1 }),
        act("selfAction", { kind: "shoulderRoll", count: 1 }),
        act("workout", { kind: "snatch", count: 1 }),
        act("gesture", { kind: "fistPump", count: 1, pump: FIST_PUMP }),
      ]),
      person("gia", "f2", 2.4, 0, 0, [
        act("workout", { kind: "overheadPress", count: 2 }),
        act("pickUp", { prop: "pressBar", handle: "gripLeft", hand: "left" }),
        act("benchPress", {
          count: 2,
          on: { kind: "prop", subject: "bench", point: "surface" },
          prop: "pressBar", lead: "left", supportGrip: "gripRight",
          frame: { type: "link", link: "chest" },
          chest: { position: { x: 0, y: 0, z: 0.10 }, rotation: IDENTITY },
          lockout: { position: { x: 0, y: 0.06, z: 0.49 }, rotation: IDENTITY },
          enter: 2.1, lower: 0.75, hold: 0.24, press: 0.65,
        }),
      ]),
    ],
    [
      { ...object("bench", "createBench", "flat", 2.4, -0.56, 0), fixed: true },
      object("pressBar", "createBarbell", "womens", 2.4, 0.32, 0, 0, { load: 0 }),
    ],
  ),
  scene(
    {
      id: "leg-day",
      title: "Leg day",
      summary:
        "Four people train legs: squats, a wall sit, step-ups, a box jump, hip thrusts and lunges.",
      setting: "gym",
      roles: { hap: "member", ike: "member", jem: "member", kai: "member" },
      needs: [],
    },
    "leg-day",
    [
      person("hap", "m1", -2.4, 0, 0, [
        act("exercise", { kind: "splitSquat", count: 2 }),
        act("workout", {
          kind: "wallSit",
          hold: 1.5,
          on: { kind: "prop", subject: "wall", point: "face" },
        }),
        act("stretch", { kind: "quadriceps", hold: 0.5 }),
      ]),
      person("ike", "f2", -0.8, 0, 0, [
        act("workout", { kind: "calfRaise", count: 3 }),
        act("drillDrill", { kind: "squat", count: 3 }),
      ]),
      person("jem", "m2", 0.8, 0, 0, [
        act("exercise", {
          kind: "stepUp",
          count: 3,
          on: { kind: "prop", subject: "box", point: "surface" },
        }),
        act("exercise", {
          kind: "highKnees",
          count: 4,
          tempo: {
            eccentricDuration: 0.35,
            bottomPauseDuration: 0,
            concentricDuration: 0.35,
          },
        }),
        act("stand", { hold: 0.3 }),
        // The box jump: up over the box's top and down onto it, the root
        // rising 0.1 m past the 0.508 m top, at `TAKE_OFF`'s timing.
        act("aerialJump", {
          apex: 0.6,
          push: TAKE_OFF.push,
          to: { type: "site", entity: "box", site: "surface" },
        }),
        act("land", { recover: TAKE_OFF.recover }),
      ]),
      person("kai", "f1", 2.4, 0, 0, [
        act("hipThrust", {
          count: 2,
          on: { kind: "prop", subject: "bench", point: "edge" },
          enter: 1.5,
          rise: 0.8,
          lower: 0.9,
          recover: 1.5,
          loweredAngle: 30,
          hold: 0.3,
        }),
        act("exercise", {
          kind: "lunge",
          count: 2,
          tempo: {
            eccentricDuration: 1.5,
            bottomPauseDuration: 0,
            concentricDuration: 1,
          },
        }),
      ]),
    ],
    [
      object("box", "createPlyoBox", "wood", BOX.x, BOX.z, 0, 0, {
        height: BOX.height,
        width: BOX.side,
        depth: BOX.side,
      }),
      { ...object("bench", "createBench", "flat", 2.4, -0.6, 270), fixed: true },
      { ...object("wall", "createWall", "full", -2.4, -0.6), fixed: true },
    ],
  ),
  scene(
    {
      id: "push-up-ladder",
      title: "Body-weight circuit",
      summary:
        "Four people train with body weight: push-up variations, a plank, burpees and high knees.",
      setting: "gym",
      roles: { lia: "member", mo: "member", nat: "member", oz: "member" },
      needs: [],
    },
    "push-up-ladder",
    [
      person("lia", "f1", -2.4, 0, 0, [
        act("pushUp", { count: 2 }),
        act("pushUp", { count: 1, variant: "wide" }),
        act("selfAction", { kind: "shoulderRoll" }),
      ]),
      person("mo", "m1", -0.8, 0, 0, [
        act("pushUp", {
          count: 2,
          variant: "incline",
          on: { kind: "prop", subject: "bench", point: "surface" },
        }),
        // A decline set steps back into the floor plank and lifts its toes
        // onto the second bench, 1 m behind where Mo stands.
        act("pushUp", {
          count: 1,
          variant: "decline",
          on: { kind: "prop", subject: "backBench", point: "surface" },
        }),
        act("stretch", { kind: "crossBody", hold: 0.3 }),
      ]),
      person("nat", "f2", 0.8, 0, 0, [
        act("pushUp", { count: 1, variant: "pike" }),
        act("plank", { hold: 2 }),
        act("selfAction", { kind: "neckRoll", count: 3 }),
      ]),
      person("oz", "m2", 2.4, 0, 0, [
        act("exercise", {
          kind: "highKnees",
          count: 4,
          tempo: {
            eccentricDuration: 0.35,
            bottomPauseDuration: 0,
            concentricDuration: 0.35,
          },
        }),
        act("burpee", {
          count: 4,
          palms: { left: ground(2.61, 0.49), right: ground(2.19, 0.49) },
          toes: { left: ground(2.55, -0.96), right: ground(2.25, -0.96) },
          floor: ground(2.4, 0.26),
          footLift: 0.08,
          crouch: FLOOR_CROUCH, plank: FLOOR_PLANK, bottom: FLOOR_CHEST,
          timing: { enter: 0.45, stretch: 0.30, lower: 0.25, hold: 0.12, press: 0.25, tuck: 0.30, drive: 0.25, fly: 0.26, absorb: 0.18, return: 0.21 },
        }),
        act("rest", { left: "hip", right: "hip", hold: 1.2 }),
        act("exercise", {
          kind: "highKnees",
          count: 4,
          tempo: {
            eccentricDuration: 0.35,
            bottomPauseDuration: 0,
            concentricDuration: 0.35,
          },
        }),
      ]),
    ],
    [
      object("bench", "createBench", "flat", -0.8, 1.1, 90),
      object("backBench", "createBench", "flat", -0.8, -1, 90),
    ],
  ),
  scene(
    {
      id: "mat-work",
      title: "Mat work",
      summary:
        "Three people work the floor: sit-ups, crunches and twists, a bear crawl and an inchworm.",
      setting: "gym",
      roles: { pam: "member", quin: "member", rio: "member" },
      needs: [],
    },
    "mat-work",
    [
      person("pam", "f1", -1.5, 0, 0, [
        act("sitUp", { count: 2 }),
        act("lyingLegRaise", { count: 1 }),
      ]),
      person("quin", "m1", 0, 0, 0, [
        act("bicycleCrunch", { count: 4 }),
        act("russianTwist", { count: 2, hold: 0.2 }),
      ]),
      person("rio", "m2", 1.5, -1, 0, [
        act("bearCrawl", { count: 2 }),
        act("inchworm", { count: 1 }),
      ]),
    ],
  ),
  scene(
    {
      id: "bar-work",
      title: "Bar work",
      summary:
        "Two people at the pull-up bars: a dead hang and chin-ups, hanging knee raises and swings.",
      setting: "gym",
      roles: { sol: "member", tai: "member" },
      needs: [],
    },
    "bar-work",
    [
      person("sol", "m1", -0.8, 0, 0, [
        // The dead hang takes the bar a shoulder's width apart, a quarter
        // metre either side of its middle along the bar.
        act("deadHang", {
          left: grip("barS", 0.25),
          right: grip("barS", -0.25),
          approach: 0.8,
          hold: 1,
        }),
        // A chin-up is the pull-up on the underhand grip.
        act("pullUp", {
          bar: { type: "site", entity: "barS", site: "bar" },
          count: 3,
          grip: "underhand",
        }),
        act("selfAction", { kind: "shoulderRoll" }),
      ]),
      person("tai", "f1", 0.8, 0, 0, [
        act("hangingKneeRaise", {
          bar: { type: "site", entity: "barT", site: "bar" },
          count: 4,
          stay: true,
        }),
        act("barSwing", {
          count: 2,
          amplitude: 25,
          draw: 0.75,
          toward: "forward",
          holds: [
            { effector: { type: "hand", side: "left" }, target: grip("barT", 0.3), kind: "grip" },
            { effector: { type: "hand", side: "right" }, target: grip("barT", -0.3), kind: "grip" },
          ],
        }),
      ]),
    ],
    [
      { ...object("barS", "createPullUpBar", "gym", -0.8, 0), fixed: true },
      { ...object("barT", "createPullUpBar", "gym", 0.8, 0), fixed: true },
    ],
  ),
  scene(
    {
      id: "cardio-corner",
      title: "Cardio corner",
      summary:
        "Four people warm up: rowing and cycling, skipping rope, dance steps and strides.",
      setting: "gym",
      roles: { uli: "member", val: "member", wil: "member", xen: "member" },
      needs: [],
    },
    "cardio-corner",
    [
      person("uli", "m1", -2.4, 0, 0, [
        act("sitCarried", { seat: seat("erg", "seat"), hold: 0.1 }),
        act("rowing", {
          on: "erg", seat: "seat", feet: { left: "leftFoot", right: "rightFoot" },
          hands: { left: "leftGrip", right: "rightGrip" },
          count: 2, ready: 0.8, seatTravel: "seatTravel", handleTravel: "handleTravel",
          seatStroke: 0.30, handleStroke: 0.56, legs: 0.56, pull: 0.24, handsAway: 0.32, recover: 1.28,
        }),
        act("getUp", {}),
        act("walk", { to: to(-2.4, 2.38) }),
        act("sitCarried", { seat: seat("bike", "saddle"), hold: 0.1 }),
        act("cycling", {
          count: 3, ready: 0.8, period: 1,
          on: "bike", seat: "saddle", crank: "crank",
          feet: { left: "leftPedal", right: "rightPedal" }, hands: { left: "leftGrip", right: "rightGrip" },
        }),
      ]),
      person("val", "f2", -0.8, 0, 0, [
        act("jumpRope", CARDIO_ROPE),
        act("exercise", {
          kind: "highKnees",
          count: 4,
          tempo: {
            eccentricDuration: 0.35,
            bottomPauseDuration: 0,
            concentricDuration: 0.35,
          },
        }),
        act("jumpRope", CARDIO_ROPE),
      ]),
      person("wil", "f1", 0.8, 0, 0, [
        act("dance", { kind: "stepTouch" }),
        act("dance", { kind: "boxStep", count: 12 }),
        act("dance", { kind: "stepTouch", count: 7, side: "left" }),
      ]),
      person("xen", "m2", 2.4, -3, 0, [
        // Strides: runs built up down the lane and back.
        act("run", { to: to(2.4, 4) }),
        act("exercise", { kind: "buttKicks", count: 4 }),
        act("run", { to: to(2.4, -3) }),
        act("aSkip", {
          count: 6, lead: "right", dip: 30, knee: [80, 85], arms: [45, -22, 90],
          timing: { drive: 0.15, push: 0.13, flight: 0.19, absorb: 0.13, return: 0.15 },
        }),
      ]),
    ],
    [
      { ...object("erg", "createRowingMachine", undefined, -2.4, -0.04), fixed: true },
      { ...object("bike", "createExerciseBike", undefined, -2.4, 2.65, 0, 0, {
        saddleHeight: 0.80, handlebarWidth: 0.48, crank: 0.165,
      }), fixed: true },
      { ...object("rope", "createJumpRope", undefined, -0.8, 0.12, 0, 0.94, {
        swing: { separation: 0.48, reach: 0.93 },
      }), fixed: true },
    ],
  ),
  scene(
    {
      id: "sled-and-carry",
      title: "Sled and carry",
      summary:
        "One athlete pushes a heavy sled up the lane; another carries a kettlebell in each hand up and back.",
      setting: "gym",
      roles: { yul: "athlete", zed: "athlete" },
      needs: [],
      view: "side",
    },
    "sled-and-carry",
    [
      // The closer floor mark and narrow poles keep both real grips within reach.
      person("yul", "m2", -1, -2.2, 0, [
        act("pushPull", {
          prop: "sled",
          way: "push",
          // The moderate setting requests 222.5 N of horizontal effort.
          load: "moderate",
          to: to(-1, 0.2),
          left: "left",
          right: "right",
        }, { anchor: "heavy-sled" }),
        act("selfAction", { kind: "shoulderRoll" }),
        act("walk", { to: to(-1, -2) }),
        act("rest", { left: "hip", right: "hip", hold: 1 }),
      ]),
      // A farmer's walk, as farmers-carry lays it out: the bells stand before
      // her feet, and she sets them down before her feet on her return.
      person("zed", "f1", 1, -2, 0, [
        act("pickUp", { prop: "bellL", handle: "grip", hand: "left" }),
        act("pickUp", { prop: "bellR", handle: "grip", hand: "right" }),
        act(
          "walk",
          { to: to(1, 2), stride: 0.85 },
          { over: [act("carryHang", { left: "bellL", right: "bellR", duration: 3 })] },
        ),
        act(
          "walk",
          { to: to(1, -2), stride: 0.85 },
          { over: [act("carryHang", { left: "bellL", right: "bellR", duration: 3 })] },
        ),
        act("putDown", { prop: "bellL", to: { x: 0.75, y: 0, z: -2.3 } }),
        act("putDown", { prop: "bellR", to: { x: 1.25, y: 0, z: -2.3 } }),
        act("selfAction", { kind: "shoulderRoll" }),
      ]),
    ],
    [
      object("sled", "createSled", undefined, WORK_SLED.x, WORK_SLED.z, 0, 0, { model: WORK_SLED.model, spacing: 0.45 }),
      {
        ...object("sled-load", "createKettlebell", "competition", WORK_SLED.x,
          WORK_SLED.z + AutoMovieArchetypeSled.MODELS[WORK_SLED.model].length! / 2,
          0, AutoMovieArchetypeSled.BASE, { mass: 20 }),
        mounted: { prop: "sled", point: "deck", offset: {
          position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 },
        } },
      },
      object("bellL", "createKettlebell", "competition", 1.25, -1.7),
      object("bellR", "createKettlebell", "competition", 0.75, -1.7),
    ],
  ),
  scene(
    {
      id: "farmers-carry",
      title: "Farmer's carry",
      summary:
        "An athlete takes a kettlebell off the floor in each hand and carries them down the lane, the arms hanging still.",
      setting: "gym",
      roles: { ari: "athlete" },
      needs: [],
      view: "side",
    },
    "farmers-carry",
    [
      person("ari", "f1", 0, -2, 0, [
        act("pickUp", { prop: "bellL", handle: "grip", hand: "left" }),
        act("pickUp", { prop: "bellR", handle: "grip", hand: "right" }),
        act(
          "walk",
          { to: to(0, 2), stride: 0.85 },
          {
            over: [
              act("carryHang", {
                left: "bellL",
                right: "bellR",
                duration: 3,
              }),
            ],
          },
        ),
      ]),
    ],
    [
      object("bellL", "createKettlebell", "competition", 0.25, -1.7),
      object("bellR", "createKettlebell", "competition", -0.25, -1.7),
    ],
  ),
  scene(
    {
      id: "cool-down",
      title: "Cool-down",
      summary:
        "Four people cool down with yoga poses, a sun salutation and seated and standing stretches.",
      setting: "gym",
      roles: { ama: "member", bex: "member", cas: "member", dov: "member" },
      needs: [],
    },
    "cool-down",
    [
      person("ama", "f1", -3.6, 0, 0, [
        act("crouch", { depth: "partial", hold: 1 }),
        act("kneel", { kind: "sitBack", hold: 2.5 }),
        act("lieDown", { kind: "supine", hold: 1 }),
      ]),
      person("bex", "m1", -1.2, 0, 0, [
        act("sunSalutation"),
        act("stretch", { kind: "triangle", hold: 1.5 }),
      ]),
      person("cas", "f2", 1.2, 0, 0, [
        act("stretch", { kind: "quadriceps", hold: 0.5 }),
        act("stretch", { kind: "neckSide", hold: 0.5 }),
        act("workout", { kind: "chestStretch", hold: 0.3 }),
        act("exercise", { kind: "lungeTwist", count: 2 }),
      ]),
      person("dov", "m2", 3.6, 0, 0, [
        act("sitOnFloor", {}),
        act("seatedFold", { enter: 1.1, hold: 1.5, release: 1.1, bend: [28, 15, 12] }),
        act("hurdlerStretch", { enter: 1.1, hold: 1.5, release: 1.1, side: "right", bend: [22, 12, 10], bent: [38, 18, 116] }),
      ]),
    ],
  ),
  scene(
    {
      id: "partner-stretch",
      title: "Partner stretch",
      summary:
        "A hamstring stretch with a partner: one lies on the back with the right leg raised straight, and the partner walks up and holds the raised calf.",
      setting: "gym",
      roles: { fly: "stretched", gia: "partner" },
      needs: [],
    },
    "partner-stretch",
    [
      person("fly", "m2", 0, 0, 0, [
        act("lieDown", { kind: "supine", hold: 0 }),
        act("pnfHamstring", {
          side: "right", initial: 70, relaxed: 81,
          raise: 1.2, acquire: 2.5, contract: 6, deepen: 0.8, hold: 1.8, release: 1.4,
        }, { anchor: "pnf" }),
      ]),
      person("gia", "f1", 0, 1.3, 180, [
        act(
          "approach",
          { target: at("fly", "calfRight"), at: 0.05 },
          // The helper approaches the calf as the first raised-leg hold begins.
          { sync: { of: "pnf", event: "reachEnd1" } },
        ),
        act("touch", {
          target: at("fly", "calfRight"),
          kind: "hold",
          hold: 10,
        }),
      ]),
    ],
  ),
];

interface ICarryStation {
  x: number;
  z: number;
  height: number;
  side: number;
}

interface IEntityTarget {
  entity: string;
}
