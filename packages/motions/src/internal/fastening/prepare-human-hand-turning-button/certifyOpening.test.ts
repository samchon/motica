import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineFilmTolerance } from "@automovie/engine";
import type {
  IAutoMoviePhysicalShapeBounds,
  IAutoMovieVector3,
} from "@automovie/interface";

import { certifyOpening } from "./certifyOpening";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

const FILM: number = AutoMovieEngineFilmTolerance.RIGID;
// A 20 by 10 mm slot standing on its local origin in the plane z = 0.
const WIDTH: number = 0.02;
const HEIGHT: number = 0.01;
// A 6 by 4 by 2 mm box.
const SIZE: IAutoMovieVector3 = { x: 0.003, y: 0.002, z: 0.001 };
// 5 mm behind and ahead of the plane, 5 mm up the slot.
const BEHIND: IAutoMovieVector3 = { x: 0, y: 0.005, z: -0.005 };
const AHEAD: IAutoMovieVector3 = { x: 0, y: 0.005, z: 0.005 };
// The box's offset from the slot's centre line where its side meets the
// slot's side less the film.
const SIDE: number = WIDTH / 2 - SIZE.x + FILM;

interface IStroke {
  read: (share: number) => IAutoMoviePhysicalShapeBounds.IResult;
  travel: IAutoMovieVector3;
  reads: number[];
}

/** The exact bounds of the box translating from one centre to another. */
function stroke(from: IAutoMovieVector3, to: IAutoMovieVector3): IStroke {
  const reads: number[] = [];
  return {
    reads,
    // A translation's travel per unit share bounds every vertex.
    travel: {
      x: Math.abs(to.x - from.x),
      y: Math.abs(to.y - from.y),
      z: Math.abs(to.z - from.z),
    },
    read: (share: number): IAutoMoviePhysicalShapeBounds.IResult => {
      reads.push(share);
      const at = (axis: "x" | "y" | "z"): number =>
        from[axis] + (to[axis] - from[axis]) * share;
      return {
        min: { x: at("x") - SIZE.x, y: at("y") - SIZE.y, z: at("z") - SIZE.z },
        max: { x: at("x") + SIZE.x, y: at("y") + SIZE.y, z: at("z") + SIZE.z },
      };
    },
  };
}

/** A closing stroke from behind the plane to ahead of it. */
function closing(fromX: number, toX: number = fromX, y: number = BEHIND.y): IStroke {
  return stroke({ ...BEHIND, x: fromX, y }, { ...AHEAD, x: toX, y });
}

function certify(value: IStroke, direction: "close" | "open" = "close"): ReturnType<typeof certifyOpening> {
  return certifyOpening("slot", WIDTH, HEIGHT, direction, value.travel, value.read);
}

function refused(run: () => Parameters<typeof readMotionFinding>[0]): void {
  const error: ReturnType<typeof readMotionFinding> = readMotionFinding(run());
  assert.equal(error.kind, "affordance");
  assert.equal(error.axis, "fastener.opening");
  assert.equal(error.value, "slot");
}

describe("certifyOpening", () => {
  test("certifies a box that passes inside the slot in one span", () => {
    const straight: IStroke = closing(0);
    requireMotionValue(certify(straight));
    // Clear of the slot's sides for the whole stroke, one span suffices.
    assert.deepStrictEqual(straight.reads, [0, 1]);
    // Opening runs the stroke from ahead of the plane to behind it.
    requireMotionValue(certify(stroke(AHEAD, BEHIND), "open"));
  });

  test("advances in order while a drifting box stays inside the slot", () => {
    // 12 mm of sideways drift keeps the 3 mm half width inside the 10 mm one.
    const drifting: IStroke = closing(-0.006, 0.006);
    requireMotionValue(certify(drifting));
    // After both ends, each span is read where the previous one ended.
    const advances: number[] = drifting.reads.slice(2);
    assert.notEqual(advances.length, 0);
    advances.forEach((share: number, i: number): void =>
      assert.ok(share > (advances[i - 1] ?? 0) && share < 1),
    );
  });

  test("permits the film of intrusion past each edge of the slot", () => {
    for (const side of [1, -1]) {
      requireMotionValue(certify(closing(side * (SIDE - 1e-4))));
      refused(() => certify(closing(side * (SIDE + 1e-4))));
    }
    // The box's top past the slot's top, and its foot below the slot's foot.
    requireMotionValue(certify(closing(0, 0, HEIGHT - SIZE.y + FILM - 1e-4)));
    refused(() => certify(closing(0, 0, HEIGHT - SIZE.y + FILM + 1e-4)));
    requireMotionValue(certify(closing(0, 0, SIZE.y - FILM + 1e-4)));
    refused(() => certify(closing(0, 0, SIZE.y - FILM - 1e-4)));
  });

  test("refuses a box that drifts past the slot's side as it crosses", () => {
    // Drifting 24 mm sideways crosses the plane 12 mm off centre.
    refused(() => certify(closing(0, 0.024)));
  });

  test("refuses a stroke that starts or ends in the plane", () => {
    // The start already straddles the plane.
    refused(() => certify(stroke({ ...BEHIND, z: -0.0005 }, AHEAD)));
    // The end still straddles it.
    refused(() => certify(stroke(BEHIND, { ...AHEAD, z: 0.0005 })));
    // Opening reads the closing stroke backwards.
    refused(() => certify(stroke(BEHIND, AHEAD), "open"));
  });
});
