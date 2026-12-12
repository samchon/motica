import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieMotionFrameTargetWorld, IAutoMovieRigidTransform } from "@automovie/interface";
import type { AutoMovieMotionHumanObject, AutoMovieMotionHumanTextile } from "@automovie/motions";

import type { IPlaygroundComposition } from "../../playground/structures/IPlaygroundComposition";
import { SceneArchetype } from "../package/SceneArchetype";
import type { IScene } from "../structures/IScene";
import { SceneBuild } from "./SceneBuild";

const { act, object, person, scene } = SceneBuild;
const TOP = SceneBuild.COUNTER_TOP;
const BAR = 1.067;
const ROTATION = { x: 0, y: 0, z: 0, w: 1 };

/** Take coordinates are authored in world metres. */
function at(x: number, y: number, z: number): IAutoMovieMotionFrameTargetWorld {
  return { type: "world", transform: { position: { x, y, z }, rotation: ROTATION } };
}

function textile(
  subject: string,
  producer: "createCloth" | "createCord",
  model: string,
  x: number, y: number, z: number, yaw: number,
  dimensions: NonNullable<IPlaygroundComposition.IObject["params"]>,
  soft: AutoMovieMotionHumanObject.ITextile,
): IPlaygroundComposition.IObject {
  return { ...object(subject, producer, model, x, z, yaw, y, dimensions), soft };
}

/** An authored native material discretization at stations with a flat support. */
function grid(columns: number, rows: number, height: number, step: number, speed: number): AutoMovieMotionHumanObject.ITextile {
  return {
    columns, rows, friction: 0.4,
    solver: {
      fixedStepDuration: step, referenceSpeed: speed, maxSteps: 7200,
      gravity: { x: 0, y: -9.80665, z: 0 }, drag: 1.2, iterations: 6,
      stiffness: { structural: 0.95, shear: 0.7, bend: 0.12 },
      compliance: { structural: 0.000001, shear: 0.000015, bend: 0.0006 },
    },
    colliders: [{ kind: "plane", id: "station", normal: { x: 0, y: 1, z: 0 }, offset: height }],
  };
}

function spread(x: number, width: number, height: number, forward: number): AutoMovieMotionHumanTextile.Hands<IAutoMovieMotionFrameTargetWorld> {
  return { left: at(x + width / 2, height, forward), right: at(x - width / 2, height, forward) };
}

const TOWEL_X = -3;
const TOWEL_WIDTH = 0.6;
const TOWEL_LENGTH = 1.2;
const TOWEL_THICKNESS = 0.004;
const TOWEL_Z = 0.39;
const TOWEL = textile("towel", "createCloth", "towel", TOWEL_X, TOP, TOWEL_Z, 90,
  { width: TOWEL_WIDTH, length: TOWEL_LENGTH, thickness: TOWEL_THICKNESS },
  { ...grid(7, 5, TOP, 1 / 120, 1), anchors: [
    { id: "far-left", particle: 28, position: null },
    { id: "far-right", particle: 0, position: null },
  ] },
);
const TOWEL_EDGE = spread(TOWEL_X, TOWEL_LENGTH / 2,
  TOP + TOWEL_THICKNESS / 2, TOWEL_Z - TOWEL_WIDTH / 2);

const STAFF_TOP = 0.734;
const STAFF = object("staff", "createCloth", "flag", -0.22, 0.26, 0, STAFF_TOP,
  { width: 0.6, length: 0.95, staffLength: 1.6, staffDiameter: 0.026 });
const FLAG = textile("flag", "createCloth", "flag", STAFF.x, STAFF_TOP, STAFF.z, STAFF.yaw,
  STAFF.params!, { ...grid(7, 9, 0, 1 / 120, 1), staff: STAFF.subject });
const roll = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 });
const GRIP: number = SceneArchetype.model(STAFF).affordance("grip").frame.translation.y;

/** Pose the staff around the gripped contact rather than the bottom of the shaft. */
function staffPose(x: number, y: number, z: number, degrees: number): IAutoMovieRigidTransform {
  const rotation = roll(degrees);
  const offset = AutoMovieEngineQuaternion.rotateVector(rotation, { x: 0, y: GRIP, z: 0 });
  return { position: { x: x - offset.x, y: y - offset.y, z }, rotation };
}

const SHEET_X = 3;
const SHEET_WIDTH = 1.68;
const SHEET_LENGTH = 2.44;
const SHEET_THICKNESS = 0.0004;
const SHEET_EDGE = 0.24;
const SHEET = textile("sheet", "createCloth", "sheet", SHEET_X, BAR,
  SHEET_EDGE + SHEET_LENGTH / 2, 0,
  { width: SHEET_WIDTH, length: SHEET_LENGTH, thickness: SHEET_THICKNESS }, grid(7, 11, BAR, 1 / 120, 2));
const SHEET_GRIPS = spread(SHEET_X, SHEET_WIDTH / 3, BAR + SHEET_THICKNESS / 2, SHEET_EDGE);

const ROPE_X = 6;
const ROPE_DEPTH = 0.3;
const ROPE_DIAMETER = 0.02;
const ROPE = textile("rope", "createCord", "rope", ROPE_X + 1.1, BAR, ROPE_DEPTH, 0,
  { length: 3, diameter: ROPE_DIAMETER }, grid(1, 31, BAR, 1 / 180, 0.7));
const ROPE_GRIPS = spread(ROPE_X, 0.4, BAR + ROPE_DIAMETER / 2, ROPE_DEPTH);

const SHOE = object("shoe", "createLaceUpShoe", undefined, ROPE_X, 0.49, 0, BAR);
const SHOE_MODEL = SceneArchetype.model(SHOE);
const LEFT_EYE = SHOE_MODEL.affordance("laceLeft").frame.translation;
const RIGHT_EYE = SHOE_MODEL.affordance("laceRight").frame.translation;
const LACE_Z = SHOE.z + (LEFT_EYE.z + RIGHT_EYE.z) / 2;
const LACE_HEIGHT = BAR + (LEFT_EYE.y + RIGHT_EYE.y) / 2;
const LACE_DIAMETER = 0.0048;
const LACE = textile("lace", "createCord", "lace", ROPE_X, BAR, LACE_Z, 0,
  { length: 1, diameter: LACE_DIAMETER }, { ...grid(1, 81, BAR, 1 / 480, 0.85), anchors: [
    { id: "left-eye", particle: 38, position: null,
      binding: { kind: "node", node: SHOE.subject, offset: LEFT_EYE } },
    { id: "right-eye", particle: 42, position: null,
      binding: { kind: "node", node: SHOE.subject, offset: RIGHT_EYE } },
  ] });
const LACE_GRIPS = spread(ROPE_X, 0.95, BAR + LACE_DIAMETER / 2, LACE_Z);

export const SCENE_CLOTH_AND_ROPE: IScene = scene(
  {
    id: "cloth-and-rope", title: "Cloth and rope", setting: "work", needs: [],
    summary: "A towel folded, a flag waved, a sheet shaken out, a rope pulled and a shoelace tied.",
    roles: { folder: "folds the towel", waver: "waves the flag", shaker: "shakes the sheet", cord: "pulls the rope and ties the lace" },
  },
  "cloth-and-rope",
  [
    person("folder", "f1", TOWEL_X, 0, 0, [act("foldTowel", {
      prop: TOWEL.subject, approach: 0.5, hold: 0.55, withdraw: 0.4,
      grasp: { left: { particle: 27, at: TOWEL_EDGE.left }, right: { particle: 13, at: TOWEL_EDGE.right } },
      lift: { seconds: 0.42, to: spread(TOWEL_X, 0.58, 1.26, 0.29) },
      fold: { seconds: 0.55, to: spread(TOWEL_X, 0.58, 1.17, 0.5) },
    })]),
    person("waver", "m1", 0, 0, 0, [
      act("pickUp", { prop: STAFF.subject, hand: "right", handle: "grip", lift: 0.06 }),
      act("waveFlag", {
        flag: FLAG.subject, staff: STAFF.subject, side: "right", frame: at(0, 0, 0),
        outward: { seconds: 0.45, pose: staffPose(-0.45, 1.22, 0.29, 28) },
        inward: { seconds: 0.55, pose: staffPose(-0.03, 1.3, 0.38, -28) },
        settle: { seconds: 0.45, pose: staffPose(-0.26, 1.25, 0.3, 0) },
      }),
    ]),
    person("shaker", "m2", SHEET_X, 0, 0, [act("shakeSheet", {
      prop: SHEET.subject, approach: 0.48, hold: 0.4, withdraw: 0.5,
      grasp: { left: { particle: 4, at: SHEET_GRIPS.left }, right: { particle: 2, at: SHEET_GRIPS.right } },
      open: { seconds: 0.45, to: spread(SHEET_X, 0.6, 1.39, 0.2) },
      snap: { seconds: 0.29, to: spread(SHEET_X, 0.6, 1.18, 0.47) },
      catch: { seconds: 0.4, to: spread(SHEET_X, 0.58, 1.29, 0.33) },
    })]),
    person("cord", "f2", ROPE_X, 0, 0, [
      act("pullRope", {
        prop: ROPE.subject, approach: 0.45, hold: 0.28, withdraw: 0.38,
        grasp: { left: { particle: 24, at: ROPE_GRIPS.left }, right: { particle: 28, at: ROPE_GRIPS.right } },
        pull: { seconds: 0.6, to: spread(ROPE_X, 0.4, 1.21, 0.14) },
      }),
      act("tieShoelace", {
        prop: LACE.subject, approach: 0.5, hold: 0.46, withdraw: 0.42,
        grasp: { left: { particle: 2, at: LACE_GRIPS.left }, right: { particle: 78, at: LACE_GRIPS.right } },
        cross: { seconds: 0.62, to: { left: at(ROPE_X - 0.11, LACE_HEIGHT + 0.11, LACE_Z - 0.08),
          right: at(ROPE_X + 0.11, LACE_HEIGHT + 0.015, LACE_Z + 0.04) } },
        thread: { seconds: 0.58, to: { left: at(ROPE_X - 0.10, LACE_HEIGHT + 0.015, LACE_Z + 0.095),
          right: at(ROPE_X + 0.06, LACE_HEIGHT + 0.1, LACE_Z - 0.10) } },
        cinch: { seconds: 0.64, to: spread(ROPE_X, 0.6, LACE_HEIGHT + 0.025, LACE_Z - 0.04) },
      }),
    ]),
  ],
  [
    TOWEL, STAFF, FLAG, SHEET, ROPE, SHOE, LACE,
    object("towel-bench", "createTable", "counter", TOWEL_X, TOWEL_Z, 0, 0, { length: 1.3, depth: 0.625 }),
    object("flag-table", "createTable", "dining", -0.22, 0.65, 0, 0, { height: STAFF_TOP }),
    ...[0.65, 1.49, 2.33].map((z, i) => object(`sheet-bench-${i}`, "createTable", "bar", SHEET_X, z, 0, 0, { length: 1.7, depth: 0.84 })),
    ...[6.35, 7.9].map((x, i) => object(`cord-bench-${i}`, "createTable", "bar", x, 0.54, 0, 0, { length: 1.55, depth: 0.84 })),
  ],
);
