import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineFilmTolerance } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanHandFrame } from "../../authoring/AutoMovieMotionHumanHandFrame";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanPosture } from "../../posture/AutoMovieMotionHumanPosture";
import { prepareReferenceFrameAt } from "../reference-frames/prepareReferenceFrameAt";
import { planHumanHang } from "./planHumanHang";

const OFFSET: number = 10;
const SUBJECT: string = "gym-bar";
const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
const TURN_Y: IAutoMovieQuaternion = {
  x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2,
};
const TURN_Z: IAutoMovieQuaternion = {
  x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2,
};
const SCALE: IAutoMovieVector3 = { x: 1, y: 1, z: 1 };
const ZERO: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
const MATERIAL: IAutoMovieMotionHumanProp = {
  subject: SUBJECT,
  frame: { position: ZERO, rotation: IDENTITY },
  points: {},
  affordances: [
    {
      kind: "bar", id: "left", extent: null,
      frame: { translation: { x: 2, y: 0, z: 0 }, rotation: IDENTITY, scale: SCALE },
    },
    {
      kind: "bar", id: "right", extent: null,
      frame: { translation: { x: 0, y: 0, z: 3 }, rotation: TURN_Z, scale: SCALE },
    },
  ],
};

test("reads the moving rigid bar once for each bilateral placement", async () => {
  const body = await humanFixtureBody("m-average");
  const entry = motionActionContext(body, {}, {
    offset: OFFSET,
    supports: [],
    posture: {
      root: { x: 0, y: 0.2, z: 0 },
      yaw: 0,
      pitch: 0,
      roll: 0,
      joints: { leftUpperArm: [170, 0, 0], rightUpperArm: [170, 0, 0] },
      limbs: {},
    },
  });
  const sides = ["left", "right"] as const;
  const palms = sides.map((side) =>
    AutoMovieMotionHumanHandFrame.prepareOfPose(body, side, "grip"),
  );
  const anchors = palms.map((read) => read(entry.entry.pose).point);
  const affordances: IAutoMovieAffordance[] = sides.map((id, index) => ({
    id,
    kind: "bar",
    frame: { translation: anchors[index]!, rotation: IDENTITY, scale: SCALE },
    extent: null,
  }));
  const calls: number[] = [];
  const reader: IAutoMovieMotionHumanPropReader = {
    prop: { ...MATERIAL, affordances },
    frame(film): IAutoMovieRigidTransform {
      calls.push(film);
      return {
        position: { x: 0.04 * (film - OFFSET - 0.5), y: 0, z: 0 },
        rotation: IDENTITY,
      };
    },
  };
  const context: IAutoMovieMotionHumanActionContext = {
    ...entry,
    prop(subject): IAutoMovieMotionHumanPropReader {
      assert.equal(subject, SUBJECT);
      return reader;
    },
  };
  const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "settle" | "support"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "settle", length: 0.5, fixed: true },
      { name: "support", length: 1, fixed: true },
    ],
  }));
  const plan = requireMotionValue(planHumanHang(context, {
    phases,
    stances: [{
      time: "support",
      holds: sides.map((side) => ({
        effector: { type: "hand", side },
        target: { type: "site", entity: SUBJECT, site: side },
      })),
    }],
  }));

  const preparationReads = calls.slice();
  assert.deepEqual(plan.contacts.map(({ support }) => support), [
    { kind: "prop", subject: SUBJECT, point: "left" },
    { kind: "prop", subject: SUBJECT, point: "right" },
  ]);
  const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
  for (const [second, advance] of [[0.5, 0], [1.5, 0.04], [0.5, 0]] as const) {
    const posed = display(plan.posture(second));
    for (const [index, read] of palms.entries()) {
      const anchor = anchors[index]!;
      near(
        read(posed).point,
        { ...anchor, x: anchor.x + advance },
        AutoMovieEngineFilmTolerance.SELF,
      );
    }
  }
  // A return to the first support second after the last key takes a fresh frame.
  assert.deepEqual(preparationReads, [10.5, 11.5, 10.5]);
  assert.deepEqual(calls, preparationReads);
});

test("keeps lazily replaced hold readers separate at the same film second", async () => {
  const firstReads: number[] = [];
  const nextReads: number[] = [];
  let current = rigid(0, firstReads);
  const context = await occurrence(() => current);
  const left = hold(context, "left");
  const right = hold(context, "right");
  assert.deepEqual(firstReads, []);

  // The parent quarter-turn sends the left site's +X to -Z and the right site's +Z to +X.
  near(left(4).position, { x: 14, y: 1, z: 3 });
  current = rigid(100, nextReads);
  const replaced = right(4);
  near(replaced.position, { x: 117, y: 1, z: 5 });
  nearRotation(replaced.rotation, { x: 0.5, y: 0.5, z: 0.5, w: 0.5 });
  near(left(0).position, { x: 10, y: 1, z: 3 });
  near(right(0).position, { x: 113, y: 1, z: 5 });
  assert.deepEqual(firstReads, [14, 10]);
  assert.deepEqual(nextReads, [14, 10]);
});

test("binds independently moving apparatus sites and never reads their parent's frame", async () => {
  const binding: string[] = [];
  const sampled: [string, number][] = [];
  const articulated: IAutoMovieMotionHumanPropReader = {
    prop: MATERIAL,
    frame(): never {
      throw new Error("Articulated sites supply their own world frames");
    },
    prepareSite(name: string): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>> {
      binding.push(name);
      return (film: number): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError> => {
        sampled.push([name, film]);
        return { success: true, value: {
          position: { x: name === "left" ? film : -film, y: 2, z: 6 },
          rotation: name === "left" ? IDENTITY : TURN_Z,
        } };
      };
    },
  };
  const context = await occurrence(() => articulated);
  const left = hold(context, "left");
  const right = hold(context, "right");
  assert.deepEqual(binding, []);
  for (const t of [4, 0, 4]) {
    const film = OFFSET + t;
    near(left(t).position, { x: film, y: 2, z: 6 });
    const frame = right(t);
    near(frame.position, { x: -film, y: 2, z: 6 });
    nearRotation(frame.rotation, TURN_Z);
  }
  assert.deepEqual(binding, ["left", "right"]);
  assert.deepEqual(sampled, [
    ["left", 14], ["right", 14],
    ["left", 10], ["right", 10],
    ["left", 14], ["right", 14],
  ]);
});

function rigid(origin: number, calls: number[]): IAutoMovieMotionHumanPropReader {
  return {
    prop: MATERIAL,
    frame(film): IAutoMovieRigidTransform {
      calls.push(film);
      return { position: { x: origin + film, y: 1, z: 5 }, rotation: TURN_Y };
    },
  };
}

async function occurrence(
  prop: () => IAutoMovieMotionHumanPropReader,
): Promise<IAutoMovieMotionHumanActionContext> {
  const body = await humanFixtureBody("m-average");
  return {
    ...motionActionContext(body, {}, {
      offset: OFFSET,
      posture: { root: ZERO, yaw: 0, pitch: 0, roll: 0, joints: {}, limbs: {} },
    }),
    prop(subject): IAutoMovieMotionHumanPropReader {
      assert.equal(subject, SUBJECT);
      return prop();
    },
  };
}

function hold(
  context: IAutoMovieMotionHumanActionContext,
  site: string,
): (t: number) => IAutoMovieRigidTransform {
  const read: ReturnType<typeof prepareReferenceFrameAt> =
    prepareReferenceFrameAt(context, { target: { type: "site", entity: SUBJECT, site } });
  return (t: number): IAutoMovieRigidTransform => requireMotionValue(read(t));
}

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3, tolerance: number = 1e-12): void {
  assert(
    Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) < tolerance,
    `${JSON.stringify(actual)} is outside ${tolerance} of ${JSON.stringify(expected)}`,
  );
}

function nearRotation(actual: IAutoMovieQuaternion, expected: IAutoMovieQuaternion): void {
  near(actual, expected);
  assert(Math.abs(actual.w - expected.w) < 1e-12);
}
