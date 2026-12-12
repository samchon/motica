import assert from "node:assert/strict";
import type { IAutoMovieVector3 } from "@automovie/interface";
import { describe, test } from "vitest";
import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import { QUADRUPED_CAUDAL_LIMIT } from "./QUADRUPED_CAUDAL_LIMIT";
import { QUADRUPED_TAIL_REST } from "./QUADRUPED_TAIL_REST";
import { drapeQuadrupedTail } from "./drapeQuadrupedTail";

const LATERAL: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };
const REARWARD: IAutoMovieVector3 = { x: 0, y: 0, z: -1 };
const RADII: readonly number[] = [0.02, 0.02, 0.02];

/** Level ground at a height. */
function floor(y: number): () => AutoMovieArchetypeQuadrupedFooting.ISurface {
  return (): AutoMovieArchetypeQuadrupedFooting.ISurface => ({ point: { x: 0, y, z: 0 }, normal: { x: 0, y: 1, z: 0 } });
}

/** Three 0.2 m bars hanging straight down from a dock 0.55 m up. */
function hanging(): IAutoMovieVector3[] {
  return [0.55, 0.35, 0.15, -0.05].map((y: number): IAutoMovieVector3 => ({ x: 0, y, z: -0.3 }));
}

describe("drapeQuadrupedTail", (): void => {
  test("leaves a tail the ground does not reach", (): void => {
    const points: IAutoMovieVector3[] = hanging();
    assert.deepEqual(drapeQuadrupedTail(points, RADII, LATERAL, REARWARD, floor(-0.2)), [0, 0, 0]);
    assert.deepEqual(points, hanging());
  });

  test("rests a far end the ground reaches on it, trailing within the caudal bound", (): void => {
    const points: IAutoMovieVector3[] = hanging();
    const turns: number[] = drapeQuadrupedTail(points, RADII, LATERAL, REARWARD, floor(0));
    // The first two bars end above the ground; the last bar's end, 5 cm under it, turns about its joint 0.15 m up.
    assert.deepEqual(turns.slice(0, 2), [0, 0]);
    const expected: number = Math.acos((0.15 - RADII[2]! - QUADRUPED_TAIL_REST) / 0.2);
    assert.ok(expected < (QUADRUPED_CAUDAL_LIMIT * Math.PI) / 180);
    assert.ok(Math.abs(turns[2]! - expected) <= 1e-12, `${turns[2]}`);
    assert.ok(Math.abs(points[3]!.y - RADII[2]! - QUADRUPED_TAIL_REST) <= 1e-12, `${points[3]!.y}`);
    // It trails: the end swings behind its joint, not forward under the body, and the bar keeps its length.
    assert.ok(points[3]!.z < points[2]!.z);
    assert.ok(Math.abs(Math.hypot(points[3]!.y - points[2]!.y, points[3]!.z - points[2]!.z) - 0.2) <= 1e-12);
  });

  test("stops a bar at the caudal bound when resting its end would turn it further", (): void => {
    const points: IAutoMovieVector3[] = hanging();
    // Ground 0.1 m up: the last bar would need about 82 degrees to rest its end.
    const turns: number[] = drapeQuadrupedTail(points, RADII, LATERAL, REARWARD, floor(0.1));
    assert.ok(Math.abs(turns[2]! - (QUADRUPED_CAUDAL_LIMIT * Math.PI) / 180) <= 1e-12, `${turns[2]}`);
  });
});
