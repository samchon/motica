
import assert from "node:assert/strict";
import { test } from "vitest";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { HUMAN_SAMPLED_GAP } from "./HUMAN_SAMPLED_GAP";
import { prepareHumanSampledTrajectory, prepareHumanSampledTrajectoryResult } from "./prepareHumanSampledTrajectory";

/** A smooth two-component value. */
function sample(t: number): number[] {
  return [Math.sin(2 * t), Math.cos(t)];
}

function close(actual: readonly number[], expected: readonly number[]): void {
  assert.equal(actual.length, expected.length);
  actual.forEach((value: number, c: number): void =>
    assert.ok(
      Math.abs(value - expected[c]!) <= 1e-12,
      `${value} against ${expected[c]}`,
    ),
  );
}

test("passes through its ends, marks and breaks and holds the end values outside", () => {
  const read: (t: number) => number[] = prepareHumanSampledTrajectory({
    start: 0,
    end: 3,
    marks: [0.9],
    breaks: [2.1],
    sample,
    tolerance: { kind: "absolute", absolute: 1e-4 },
    step: 1e-3,
  });
  // Every forced second is a knot of the minimum-jerk path, which passes
  // through its knots.
  for (const t of [0, 0.9, 2.1, 3]) close(read(t), sample(t));
  close(read(-1), sample(0));
  close(read(4), sample(3));
});

test("holds its start value over an interval no longer than the gap", () => {
  const read: (t: number) => number[] = prepareHumanSampledTrajectory({
    start: 0,
    end: HUMAN_SAMPLED_GAP,
    sample,
    tolerance: { kind: "absolute", absolute: 1e-4 },
    step: 1e-3,
  });
  for (const t of [-1, 0, HUMAN_SAMPLED_GAP / 2, 1])
    assert.deepEqual(read(t), sample(0));
});

test("reads alike in any order and on a fresh preparation", () => {
  function prepare(): (t: number) => number[] {
    return prepareHumanSampledTrajectory({
      start: 0,
      end: 3,
      marks: [0.9],
      breaks: [2.1],
      sample,
      tolerance: { kind: "absolute", absolute: 1e-4 },
      step: 1e-3,
    });
  }
  const first: (t: number) => number[] = prepare();
  const again: (t: number) => number[] = prepare();
  const ascending: number[] = Array.from(
    { length: 61 },
    (_: unknown, i: number): number => i / 20,
  );
  const expected: Map<number, number[]> = new Map<number, number[]>(
    ascending.map((t: number): [number, number[]] => [t, first(t)]),
  );
  const scrambled: number[] = ascending.map(
    (_: number, i: number): number => ascending[(i * 37) % ascending.length]!,
  );
  for (const t of [...scrambled, ...scrambled]) {
    assert.deepEqual(again(t), expected.get(t));
    assert.deepEqual(first(t), expected.get(t));
  }
});

test("returns a refused intermediate sample before preparing later samples", () => {
  const reads: number[] = [];
  const result: ReturnType<typeof prepareHumanSampledTrajectoryResult> = prepareHumanSampledTrajectoryResult({
    start: 0,
    end: 1,
    sample(t) {
      reads.push(t);
      return t > 0 && t < 0.2
        ? refuseHumanMotion({
            kind: "reach", axis: "surface", value: t,
            reason: "the sample misses its support", fix: "move the receiving support",
          }, t)
        : { success: true, value: sample(t) };
    },
    tolerance: { kind: "absolute", absolute: 1e-4 },
    step: 1e-3,
  });
  const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
  assert.equal(finding.axis, "surface");
  assert.equal(finding.location?.filmTime, reads.at(-1));
  assert.equal(result.value, null);
});

/** `sin t` over [0, 2] to 1e-4, with forced knots. */
function sine(
  marks: readonly number[],
  breaks: readonly number[],
): (t: number) => number[] {
  return prepareHumanSampledTrajectory({
    start: 0,
    end: 2,
    marks,
    breaks,
    sample: (t: number): number[] => [Math.sin(t)],
    tolerance: { kind: "absolute", absolute: 1e-4 },
    step: 1e-3,
  });
}

/** A forward-difference rate over 1 µs. */
function rate(read: (t: number) => number[], t: number): number {
  return (read(t + 1e-6)[0]! - read(t)[0]!) / 1e-6;
}

// A piece starting at rest moves by its jerk times dt³/6 over the
// difference, far under 1e-3 per second.
const REST: number = 1e-3;

test("passes a mark at the value's rate and stops at a break there", () => {
  // 0.77 s lies off every uniform and halved AutoKnots spacing of [0, 2];
  // the knotted slope keeps within 0.01 of cos t at the 1e-4 requirement.
  const mark: number = 0.77;
  assert.ok(Math.abs(rate(sine([mark], []), mark) - Math.cos(mark)) < 0.01);
  const stopped: (t: number) => number[] = sine([mark], [mark]);
  assert.ok(Math.abs(rate(stopped, mark)) < REST);
  assert.ok(Math.abs(rate(stopped, mark - 1e-6)) < REST);
});

test("stops at unordered and repeated breaks", () => {
  const stops: (t: number) => number[] = sine([], [1.5, 0.5, 0.5]);
  for (const t of [0.5, 1.5]) {
    assert.ok(Math.abs(rate(stops, t)) < REST);
    assert.ok(Math.abs(rate(stops, t - 1e-6)) < REST);
  }
});

test("passes every second it reads and keeps within twice its tolerance between", () => {
  const reads: number[] = [];
  const read: (t: number) => number[] = prepareHumanSampledTrajectory({
    start: 0,
    end: 2,
    breaks: [1],
    sample: (t: number): number[] => {
      reads.push(t);
      return [Math.sin(t)];
    },
    tolerance: { kind: "absolute", absolute: 1e-4 },
    step: 1e-3,
  });
  // Each piece starts from AutoKnots' six uniform knots.
  for (const t of [0, 0.2, 0.4, 0.6, 0.8, 1, 1.2, 1.4, 1.6, 1.8, 2])
    assert.ok(reads.some((r: number): boolean => Math.abs(r - t) <= 1e-9));
  for (const t of reads) {
    assert.ok(t >= 0 && t <= 2);
    assert.ok(Math.abs(read(t)[0]! - Math.sin(t)) <= 1e-9);
  }
  for (let k: number = 0; k <= 200; ++k)
    assert.ok(Math.abs(read(k / 100)[0]! - Math.sin(k / 100)) <= 2e-4);
  // At rest at both ends and on both sides of the break.
  for (const t of [0, 1 - 1e-6, 1, 2 - 1e-6]) assert.ok(Math.abs(rate(read, t)) < REST);
});

test("stops knotting a value that never converges at its step", () => {
  // A step at 1 s on a 0.25 s step: the six starting knots and the five
  // middles of one sweep halve the 0.4 s spacing to 0.2 s, under the step.
  const reads: number[] = [];
  prepareHumanSampledTrajectory({
    start: 0,
    end: 2,
    sample: (t: number): number[] => {
      reads.push(t);
      return [t < 1 ? 0 : 1];
    },
    tolerance: { kind: "absolute", absolute: 1e-4 },
    step: 0.25,
  });
  assert.equal(reads.length, 11);
});

test("reads a gap-short interval once at its start", () => {
  const reads: number[] = [];
  const held: (t: number) => number[] = prepareHumanSampledTrajectory({
    start: 1,
    end: 1 + HUMAN_SAMPLED_GAP / 2,
    sample: (t: number): number[] => {
      reads.push(t);
      return [7, 8];
    },
    tolerance: { kind: "absolute", absolute: 1e-4 },
    step: 1e-3,
  });
  assert.deepEqual([reads, held(0), held(5)], [[1], [7, 8], [7, 8]]);
});
