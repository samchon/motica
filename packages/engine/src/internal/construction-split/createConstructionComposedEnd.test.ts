import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import { createConstructionComposedEnd } from "./createConstructionComposedEnd";
import type {
  IAutoMovieResult,
  AutoMovieVector3Tuple,
  IAutoMovieConstructionComposedEnd,
  IAutoMovieGeometryError,
} from "@automovie/interface";


const turn: number = 2 * Math.PI;

function section(
  center: number,
  lean: number,
  width: number = 9,
  height: number = width,
): IAutoMovieConstructionComposedEnd.ISection {
  return {
    name: `section ${center}`,
    axis: [Math.sin(lean), 0, Math.cos(lean)],
    at: (phase: number) => ({
      success: true,
      value: {
        point: [center + width * Math.cos(phase), height * Math.sin(phase), 0],
        first: [-width * Math.sin(phase), height * Math.cos(phase), 0],
      },
    }),
  };
}

function compose(
  sections: IAutoMovieConstructionComposedEnd.ISection[],
): IAutoMovieResult<IAutoMovieConstructionComposedEnd.IComposition, IAutoMovieGeometryError, null> {
  return createConstructionComposedEnd({
    point: [0, 0, 0],
    normal: [0, 0, 1],
    sections,
    samples: 32,
  });
}

function admitted(
  sections: IAutoMovieConstructionComposedEnd.ISection[],
): IAutoMovieConstructionComposedEnd.IComposition {
  const result = compose(sections);
  if (!result.success) assert.fail(readGeometryFailureReason(result));
  return result.value;
}

function close(actual: readonly number[], expected: readonly number[]): void {
  assert.equal(actual.length, expected.length);
  actual.forEach((value: number, index: number): void => {
    assert.ok(Math.abs(value - expected[index]!) <= 1e-9, `component ${index}: ${value}`);
  });
}

describe("createConstructionComposedEnd", () => {
  test("finds the forks, retained lobes and seam frames of three intersecting circles", () => {
    const result = admitted([section(-14, -0.2), section(0, 0), section(14, 0.2)]);
    // The radical lines bisect the 14 mm centre spacing.
    const y: number = Math.sqrt(9 ** 2 - 7 ** 2);
    const phase: number = Math.atan2(y, 7);
    const lobes: [number, number][][] = [
      [[phase, turn - phase]],
      [[phase, Math.PI - phase], [Math.PI + phase, turn - phase]],
      [[Math.PI + phase, turn + Math.PI - phase]],
    ];
    assert.deepEqual(result.lobes.map((lobe) => lobe.length), [1, 2, 1]);
    result.lobes.forEach((lobe, index: number): void => {
      close(lobe.flat(), lobes[index]!.flat());
    });
    for (const [index, x, angle] of [[0, -7, 0.1], [1, 7, -0.1]] as const) {
      const seam = result.seams[index]!;
      close(seam.normal, [Math.cos(angle), 0, Math.sin(angle)]);
      close(seam.heading, [-Math.sin(angle), 0, Math.cos(angle)]);
      for (const [forkIndex, direction] of [[0, 1], [1, -1]] as const) {
        const fork = seam.forks[forkIndex];
        close(fork.point, [x, direction * y, 0]);
        for (const edge of [0, 1] as const) {
          const expected: number = edge === 0 ? direction * phase : direction * (Math.PI - phase);
          const delta: number = fork.phases[edge] - expected;
          assert.ok(Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) <= 1e-9);
        }
      }
    }
  });

  test("updates the seam when the middle section or outer tilt changes", () => {
    const wider = admitted([section(-14, -0.5), section(0, 0, 11), section(14, 0.2)]);
    const x: number = (14 ** 2 + 9 ** 2 - 11 ** 2) / 28 - 14;
    const y: number = Math.sqrt(9 ** 2 - (x + 14) ** 2);
    close(wider.seams[0]!.forks[0].point, [x, y, 0]);
    close(wider.seams[0]!.forks[1].point, [x, -y, 0]);
    close(wider.seams[0]!.normal, [Math.cos(0.25), 0, Math.sin(0.25)]);

    const oval = admitted([section(-14, -0.2), section(0, 0, 9, 6), section(14, 0.2)]);
    for (const [index, center] of [[0, -14], [1, 14]] as const)
      for (const fork of oval.seams[index]!.forks) {
        const [px, py] = fork.point;
        assert.ok(Math.abs(Math.hypot(px - center, py) - 9) <= 1e-9);
        assert.ok(Math.abs((px / 9) ** 2 + (py / 6) ** 2 - 1) <= 1e-9);
      }
  });

  test("joins exposed outline pieces at the forks and reads their distance", () => {
    const { pieces, at, distance } = admitted([section(-14, 0), section(0, 0), section(14, 0)]).outline;
    assert.deepEqual(pieces.map((piece) => piece.section), [0, 1, 2, 1]);
    const y: number = Math.sqrt(32);
    const ends: AutoMovieVector3Tuple[] = [[-7, y, 0], [-7, -y, 0], [7, -y, 0], [7, y, 0]];
    for (let index: number = 0; index < pieces.length; index++) {
      const start = requireGeometryValue(at(index));
      const previous = requireGeometryValue(at(((index + pieces.length - 1) % pieces.length) + 1 - 1e-13));
      close(start.point, ends[index]!);
      close(start.point, previous.point);
      const determinant: number = start.first[0] * previous.first[1] - start.first[1] * previous.first[0];
      assert.ok(Math.abs(determinant) > Math.hypot(...start.first) * Math.hypot(...previous.first) / 2);
    }
    const middle = requireGeometryValue(at(0.5));
    close(middle.point, [-23, 0, 0]);
    close(middle.first, [0, -9 * (turn - 2 * Math.atan2(y, 7)), 0]);
    const samples: [AutoMovieVector3Tuple, number][] = [
      [[0, 23, 0], 14],
      [[23, 0, 0], 0],
      [[-23, 0, 0], 0],
      [[0, 9, 0], 0],
      [[0, -9, 0], 0],
      [[-7, 8, 0], Math.hypot(7, 8) - 9],
      [[0, 0, 0], 9],
    ];
    for (const [point, expected] of samples)
      assert.ok(Math.abs(requireGeometryValue(distance(point)) - expected) <= 1e-9);
  });

  test("refuses missing, disjoint, nonadjacent and chord-aligned sections", () => {
    const aligned: AutoMovieVector3Tuple = [0, 1, 0];
    const cases: [IAutoMovieConstructionComposedEnd.ISection[], RegExp][] = [
      [[section(0, 0)], /at least two/],
      [[section(-20, 0), section(0, 0)], /cross 0 times/],
      [[section(-6, 0), section(0, 0), section(6, 0)], /not neighbours/],
      [[{ ...section(-14, 0), axis: aligned }, { ...section(0, 0), axis: aligned }], /runs along the chord/],
    ];
    for (const [sections, reason] of cases) {
      const result = compose(sections);
      if (result.success) assert.fail("invalid composed end accepted");
      assert.match(readGeometryFailureReason(result), reason);
    }
  });
});
