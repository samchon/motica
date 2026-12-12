import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import { EQUINE_GAIT_TABLE } from "./EQUINE_GAIT_TABLE";
import { EQUINE_ICELANDIC_PROFILE_TABLE } from "./EQUINE_ICELANDIC_PROFILE_TABLE";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";

const ICELANDIC: AutoMovieArchetypeQuadrupedGait.ClockSource = { archetype: "horse", table: EQUINE_ICELANDIC_PROFILE_TABLE };

/** Whether some instant of one stride has no hoof planted, from each limb's landing phase and duty. */
function airborne(gait: AutoMovieArchetypeQuadrupedGait.Gait, speed: number): boolean {
  const timing: AutoMovieArchetypeQuadrupedGait.ITiming = readArchetypeOperation(AutoMovieArchetypeQuadrupedGait.timing(ICELANDIC, gait, speed));
  const windows: readonly (readonly [number, number])[] = AutoMovieArchetypeQuadrupedBody.LIMBS.map(
    (limb: AutoMovieArchetypeQuadrupedBody.Limb): readonly [number, number] => [
      readArchetypeOperation(AutoMovieArchetypeQuadrupedGait.phase(ICELANDIC, { gait, lead: "left" }, limb)),
      limb.endsWith("Fore") ? timing.duty : timing.hindDuty ?? timing.duty,
    ],
  );
  // The planted set is constant between consecutive landing and lift-off edges, so each gap's middle decides it.
  const edges: number[] = [0, 1, ...windows.flatMap(([start, duty]): number[] => [start, (start + duty) % 1])].sort((a, b) => a - b);
  return edges.some((right: number, index: number): boolean => {
    const left: number = edges[index - 1] ?? right;
    if (right === left) return false;
    const middle: number = (left + right) / 2;
    return windows.every(([start, duty]): boolean => (middle - start + 1) % 1 >= duty);
  });
}

describe("EQUINE_ICELANDIC_PROFILE_TABLE", (): void => {
  test("keeps a hoof planted through the whole tölt stride", (): void => {
    assert.equal(airborne("tolt", 4), false);
  });

  test("leaves a suspension in flying pace", (): void => {
    assert.equal(airborne("pace", 8), true);
  });

  test("offers both alternate gaits only on the Icelandic table, and pace only at its measured speed", (): void => {
    const ordinary: AutoMovieArchetypeQuadrupedGait.ClockSource = { archetype: "horse", table: EQUINE_GAIT_TABLE };
    for (const gait of ["tolt", "pace"] as const) assert.ok(!AutoMovieArchetypeQuadrupedGait.of(ordinary, gait).success);
    assert.ok(!AutoMovieArchetypeQuadrupedGait.timing(ICELANDIC, "pace", 4).success);
  });
});
