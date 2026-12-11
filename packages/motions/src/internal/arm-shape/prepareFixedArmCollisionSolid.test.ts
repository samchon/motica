import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEnginePhysics,
  type AutoMovieEnginePhysicsGjkTypes,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanArmGeometry,
  IAutoMoviePhysicalShape,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { ZERO } from "../reference-frames/ZERO";
import { prepareFixedArmCollisionSolid } from "./prepareFixedArmCollisionSolid";

const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };

function frameWith(
  shape: IAutoMoviePhysicalShape,
  x: number,
): IAutoMovieMotionHumanArmGeometry.IFrame {
  const bounds: IAutoMovieMotionHumanArmGeometry.IFrameBoundsEntry = {
    centre: ZERO,
    radius: 0,
  };
  return {
    reach: { upper: 0, lower: 0, hand: 0 },
    parent: { position: ZERO, rotation: IDENTITY },
    tip: ZERO,
    surface: [],
    bounds: { upper: bounds, lower: bounds, hand: bounds },
    related: [],
    resting: [],
    colliders: [],
    shapes: [
      {
        bone: "chest",
        part: 0,
        pose: { position: { x, y: 0, z: 0 }, rotation: IDENTITY },
        shape,
        centre: { x: x + 0.5, y: 0.5, z: 0.5 },
        radius: 1,
      },
    ],
    body: [],
  };
}

describe("prepareFixedArmCollisionSolid", () => {
  test("shares shape preparation and reads each placed solid on demand", () => {
    const unitCubePoints: IAutoMovieVector3[] = [0, 1].flatMap((x) =>
      [0, 1].flatMap((y) => [0, 1].map((z) => ({ x, y, z }))),
    );
    let pointsReadsA: number = 0;
    const sharedHull: IAutoMoviePhysicalShape = {
      id: "fixed-cube-a",
      material: "wood",
      kind: "hull",
      transform: { position: ZERO, rotation: IDENTITY },
      get points(): IAutoMovieVector3[] {
        pointsReadsA++;
        return unitCubePoints;
      },
    };

    let placements: number = 0;
    function counted(x: number): IAutoMovieMotionHumanArmGeometry.IShape {
      const shape: IAutoMovieMotionHumanArmGeometry.IShape = frameWith(sharedHull, x).shapes[0]!;
      return {
        ...shape,
        get pose(): IAutoMovieMotionHumanArmGeometry.IShape["pose"] {
          ++placements;
          return shape.pose;
        },
      };
    }
    const origin: IAutoMovieMotionHumanArmGeometry.IShape = counted(0);
    const bind: ReturnType<typeof prepareFixedArmCollisionSolid> =
      prepareFixedArmCollisionSolid();
    const solidAt0: ReturnType<typeof bind> = bind(origin);
    const otherConsumer: ReturnType<typeof bind> = bind(origin);
    const solidAt5: ReturnType<typeof bind> = bind(counted(5));
    // A screened-out placement never reaches a certificate.
    bind(counted(10));
    assert.equal(placements, 0);
    assert.equal(pointsReadsA, 0);
    const first0: AutoMovieEnginePhysicsGjkTypes.ISolid = solidAt0();
    assert.equal(placements, 1);
    const readsAfterFirst: number = pointsReadsA;
    assert.ok(readsAfterFirst > 0);

    // Repeated reads return the cached world solid instance; the two poses stay distinct.
    const second0: AutoMovieEnginePhysicsGjkTypes.ISolid = solidAt0();
    const first5: AutoMovieEnginePhysicsGjkTypes.ISolid = solidAt5();
    assert.equal(first0, second0);
    assert.equal(first0, otherConsumer(), "one placement across certificates");
    assert.notEqual(first0, first5);
    assert.equal(solidAt5(), first5);
    assert.equal(solidAt0(), first0);
    assert.equal(placements, 2);

    // Verify world placement via GJK distance between the two placed cubes:
    // [0, 1] vs [5, 6] along X -> exact clearance = 4 m.
    const gjk: ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalShapeGjk> =
      AutoMovieEnginePhysics.preparePhysicalShapeGjk();
    assert.ok(Math.abs(gjk(first0, first5).lower - 4) <= 1e-12);
    assert.equal(pointsReadsA, readsAfterFirst);

    // Distinct shape instance prepares independently.
    let pointsReadsB: number = 0;
    const distinctHull: IAutoMoviePhysicalShape = {
      id: "fixed-cube-b",
      material: "wood",
      kind: "hull",
      transform: { position: ZERO, rotation: IDENTITY },
      get points(): IAutoMovieVector3[] {
        pointsReadsB++;
        return [0, 2].flatMap((x) =>
          [0, 2].flatMap((y) => [0, 2].map((z) => ({ x, y, z }))),
        );
      },
    };
    const solidBig: ReturnType<typeof bind> = bind(frameWith(distinctHull, 5).shapes[0]!);
    assert.equal(pointsReadsB, 0);
    const firstBig: AutoMovieEnginePhysicsGjkTypes.ISolid = solidBig();
    assert.ok(pointsReadsB > 0);
    // [0, 1] vs [5, 7] -> clearance = 4 m; [0, 2] at x=5 vs [0, 1] at x=5 overlap (lower <= 0).
    assert.ok(Math.abs(gjk(first0, firstBig).lower - 4) <= 1e-12);
    assert.ok(gjk(first5, firstBig).lower <= 0);
    const independent: ReturnType<typeof bind> =
      prepareFixedArmCollisionSolid()(origin);
    assert.equal(pointsReadsA, readsAfterFirst);
    assert.notEqual(independent(), first0);
    assert.equal(pointsReadsA, 2 * readsAfterFirst);
    assert.equal(placements, 3);
  });

  test("retains the first structural error from the reader", () => {
    const failure: Error = new Error("corrupt hull vertices");
    let reads: number = 0;
    const throwingHull: IAutoMoviePhysicalShape = {
      id: "bad-hull",
      material: "wood",
      kind: "hull",
      get points(): IAutoMovieVector3[] {
        ++reads;
        throw failure;
      },
      transform: { position: ZERO, rotation: IDENTITY },
    };
    const bind: ReturnType<typeof prepareFixedArmCollisionSolid> =
      prepareFixedArmCollisionSolid();
    const frame: IAutoMovieMotionHumanArmGeometry.IFrame = frameWith(throwingHull, 0);
    const reader: ReturnType<typeof bind> = bind(frame.shapes[0]!);
    assert.equal(reads, 0);
    assert.throws(reader, (error: unknown): boolean => error === failure);
    assert.throws(reader, (error: unknown): boolean => error === failure);
    assert.throws(bind(frame.shapes[0]!), (error: unknown): boolean => error === failure);
    assert.equal(reads, 1);
  });
});
