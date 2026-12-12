import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { beforeAll, describe, test } from "vitest";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareStandPosture } from "../locomotion/prepareStandPosture";
import { point as seatedPoint } from "../seated-placement/seated/point";
import { prepareRoot as seatedPrepareRoot } from "../seated-placement/seated/prepareRoot";
import { prepareHumanSlotFrame } from "./prepareHumanSlotFrame";

describe("prepareHumanSlotFrame", () => {
  let body: IAutoMovieMotionHumanBody;
  let base: IAutoMovieMotionHumanActionContext<object>;
  beforeAll(async () => {
    body = await humanFixtureBody("m-average");
    base = motionActionContext(body, {}, {
      subject: "a",
      posture: prepareStandPosture(body)({ x: 0, y: 0, z: 0 }, 0),
    });
  });

  test("seats the socket where the seat's frame places it, facing the seat's +Z", () => {
    const seat: IAutoMovieRigidTransform = {
      position: { x: 2, y: 0.45, z: 1 },
      rotation: turn({ x: 0, y: 1, z: 0 }, 90),
    };
    const root = prepareHumanSlotFrame(at(base, seat), { entity: "chair", site: "seat", posture: "seat" });
    const heading = { yaw: 90, pitch: 0, roll: 0 };
    const socket: IAutoMovieVector3 = seatedPoint(body, { at: seat.position, ...heading });
    near(root.position, seatedPrepareRoot(body)(socket, heading), 1e-9);
    nearRotation(root.rotation, seat.rotation, 1e-9);
  });

  test("stands back from the site along its flattened +Y by the forearm and hand, facing it", () => {
    const root = prepareHumanSlotFrame(at(base, HANDLE), { entity: "door", site: "handle", posture: "stand" });
    const reach: number = body.measure.forearm + body.measure.hand;
    const floor: number =
      Math.min(base.entry.feet.left.ankle.y, base.entry.feet.right.ankle.y) - body.measure.ankleHeight;
    near(root.position, { x: 0, y: floor + body.measure.hipHeight, z: 3 - reach }, 1e-9);
    nearRotation(root.rotation, { x: 0, y: 0, z: 0, w: 1 }, 1e-9);
  });

  test("kneels lower than it stands by the shank, at the same place and heading", () => {
    const standing = prepareHumanSlotFrame(at(base, HANDLE), { entity: "door", site: "handle", posture: "stand" });
    const kneeling = prepareHumanSlotFrame(at(base, HANDLE), { entity: "door", site: "handle", posture: "kneel" });
    assert.ok(Math.abs(kneeling.position.y - (standing.position.y - body.measure.shank)) < 1e-12);
    assert.equal(kneeling.position.x, standing.position.x);
    assert.equal(kneeling.position.z, standing.position.z);
    assert.deepStrictEqual(kneeling.rotation, standing.rotation);
  });

  test("approaches along world +Z a site whose +Y points straight up", () => {
    const up: IAutoMovieRigidTransform = { position: { x: 1, y: 1, z: 1 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
    const root = prepareHumanSlotFrame(at(base, up), { entity: "box", site: "lid", posture: "stand" });
    const reach: number = body.measure.forearm + body.measure.hand;
    assert.ok(Math.abs(root.position.x - 1) < 1e-12);
    assert.ok(Math.abs(root.position.z - (1 + reach)) < 1e-12);
  });
});

/** A handle 1 m up at z = 3 whose +Y points along world -Z. */
const HANDLE: IAutoMovieRigidTransform = {
  position: { x: 0, y: 1, z: 3 },
  rotation: turn({ x: 1, y: 0, z: 0 }, -90),
};

/** The context with one prop whose every site reads at `frame`. */
function at(
  context: IAutoMovieMotionHumanActionContext<object>,
  frame: IAutoMovieRigidTransform,
): IAutoMovieMotionHumanActionContext<object> {
  const reader: IAutoMovieMotionHumanPropReader = {
    prop: { subject: "thing", frame, points: {} },
    frame: (): IAutoMovieRigidTransform => frame,
    prepareSite: (): (() => IAutoMovieResult.ISuccess<IAutoMovieRigidTransform, IAutoMovieMotionError>) => (): IAutoMovieResult.ISuccess<IAutoMovieRigidTransform, IAutoMovieMotionError> => ({ success: true, value: frame }),
  };
  return {
    ...context,
    performer: (): never => {
      throw new Error("no performer");
    },
    prop: (): IAutoMovieMotionHumanPropReader => reader,
  };
}

/** A rotation of `degrees` about `axis`. */
function turn(axis: IAutoMovieVector3, degrees: number): IAutoMovieQuaternion {
  return AutoMovieEngineQuaternion.prepareAxisAngle(axis)(degrees);
}

/** Assert two points agree within `tolerance` on every axis. */
function near(a: IAutoMovieVector3, b: IAutoMovieVector3, tolerance: number): void {
  for (const axis of ["x", "y", "z"] as const)
    assert.ok(Math.abs(a[axis] - b[axis]) <= tolerance, `${axis}: ${a[axis]} vs ${b[axis]}`);
}

/** Assert two rotations agree within `tolerance`, either sign. */
function nearRotation(a: IAutoMovieQuaternion, b: IAutoMovieQuaternion, tolerance: number): void {
  const dot: number = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w;
  assert.ok(1 - Math.abs(dot) <= tolerance, `rotation dot ${dot}`);
}
