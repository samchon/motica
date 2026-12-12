import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGrip,
  IAutoMovieMotionHumanProp,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { gripMeasureSlide } from "./gripMeasureSlide";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

type Context = Pick<IAutoMovieMotionHumanActionContext, "prop" | "offset">;

const frame: IAutoMovieRigidTransform = {
  position: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
};
const slider: IAutoMovieAffordance = {
  id: "slider",
  kind: "slider",
  extent: null,
  travel: 0.125,
  parts: ["pull"],
  frame: {
    translation: frame.position,
    rotation: frame.rotation,
    scale: { x: 1, y: 1, z: 1 },
  },
};
// A follower driven at twice the slider's travel, with no part of its own.
const follower: IAutoMovieAffordance = {
  ...slider,
  id: "follower",
  travel: 0.25,
  parts: [],
  follows: { type: "ratio", id: "slider", ratio: 2, reversible: true },
};
const forward: IAutoMovieMotionHumanGrip.IMeasureSlide = {
  prop: "fixture",
  site: "slider",
  to: "forwardStop",
  axis: "opening",
};

/** A staged prop whose state reader records the film seconds it is read at. */
function staged(
  state: ((film: number) => Readonly<Record<string, number>>) | undefined,
  affordances: readonly IAutoMovieAffordance[] = [slider, follower],
  articulated: boolean = true,
): { context: Context; reads: number[] } {
  const reads: number[] = [];
  const prop: IAutoMovieMotionHumanProp = {
    subject: "fixture",
    frame,
    points: {},
    affordances,
    ...(articulated ? { articulate: () => ({ affordances }) } : {}),
  };
  return {
    reads,
    context: {
      offset: 3,
      prop: () => ({
        prop,
        frame: () => frame,
        ...(state === undefined
          ? {}
          : {
              state: (film: number): Readonly<Record<string, number>> => {
                reads.push(film);
                return state(film);
              },
            }),
      }),
    },
  };
}

test("measures the signed stroke to the forward stop or to rest from the state at the action's start", () => {
  const cases: [Readonly<Record<string, number>>, "forwardStop" | "rest", number][] = [
    [{ slider: 0.0625 }, "forwardStop", 0.0625],
    [{ slider: 0.0625 }, "rest", -0.0625],
    // A coupled follower's state gives the slider's travel through its ratio.
    [{ follower: 0.125 }, "forwardStop", 0.0625],
    [{ slider: 0.125 }, "forwardStop", 0],
    [{ slider: 0 }, "rest", 0],
  ];
  for (const [state, to, travel] of cases) {
    const { context, reads } = staged(() => state);
    assert.deepEqual(requireMotionValue(gripMeasureSlide(context, { ...forward, to })), {
      travel,
      distance: Math.abs(travel),
    });
    assert.deepEqual(reads, [3]);
  }
});

test("measures from rest when the prop has no state", () => {
  const { context } = staged(undefined);
  assert.deepEqual(requireMotionValue(gripMeasureSlide(context, forward)), { travel: 0.125, distance: 0.125 });
});

test("refuses a site that is not an articulated slider with travel and parts, before reading the state", () => {
  const cases: [readonly IAutoMovieAffordance[], string, boolean][] = [
    [[slider, follower], "absent", true],
    [[slider, follower], "follower", true],
    [[{ ...slider, kind: "bar" } as IAutoMovieAffordance], "slider", true],
    [[{ ...slider, travel: 0 }], "slider", true],
    [[{ ...slider, parts: [] }], "slider", true],
    [[slider], "slider", false],
  ];
  for (const [affordances, site, articulated] of cases) {
    const { context, reads } = staged(() => ({ slider: 0 }), affordances, articulated);
    const result: ReturnType<typeof gripMeasureSlide> = gripMeasureSlide(context, { ...forward, site });
    const error: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
    assert.equal(result.value, null);
    assert.equal(error.kind, "affordance");
    assert.equal(error.axis, "opening");
    assert.equal(error.value, site);
    assert.equal(error.location?.filmTime, 3);
    assert.deepEqual(reads, []);
  }
});

test("refuses a state that does not determine one travel", () => {
  const { context } = staged(() => ({ slider: 0.0625, follower: 0.25 }));
  const result: ReturnType<typeof gripMeasureSlide> = gripMeasureSlide(context, forward);
  const error: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
  assert.equal(result.value, null);
  assert.equal(error.kind, "parameter");
  assert.equal(error.axis, "kind");
  assert.equal(error.location?.filmTime, 3);
});
