import type { IAutoMovieMotionError } from "@automovie/interface";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanEnsemble,
  IAutoMovieMotionHumanGroup,
  IAutoMovieVector3,
} from "@automovie/interface";

import { groupApplause } from "./groupApplause";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const props: IAutoMovieMotionHumanGroup.IApplause = {
  ensemble: seats(24),
  start: 5,
  end: 6,
};
const beat: readonly number[] = [5, 5.5];

describe("groupApplause", () => {
  test("locks every member of a synchronized ensemble to the opening cue's half-second beat", () => {
    assert.deepEqual(
      requireMotionValue(groupApplause({ ...props, sync: 1 })),
      Array.from({ length: 24 }, (_: unknown, member: number) => ({ member, claps: beat })),
    );
  });

  test("claps each solo member near 4 Hz inside the window, the first member on the cue", () => {
    const solo: readonly IAutoMovieMotionHumanGroup.IClaps[] = requireMotionValue(groupApplause(props));
    assert.equal(solo[0]!.claps[0], 5);
    for (const [index, { member, claps }] of solo.entries()) {
      assert.equal(member, index);
      const period: number = claps[1]! - claps[0]!;
      assert.ok(1 / 4.4 - 1e-9 <= period && period <= 1 / 3.6 + 1e-9);
      assert.ok(claps.every((time: number): boolean => 5 <= time && time < 6));
    }
  });

  test("keeps every seeded solo track when a seat joins", () => {
    const solo: readonly IAutoMovieMotionHumanGroup.IClaps[] = requireMotionValue(groupApplause(props));
    assert.deepEqual(requireMotionValue(groupApplause({ ...props, ensemble: seats(25) })).slice(0, 24), solo);
  });

  test("gives each member under partial synchrony either the whole beat or its whole solo track", () => {
    const solo: readonly IAutoMovieMotionHumanGroup.IClaps[] = requireMotionValue(groupApplause(props));
    let joined: number = 0;
    for (const [index, { claps }] of requireMotionValue(groupApplause({ ...props, sync: 0.5 })).entries())
      if (claps === beat || (claps.length === 2 && claps[0] === 5 && claps[1] === 5.5)) ++joined;
      else assert.deepEqual(claps, solo[index]!.claps);
    assert.ok(0 < joined && joined < 24);
  });

  test("refuses a synchrony outside [0, 1] and a window that does not open before it closes", () => {
    for (const [change, axis] of [
      [{ sync: 1.01 }, "sync"],
      [{ sync: -0.01 }, "sync"],
      [{ end: 5 }, "end"],
      [{ end: 4 }, "end"],
    ] as const)
      {
        const finding: IAutoMovieMotionError = readMotionFinding(groupApplause({ ...props, ...change }));
        assert.ok(finding.kind === "parameter" &&
          finding.axis === axis);
      }
  });
});

/** A row of seats one metre apart. */
function seats(count: number): IAutoMovieMotionHumanEnsemble.IEnsemble {
  return prepareHumanGroupEnsemble(
    "seats",
    "closing-night",
    Array.from({ length: count }, (_: unknown, x: number): IAutoMovieVector3 => ({ x, y: 0, z: 0 })),
  );
}

/** An ensemble of trained members seated at the places, with no body or pool to read. */
function prepareHumanGroupEnsemble(
  id: string,
  seed: string,
  places: readonly IAutoMovieVector3[],
): IAutoMovieMotionHumanEnsemble.IEnsemble {
  return {
    input: {
      id,
      seed,
      count: places.length,
      get bodies(): never {
        throw new Error("scheduling a prepared ensemble reads no body pool");
      },
    },
    members: places.map((at: IAutoMovieVector3, index: number): IAutoMovieMotionHumanEnsemble.IMember => {
      const subject: string = `${id}.${index}`;
      return {
        index,
        subject,
        role: null,
        get body(): never {
          throw new Error("scheduling a prepared member reads no anatomy");
        },
        pool: 0,
        attributes: {},
        proficiency: { type: "level", level: "trained" },
        place: { at, yaw: 90 },
        slot: null,
        detail: "full",
        prop: (name: string): string => `${subject}.${name}`,
      };
    }),
  };
}
