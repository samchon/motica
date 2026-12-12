import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import assert from "node:assert/strict";
import {
  describe,
  test,
} from "vitest";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanVariation,
  IAutoMovieMotionHumanVariationProfile,
  IAutoMovieMotionHumanVariationProfiled,
  IAutoMovieResolvedBone,
  IAutoMovieVector3,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanVariation,
  AutoMovieMotionHumanBase,
} from "../index";
import {
  humanFixtureBody,
} from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import {
  nclose,
} from "@automovie/config";
import {
  AutoMovieEngineKinematics,
} from "@automovie/engine";
import {
  resolve as humanSkillResolve,
} from "../internal/striking-timing/human-skill/resolve";
import {
  motionSmoothness,
} from "../internal/test/motions/authoring/motionSmoothness";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import {
  preparedCurve,
} from "../internal/test/motions/preparedCurve";
import {
  preparedMotion,
} from "../internal/test/motions/preparedMotion";
import {
  AutoMovieMotionHumanPhases,
} from "./AutoMovieMotionHumanPhases";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

describe("AutoMovieMotionHumanVariation.strike", () => {
  test("aims at the region's own point without a manner variation", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context = motionActionContext(body, {});
    assert.deepEqual(
      requireMotionValue(AutoMovieMotionHumanVariation.strike(context, {
        key: "punch/1",
        radius: 0.08,
        scatter: 0.01,
      })),
      { up: 0, out: 0 },
    );
  });

  test("spreads each repeat within the region and replays a key", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context = motionActionContext(body, {});
    const draw = (key: string): IAutoMovieMotionHumanVariation.ITangent =>
      requireMotionValue(AutoMovieMotionHumanVariation.strike(context, {
        key,
        radius: 0.08,
        scatter: 0.01,
        manner: { variation: 1 },
      }));
    const offsets = ["punch/1", "punch/2", "punch/3", "punch/4"].map(draw);
    for (const offset of offsets)
      assert.ok(Math.hypot(offset.up, offset.out) <= 0.08 + 1e-12);
    assert.ok(
      new Set(offsets.map((o) => `${o.up},${o.out}`)).size > 1,
      "repeats share one offset",
    );
    assert.deepEqual(draw("punch/2"), offsets[1]);
  });
});

/**
 * A discipline's fault weighs its shape, a part of modifiers, by how strongly
 * the performer shows it and whether this instance does, and a phase length
 * can be a declared range or a free-space movement, both read through the
 * performer.
 *
 * Scenarios, a boxer's dropped guard (weight 1 to 0, chance 0.8 to 0.2):
 *
 * 1. The guard's modifier peak is scaled by the reported weight, which is
 *    within [0, 1], falls with skill on average, and is 0 (no modifier) at
 *    the elite.
 * 2. Over 300 seeds the novice shows the fault in about 80 % of instances.
 * 3. The same seed replays the same part.
 * 4. A key the discipline does not declare is refused on `key`, a part with
 *    a primitive on `part`, alike for two seeds.
 * 5. A phase of a declared range in seconds lasts the range's value at the
 *    skill and reports it; a free-space phase lasts the performer's
 *    transport time; both appear in the phases' `uses`.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the weight, the chance, determinism, the refusals and the ranged and free-space lengths.
 * @evidence contracts/development/testing.md#behavioral-verification Weighs a probe fault part through performers' contexts and builds phases with ranged and transported lengths.
 * @evidence contracts/development/testing.md#independent-expectations The weight bounds and the chance are the declared ranges' values; the ranged phase's seconds are the range read without scatter.
 */
describe("variation fault", () => {
  /** A boxer's dropped guard: full for a novice, absent for an elite. */
  const BOXING: IAutoMovieMotionHumanVariation.IDiscipline = {
    name: "boxing",
    ranges: [],
    faults: [
      {
        key: "guard.drop",
        weight: {
          key: "guard.drop",
          novice: 1,
          elite: 0,
          unit: "",
          source: { type: "cited", citation: "a test fault" },
          scatter: [0.1, 0.1],
        },
        chance: {
          key: "guard.drop.chance",
          novice: 0.8,
          elite: 0.2,
          unit: "",
          source: { type: "cited", citation: "a test chance" },
        },
      },
    ],
  };

  /** The seeds the fault is read over. */
  const SEEDS: readonly string[] = Array.from(
    { length: 300 },
    (_: unknown, i: number): string => `seed-${i}`,
  );

  test("A discipline's fault weighs its shape, a part of modifiers, by how strongly the performer shows it and whether this instance does, and a phase length can be a declared range or a free-space movement, both read through the performer", async () => {
    const body = await humanFixtureBody("m-average");
    const context = (
      p: number,
      seed: string = "unit",
    ): IAutoMovieMotionHumanActionContext => ({
      ...motionActionContext(body, {}, { seed }),
      skill: humanSkillResolve({ type: "continuous", p }, seed),
      discipline: BOXING,
    });
    const shape = preparedMotion.part({
      tracks: [
        {
          type: "joint",
          bone: "rightUpperArm",
          blend: "add",
          start: 0.2,
          end: 0.8,
          angles: preparedCurve.held(10, 0, 0),
        },
      ],
    });
    const weigh = (p: number, seed: string): IAutoMovieMotionHumanPreparedPart =>
      requireMotionValue(AutoMovieMotionHumanVariation.fault(context(p, seed), {
        key: "guard.drop",
        part: shape,
      }));
    const weight = (part: IAutoMovieMotionHumanPreparedPart): number =>
      part.variations!.find((u) => u.key === "guard.drop.weight")!.value;

    let scaled: boolean = true;
    let novice: number = 0;
    let amateur: number = 0;
    let shown: number = 0;
    for (const seed of SEEDS) {
      const a = weigh(0, seed);
      const b = weigh(0.4, seed);
      const w: number = weight(a);
      scaled &&=
        w >= 0 &&
        w <= 1 &&
        (w === 0
          ? a.tracks.length === 0
          : nclose(a.tracks[0]!.weight!.coefficients[0]!, w));
      novice += w;
      amateur += weight(b);
      if (w > 0) ++shown;
    }
    assert.ok(scaled &&
        novice > amateur &&
        weigh(1, "e").tracks.length === 0 &&
        weight(weigh(1, "e")) === 0, "the peak is scaled by a weight in [0, 1] that falls with skill");
    assert.ok(Math.abs(shown / SEEDS.length - 0.8) < 0.07, "the novice shows the fault in about its chance of instances");
    assert.deepEqual(JSON.stringify(weigh(0.3, "r")), JSON.stringify(weigh(0.3, "r")), "the same seed replays the part");

    const axes = (seed: string): string[] => [
      readMotionFinding(
        AutoMovieMotionHumanVariation.fault(context(0, seed), {
          key: "guard.high",
          part: shape,
        }),
      ).path,
      readMotionFinding(
        AutoMovieMotionHumanVariation.fault(context(0, seed), {
          key: "guard.drop",
          part: {
            ...shape,
            events: [{ name: "arrival", time: 0.3 }],
          },
        }),
      ).path,
    ];
    assert.deepEqual(axes("a"), ["key", "part"], "refusals on key and part");
    assert.deepEqual(axes("b"), axes("a"), "refusals do not depend on the seed");

    const hold: IAutoMovieMotionHumanVariation.IRange = {
      key: "hold.seconds",
      novice: 0.6,
      elite: 0.3,
      unit: "s",
      source: { type: "cited", citation: "a test hold" },
      axis: "timing",
    };
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "hold" | "swing"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context(0), {
      phases: [
        { name: "hold", length: { type: "range", range: hold } },
        { name: "swing", length: { type: "transport", reach: 0.5 }, fixed: true },
      ],
    }));
    const transport: number = requireMotionValue(AutoMovieMotionHumanVariation.transport(
      context(0),
      {
        distance: 0.5,
        target: 0,
      },
    )).duration;
    assert.ok(nclose(phases.time("swing") - phases.time("hold"), 0.6) &&
        nclose(phases.end - phases.time("swing"), transport) &&
        phases.uses?.some((u) => u.key === "hold.seconds" && nclose(u.value, 0.6)) === true &&
        phases.uses?.some((u) => u.key === "variation.slope") === true, "a ranged phase lasts its range at the skill; a free-space phase the performer's time");
  });
});

/**
 * The skill mechanisms: corrective submovements, freezing and the kinetic
 * chain, speed and accuracy, and anticipation, each monotone in skill, read
 * from its generic range or a discipline's, the same for the same seed, and
 * refused alike for every seed.
 *
 * Scenarios:
 *
 * 1. Submovements: every movement's progress is 0 at its start and exactly 1
 *    at its end, its strokes tile [0, 1] in order; over 30 seeds the novice
 *    makes more submovements, more speed peaks and a movement of greater jerk
 *    cost (`motionSmoothness`) than the elite.
 * 2. The same seed gives the same submovements.
 * 3. Coordination of a 4-segment chain: the novice freezes the distal end
 *    (gain 0.5 at the last segment) and starts every segment at once,
 *    coupled at 0.9; the elite keeps every gain at 1, starts segment i at
 *    i·0.1·T and is coupled at 0.3.
 * 4. Accuracy: each aimed time is Fitts's a + b log2(D / W + 1) with the a and
 *    b read at the skill; the elite's is shorter than the novice's and its
 *    scatter smaller, and each scatter is k D / T over its own time.
 * 5. Anticipation: the elite's quiet eye is Vickers 1996's 0.972 s and the
 *    novice's 0.357 s, the posture's lead longer for the elite.
 * 6. A discipline's own range replaces the generic one: a darts quiet eye of
 *    1.2 s at the elite.
 * 7. Refusals: a negative distance, a zero duration and a chain of 0
 *    segments are refused on `distance`, `duration` and `segments`, the same
 *    for two seeds.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name each mechanism's monotone direction, its bounds, the discipline override and the refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Reads each mechanism through performers' contexts at the two ends of skill and over seeds.
 * @evidence contracts/development/testing.md#independent-expectations The coordination and anticipation values are the generic ranges' ends; the aimed time is Fitts's formula evaluated by hand on the reported intercept and slope; jerk cost is integrated by finite differences on the returned progress.
 */
describe("variation mechanisms", () => {
  /** The seeds the skill contrast is read over. */
  const SEEDS: readonly string[] = Array.from(
    { length: 30 },
    (_: unknown, i: number): string => `seed-${i}`,
  );

  /** A reach to a cup's handle: distance, width and planned time. */
  const REACH = { distance: 0.4, target: 0.03, duration: 0.6 } as const;

  test("The skill mechanisms: corrective submovements, freezing and the kinetic chain, speed and accuracy, and anticipation, each monotone in skill, read from its generic range or a discipline's, the same for the same seed, and refused alike for every seed", async () => {
    const body = await humanFixtureBody("m-average");
    const context = (
      level: "novice" | "elite",
      seed: string = "unit",
    ): IAutoMovieMotionHumanActionContext => ({
      ...motionActionContext(body, {}, { seed }),
      skill: humanSkillResolve({ type: "level", level }, seed),
    });

    // The movement's progress as an effector path along one axis.
    const path = (
      movement: IAutoMovieMotionHumanVariation.IMovement,
    ): ((seconds: number) => IAutoMovieVector3) =>
      (ratio: number): IAutoMovieVector3 => ({
        x: movement.ratio(ratio),
        y: 0,
        z: 0,
      });
    const counts: [number, number] = [0, 0];
    const peaks: [number, number] = [0, 0];
    const costs: [number, number] = [0, 0];
    let tiled: boolean = true;
    for (const seed of SEEDS)
      (["novice", "elite"] as const).forEach((level, side: number): void => {
        const movement: IAutoMovieMotionHumanVariation.IMovement = requireMotionValue(AutoMovieMotionHumanVariation.submovements(context(level, seed), {
          key: "reach",
          ...REACH,
        }));
        counts[side]! += movement.strokes.length;
        costs[side]! += motionSmoothness.jerk(path(movement), 0, 1, 1 / 2000);
        peaks[side]! += motionSmoothness.peaks(path(movement), 0, 1, 0.1, 1 / 2000);
        tiled &&=
          movement.ratio(0) === 0 &&
          nclose(movement.ratio(1), 1) &&
          movement.strokes[0]!.start === 0 &&
          movement.strokes.at(-1)!.end === 1 &&
          movement.strokes.every(
            (stroke, i: number): boolean =>
              stroke.start < stroke.end &&
              (i === 0 || stroke.start === movement.strokes[i - 1]!.end),
          );
      });
    assert.ok(tiled, "submovements tile the movement and land on the goal");
    assert.ok(counts[0] > counts[1] && costs[0] > costs[1] && peaks[0] > peaks[1], "the novice corrects more and moves less smoothly than the elite");
    function seededStrokes(): IAutoMovieMotionHumanVariation.IMovement["strokes"] {
      return requireMotionValue(AutoMovieMotionHumanVariation.submovements(context("novice", "x"), { key: "reach", ...REACH })).strokes;
    }
    assert.deepEqual(seededStrokes(), seededStrokes(), "the same seed gives the same submovements");

    const chain = (level: "novice" | "elite"): IAutoMovieMotionHumanVariation.ICoordinated =>
      requireMotionValue(AutoMovieMotionHumanVariation.coordination(context(level), {
        segments: 4,
        duration: 0.5,
      }));
    const novice = chain("novice");
    const elite = chain("elite");
    assert.ok(nclose(novice.gains[3]!, 0.5) &&
        novice.delays.every((delay: number): boolean => delay === 0) &&
        nclose(novice.coupling, 0.9) &&
        elite.gains.every((g: number): boolean => g === 1) &&
        elite.delays.every(
          (delay: number, i: number): boolean => nclose(delay, i * 0.1 * 0.5),
        ) &&
        nclose(elite.coupling, 0.3), "the novice freezes and couples; the elite releases and sequences");

    const aim = (level: "novice" | "elite", target: number = REACH.target): IAutoMovieMotionHumanVariation.IAccurate =>
      requireMotionValue(AutoMovieMotionHumanVariation.accuracy(context(level), {
        distance: REACH.distance,
        target,
      }));
    const noviceAim = aim("novice");
    const eliteAim = aim("elite");
    assert.ok(eliteAim.duration < noviceAim.duration &&
        [noviceAim, eliteAim].every(
          (a: IAutoMovieMotionHumanVariation.IAccurate): boolean =>
            nclose(
              a.duration,
              a.uses.find((u) => u.key === "variation.intercept")!.value +
                a.uses.find((u) => u.key === "variation.slope")!.value *
                  Math.log2(REACH.distance / REACH.target + 1),
            ),
        ) &&
        eliteAim.scatter < noviceAim.scatter &&
        [noviceAim, eliteAim].every(
          (a: IAutoMovieMotionHumanVariation.IAccurate): boolean =>
          nclose(a.scatter, (a.uses[0]!.value * REACH.distance) / a.duration),
        ), "the elite is faster and scatters less; the scatter is k D / T over the time");

    const early = (level: "novice" | "elite") =>
      AutoMovieMotionHumanVariation.anticipation(context(level), {});
    assert.ok(nclose(early("elite").gaze, 0.972) &&
        nclose(early("novice").gaze, 0.357) &&
        early("elite").posture > early("novice").posture, "the elite's quiet eye and postural lead are longer");

    const darts: IAutoMovieMotionHumanVariation.IDiscipline = {
      name: "darts",
      ranges: [],
      mechanisms: {
        quietEye: {
          key: "darts.quietEye",
          novice: 0.5,
          elite: 1.2,
          unit: "s",
          source: { type: "cited", citation: "a test discipline" },
          axis: "anticipation",
        },
      },
    };
    assert.ok(nclose(
        AutoMovieMotionHumanVariation.anticipation(context("elite"), { discipline: darts }).gaze,
        1.2,
      ) &&
        nclose(
          AutoMovieMotionHumanVariation.anticipation(
            { ...context("elite"), discipline: darts },
            {},
          ).gaze,
          1.2,
        ), "a discipline's range replaces the generic one");

    const axes = (seed: string): string[] => [
      readMotionFinding(
        AutoMovieMotionHumanVariation.submovements(context("novice", seed), {
          key: "reach",
          ...REACH,
          distance: -1,
        }),
      ).path,
      readMotionFinding(
        AutoMovieMotionHumanVariation.submovements(context("novice", seed), {
          key: "reach",
          ...REACH,
          duration: 0,
        }),
      ).path,
      readMotionFinding(
        AutoMovieMotionHumanVariation.coordination(context("novice", seed), {
          segments: 0,
          duration: 1,
        }),
      ).path,
    ];
    assert.deepEqual(axes("a"), ["distance", "duration", "segments"], "refusals on their axes, alike for every seed");
    assert.deepEqual(axes("b"), axes("a"), "refusals do not depend on the seed");
  });
});

/**
 * A seeded offset is a truncated normal per component, its spread shrunk to
 * fit its bound: never beyond the bound, the deviation's spread where the
 * bound is wide, the same for the same seed, and none at no deviation.
 *
 * Scenarios, an endpoint offset of 2 cm deviation:
 *
 * 1. In 2 dimensions with a 1 cm bound, every offset over 400 seeds has 2
 *    components and a size within 1 cm, and the report entry carries that
 *    size.
 * 2. In 1 dimension with a wide bound, the offsets' standard deviation over
 *    400 seeds lies within 25 % of 2 cm (a normal truncated at two spreads
 *    keeps about 88 % of its deviation).
 * 3. The same seed gives the same offset; a deviation of 0 gives zeros.
 * 4. A negative deviation is refused on `deviation`, a negative bound on
 *    `bound`.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the bound, the spread, determinism, the zero case and the refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Draws offsets through performers' contexts over seeds and reads their sizes and spread.
 * @evidence contracts/development/testing.md#independent-expectations The bound is the input; the truncated normal's retained deviation is its known share near 0.88.
 */
describe("variation offset", () => {
  /** The seeds the offset is read over. */
  const SEEDS: readonly string[] = Array.from(
    { length: 400 },
    (_: unknown, i: number): string => `seed-${i}`,
  );

  test("A seeded offset is a truncated normal per component, its spread shrunk to fit its bound: never beyond the bound, the deviation's spread where the bound is wide, the same for the same seed, and none at no deviation", async () => {
    const body = await humanFixtureBody("m-average");
    const context = (seed: string): IAutoMovieMotionHumanActionContext =>
      motionActionContext(body, {}, { seed });
    const draw = (
      seed: string,
      props: Partial<IAutoMovieMotionHumanVariation.IOffset>,
    ): ReturnType<typeof AutoMovieMotionHumanVariation.offset> =>
      AutoMovieMotionHumanVariation.offset(context(seed), {
        key: "reach.endpoint",
        deviation: 0.02,
        bound: 0.01,
        dimensions: 2,
        ...props,
      });
    function offset(seed: string, props: Partial<IAutoMovieMotionHumanVariation.IOffset>): IAutoMovieMotionHumanVariation.IOffsetted {
      return requireMotionValue(draw(seed, props));
    }

    assert.ok(SEEDS.every((seed: string): boolean => {
        const drawn = offset(seed, {});
        const size: number = Math.hypot(...drawn.offset);
        return (
          drawn.offset.length === 2 &&
          size <= 0.01 + 1e-12 &&
          Math.abs(drawn.use.value - size) < 1e-12
        );
      }), "every offset fits its bound and reports its size");

    const values: number[] = SEEDS.map(
      (seed: string): number =>
        offset(seed, { dimensions: 1, bound: 1 }).offset[0]!,
    );
    const mean: number = values.reduce((s: number, v: number) => s + v, 0) / values.length;
    const deviation: number = Math.sqrt(
      values.reduce((s: number, v: number) => s + (v - mean) ** 2, 0) /
        values.length,
    );
    assert.ok(Math.abs(deviation / 0.02 - 0.88) < 0.25, "a wide bound keeps the deviation's spread");

    assert.ok(JSON.stringify(offset("x", {}).offset) === JSON.stringify(offset("x", {}).offset) &&
        offset("x", { deviation: 0 }).offset.every((c: number): boolean => c === 0), "the same seed repeats; no deviation gives zeros");

    assert.deepEqual([
        readMotionFinding(draw("a", { deviation: -1 })).path,
        readMotionFinding(draw("a", { bound: -1 })).path,
      ], ["deviation", "bound"], "negative deviations and bounds are refused");
  });
});

/**
 * Pins the measured comfortable pace and the rig proportions of body profiles.
 *
 * Scenarios:
 *
 * 1. Each cohort reproduces the cited step length and cadence, and its heel
 *    width when available. Each result cites the source of those measurements.
 * 2. Omitted values select the declared cohorts. A different seed and skill
 *    reproduce a cohort. The prosthetic side selects which stance is shortened.
 * 3. The proportions follow the supplied rig and the gait normalizes spatial
 *    measurements to that rig's hip height.
 * 4. Adjacent age, week and BMI inputs outside the supported cohorts report
 *    their parameter and the given value.
 * 5. The average adult's ordinary route reads the same timing and steps after
 *    preparing and using a body profile on another route.
 *
 */
describe("variation profile", () => {
  /** An independent preferred-pace observation from a published cohort. */
  interface IExpectedProfile {
    input: IAutoMovieMotionHumanVariationProfile;
    step: number;
    cadence: number;
    width?: number;
    citation: string;
  }

  test("Pins the measured comfortable pace and the rig proportions of body profiles", async () => {
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      await humanFixtureBody("m-average"),
      {},
    );
    const target: IAutoMovieMotionFrameTarget = {
      type: "world",
      transform: {
        position: { x: 0, y: 0, z: 3 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
    };
    const ordinary: IAutoMovieMotionHumanBase.IRouted =
      requireMotionValue(AutoMovieMotionHumanBase.route(context, { target }));

    const measured: readonly IExpectedProfile[] = [
      {
        input: { kind: "toddler", age: 2 },
        step: 0.34,
        cadence: 60 / 0.38,
        width: 0.09,
        citation: "0285558",
      },
      {
        input: { kind: "child", age: 3 },
        step: 0.38,
        cadence: 60 / 0.38,
        width: 0.08,
        citation: "0285558",
      },
      {
        input: { kind: "child", age: 4 },
        step: 0.483,
        cadence: 148.5,
        citation: "children9081150",
      },
      {
        input: { kind: "child", age: 5 },
        step: 0.545,
        cadence: 140,
        width: 0.078,
        citation: "2010.09.017",
      },
      {
        input: { kind: "child", age: 6 },
        step: 0.581,
        cadence: 136.6,
        width: 0.078,
        citation: "2010.09.017",
      },
      {
        input: { kind: "child", age: 7 },
        step: 0.597,
        cadence: 133.1,
        width: 0.085,
        citation: "2010.09.017",
      },
      {
        input: { kind: "child", age: 8 },
        step: 0.631,
        cadence: 130.8,
        width: 0.08,
        citation: "2010.09.017",
      },
      {
        input: { kind: "child", age: 9 },
        step: 0.631,
        cadence: 125.8,
        width: 0.089,
        citation: "2010.09.017",
      },
      {
        input: { kind: "child", age: 10 },
        step: 0.674,
        cadence: 123.4,
        width: 0.091,
        citation: "2010.09.017",
      },
      {
        input: { kind: "child", age: 11 },
        step: 0.687,
        cadence: 119.9,
        width: 0.09,
        citation: "2010.09.017",
      },
      {
        input: { kind: "child", age: 12.99 },
        step: 0.726,
        cadence: 114.6,
        width: 0.087,
        citation: "2010.09.017",
      },
      {
        input: { kind: "elderly", age: 60 },
        step: 0.5515,
        cadence: 106.31,
        width: 0.0954,
        citation: "PMC11824536",
      },
      {
        input: { kind: "elderly", age: 70 },
        step: 0.5169,
        cadence: 104.47,
        width: 0.0976,
        citation: "PMC11824536",
      },
      {
        input: { kind: "elderly", age: 80 },
        step: 0.4568,
        cadence: 102.01,
        width: 0.1003,
        citation: "PMC11824536",
      },
      {
        input: { kind: "prosthetic" },
        step: 0.6669,
        cadence: 103.7823,
        width: 0.1299,
        citation: "jcm11102683",
      },
      {
        input: { kind: "prosthetic", level: "aboveKnee" },
        step: 0.65075,
        cadence: 100.7493,
        width: 0.1651,
        citation: "jcm11102683",
      },
      {
        input: { kind: "pregnant", week: 12 },
        step: 0.705,
        cadence: 119.9,
        citation: "0209766",
      },
      {
        input: { kind: "pregnant", week: 25 },
        step: 0.63,
        cadence: 120 / 1.081,
        width: 0.096,
        citation: "PMC3572696",
      },
      {
        input: { kind: "pregnant", week: 38.4 },
        step: 0.617,
        cadence: 120 / 1.091,
        width: 0.101,
        citation: "PMC3572696",
      },
      {
        input: { kind: "obese", bmi: 30 },
        step: 0.67,
        cadence: 120,
        citation: "oby.20514",
      },
      {
        input: { kind: "obese", bmi: 35 },
        step: 0.63,
        cadence: 109,
        citation: "oby.20514",
      },
      {
        input: { kind: "obese", bmi: 40 },
        step: 0.645,
        cadence: 109,
        citation: "oby.20514",
      },
    ];
    for (const expected of measured) {
      const { gait, speed, width, uses } = requireMotionValue(AutoMovieMotionHumanVariation.profile(
        context,
        expected.input,
      ));
      const hip: number = context.body.measure.hipHeight;
      const step: number = gait.step(gait.froude) * hip;
      const cadence: number = (60 * speed) / step;
      const label: string = JSON.stringify(expected.input);
      assert.ok(nclose(step, expected.step, 1e-9) &&
          nclose(cadence, expected.cadence, 1e-9) &&
          nclose(Math.sqrt(gait.froude * 9.80665 * hip), speed, 1e-9), `${label} matches the published preferred step and cadence`);
      assert.ok([uses[0], uses[1]].every(
          (use): boolean =>
            use?.source.type === "cited" && use.source.citation.includes(expected.citation),
        ) &&
          nclose(uses.find((use) => use.key === "variation.profile.step")!.value, expected.step, 1e-9) &&
          nclose(uses.find((use) => use.key === "variation.profile.cadence")!.value, expected.cadence, 1e-9), `${label} reports step and cadence provenance`);
      assert.ok(nclose(width, expected.width ?? hip * 0.1, 1e-9) &&
          nclose(gait.width! * hip, width, 1e-9) &&
          uses.some((use) => use.key === "variation.profile.width") === (expected.width !== undefined), `${label} uses the measured or ordinary heel-track width`);
    }

    const defaults: readonly IAutoMovieMotionHumanVariationProfile[] = [
      { kind: "toddler", age: 2.5 },
      { kind: "child", age: 8 },
      { kind: "elderly", age: 75 },
      { kind: "prosthetic", level: "belowKnee", side: "right" },
      { kind: "pregnant", week: 36 },
      { kind: "obese", bmi: 35 },
    ];
    const replay: IAutoMovieMotionHumanActionContext = {
      ...context,
      styleSeed: "second performer",
      skill: motionActionContext.skill(0, "another take"),
      random: motionActionContext.random(
        "another take",
        context.subject,
        "walk",
        3,
      ),
    };
    for (const explicit of defaults) {
      const implicit: IAutoMovieMotionHumanVariationProfiled =
        requireMotionValue(AutoMovieMotionHumanVariation.profile(context, { kind: explicit.kind }));
      const chosen: IAutoMovieMotionHumanVariationProfiled =
        requireMotionValue(AutoMovieMotionHumanVariation.profile(replay, explicit));
      assert.ok(nclose(implicit.speed, chosen.speed, 0) &&
          nclose(implicit.width, chosen.width, 0) &&
          nclose(implicit.gait.step(implicit.gait.froude), chosen.gait.step(chosen.gait.froude), 0) &&
          implicit.gait.limp?.side === chosen.gait.limp?.side, `${explicit.kind} has a deterministic default cohort`);
    }
    const prosthetic: IAutoMovieMotionHumanVariationProfiled =
      requireMotionValue(AutoMovieMotionHumanVariation.profile(context, {
        kind: "prosthetic",
        level: "aboveKnee",
        side: "left",
      }));
    assert.ok(prosthetic.gait.limp?.side === "left" &&
        nclose(prosthetic.gait.limp.share, 0.0913 / 1.5227, 1e-9) &&
        nclose(prosthetic.gait.swing, 2 - (1.5227 * 100.7493) / 120, 1e-9), "the shorter measured transfemoral stance is mapped to the selected side");

    const other: IAutoMovieMotionHumanActionContext = motionActionContext(
      await humanFixtureBody("f-small"),
      {},
    );
    const { measure, skeleton, surfaces } = other.body;
    const head: IAutoMovieResolvedBone = AutoMovieEngineKinematics.prepareResolvePose(
      skeleton,
    )({ skeleton: skeleton.id, root: null, joints: [] }).find(
      (bone: IAutoMovieResolvedBone): boolean => bone.bone === "head",
    )!;
    const crownY: number = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
      surfaces.regions.crown,
    )(head).y;
    const chinY: number = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
      surfaces.regions.chin,
    )(head).y;
    const profile: IAutoMovieMotionHumanVariationProfiled =
      requireMotionValue(AutoMovieMotionHumanVariation.profile(other, { kind: "elderly" }));
    const { gait, proportions } = profile;
    assert.ok(nclose(proportions.head * measure.stature, crownY - chinY) &&
        nclose(proportions.shoulders * measure.stature, 2 * measure.shoulderHalfWidth) &&
        nclose(proportions.arm * measure.stature, measure.hand + measure.forearm + measure.upperArm) &&
        nclose(proportions.trunk * measure.stature, measure.shoulderHeight - measure.hipHeight) &&
        nclose(proportions.leg * measure.stature, measure.hipHeight) &&
        nclose(gait.step(gait.froude) * measure.hipHeight, 0.5169) &&
        nclose(gait.swing, 2 * 0.3487), "the proportions are the prepared rig landmarks divided by stature");

    const refused: readonly [IAutoMovieMotionHumanVariationProfile, string, number][] = [
      [{ kind: "toddler", age: 1.99 }, "age", 1.99],
      [{ kind: "toddler", age: 3 }, "age", 3],
      [{ kind: "child", age: 13 }, "age", 13],
      [{ kind: "elderly", age: 90 }, "age", 90],
      [{ kind: "pregnant", week: 29.2 }, "week", 29.2],
      [{ kind: "pregnant", week: 38.5 }, "week", 38.5],
      [{ kind: "obese", bmi: 29.99 }, "bmi", 29.99],
    ];
    for (const [input, axis, value] of refused) {
      const error = readMotionFinding(AutoMovieMotionHumanVariation.profile(context, input));
      assert.ok(error.kind === "parameter" &&
          error.path === axis &&
          error.value === value &&
          error.feasible !== null &&
          error.fix.length > 0, `${input.kind} refuses ${axis} ${value} with an actionable bound`);
    }

    const profiled: IAutoMovieMotionHumanBase.IRouted =
      requireMotionValue(AutoMovieMotionHumanBase.route(context, {
        target,
        gait: requireMotionValue(AutoMovieMotionHumanVariation.profile(context, { kind: "elderly" })).gait,
      }));
    const replayed: IAutoMovieMotionHumanBase.IRouted =
      requireMotionValue(AutoMovieMotionHumanBase.route(context, { target, gait: {} }));
    assert.ok(profiled.duration > ordinary.duration &&
        replayed.steps === ordinary.steps &&
        nclose(replayed.duration, ordinary.duration, 0) &&
        nclose(replayed.lastFootfall, ordinary.lastFootfall, 0), "using a slower profile leaves the default adult route at its own pace");
  });
});

/**
 * Pins the reaction delay, its seeded variation and its report.
 *
 * Scenarios:
 *
 * 1. Novice and elite share a visual delay. An omitted sense defaults to sight.
 * 2. Across 300 seeds the delays are bounded and right-skewed for each sense.
 * 3. The mean delay is shortest for hearing, then touch, then sight.
 * 4. Repeat and stimulus change the instance draw. Style alone stays fixed.
 * 5. A discipline overrides visual delay at its two specified skill endpoints.
 * 6. The report carries the measured delay and the touch band's citation.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the skill independence, distribution, seed and instance behavior, discipline override and report.
 * @evidence contracts/development/testing.md#behavioral-verification Reads the public reaction result for each sense, over skill endpoints, seeds and occurrences.
 * @evidence contracts/development/testing.md#independent-expectations Derives the means from the cited studies and the bound from the coefficient of variation, style share and truncation. The test supplies the discipline's endpoint delays.
 */
describe("variation reaction", () => {
  /** The senses with a generic reaction band. */
  type Sense = keyof IAutoMovieMotionHumanVariation.IReactions;

  test("Pins the reaction delay, its seeded variation and its report", async () => {
    const subject: string = "a";
    const base: IAutoMovieMotionHumanActionContext = motionActionContext(
      await humanFixtureBody("m-average"),
      {},
      { subject },
    );

    /** Vary proficiency and draw keys without rebuilding the standing entry. */
    function occurrence(
      p: number = 0,
      seed: string = "unit",
      instance: number = 1,
    ): IAutoMovieMotionHumanActionContext {
      return {
        ...base,
        skill: motionActionContext.skill(p, seed),
        random: motionActionContext.random(seed, subject, "wait", instance),
      };
    }

    const novice: IAutoMovieMotionHumanActionContext = occurrence(0, "s");
    const elite: IAutoMovieMotionHumanActionContext = occurrence(1, "s");
    const visual: number = AutoMovieMotionHumanVariation.reaction(novice, {
      sense: "seen",
    }).delay;
    assert.ok(nclose(
        AutoMovieMotionHumanVariation.reaction(elite, { sense: "seen" }).delay,
        visual,
        0,
      ) &&
        nclose(
          AutoMovieMotionHumanVariation.reaction(novice, {}).delay,
          visual,
          0,
        ), "sight is the default and shares a delay across skill");

    const averageVisual: number = 0.213;
    const sigma: number = Math.sqrt(Math.log(1 + 0.207 ** 2));
    const z: number = 2 * (Math.sqrt(0.31) + Math.sqrt(0.69));
    const lower: number = Math.exp(-z * sigma - sigma ** 2 / 2);
    const upper: number = Math.exp(z * sigma - sigma ** 2 / 2);
    const occurrences: readonly IAutoMovieMotionHumanActionContext[] = Array.from(
      { length: 300 },
      (_: unknown, i: number): IAutoMovieMotionHumanActionContext =>
        occurrence(0, `seed-${i}`),
    );

    /** Compare the measured mean and median to the study and truncation bounds. */
    function meanDelay(sense: Sense, expected: number): number {
      const times: number[] = occurrences
        .map(
          (action: IAutoMovieMotionHumanActionContext): number =>
            AutoMovieMotionHumanVariation.reaction(action, { sense }).delay,
        )
        .sort((a: number, b: number): number => a - b);
      const low: number = expected * lower;
      const high: number = expected * upper;
      const mean: number =
        times.reduce((sum: number, time: number): number => sum + time, 0) /
        times.length;
      const middle: number = times.length / 2;
      const median: number = (times[middle - 1]! + times[middle]!) / 2;
      assert.ok(low > 0.1 &&
          times[0]! >= low - 1e-9 &&
          times[times.length - 1]! <= high + 1e-9 &&
          nclose(mean, expected, 0.05 * expected) &&
          median < mean, `${sense} delays are bounded, centred on their mean and right-skewed`);
      return mean;
    }

    const heard: number = meanDelay(
      "heard",
      Math.round(213 * (284 / 331)) / 1000,
    );
    const touch: number = meanDelay(
      "touch",
      Math.round(213 * (271.3 / 292.8)) / 1000,
    );
    const seen: number = meanDelay("seen", averageVisual);
    assert.ok(heard < touch && touch < seen, "hearing answers first, then touch, then sight");

    const first: number = AutoMovieMotionHumanVariation.reaction(
      occurrence(0, "r"),
      {},
    ).delay;
    const replay: number = AutoMovieMotionHumanVariation.reaction(
      occurrence(0, "r"),
      {},
    ).delay;
    const next: number = AutoMovieMotionHumanVariation.reaction(
      occurrence(0, "r", 2),
      {},
    ).delay;
    assert.ok(nclose(first, replay, 0) && !nclose(first, next, 0), "the same occurrence replays and another draws again");

    const shared: IAutoMovieMotionHumanActionContext = occurrence(0, "w");
    const trait: IAutoMovieMotionHumanVariation.IDiscipline = {
      name: "trait",
      ranges: [],
      mechanisms: {
        reaction: {
          seen: {
            ...AutoMovieMotionHumanVariation.MECHANISMS.reaction.seen,
            style: 1,
          },
        },
      },
    };

    /** Read multiple stimuli and repeats on one occurrence. */
    function delay(props: IAutoMovieMotionHumanVariation.IReaction): number {
      return AutoMovieMotionHumanVariation.reaction(shared, props).delay;
    }

    const unnamed: number = delay({});
    const stroke: number = delay({ stimulus: "partner.stroke" });
    assert.ok(nclose(unnamed, delay({ repeat: 0 }), 0) &&
        !nclose(unnamed, delay({ repeat: 1 }), 0) &&
        nclose(
          delay({ repeat: 1, discipline: trait }),
          delay({ repeat: 0, discipline: trait }),
          0,
        ), "repeat zero is the default and a second repeat draws again");
    assert.ok(!nclose(stroke, delay({ stimulus: "give.release" }), 0) &&
        !nclose(stroke, unnamed, 0) &&
        nclose(
          delay({ stimulus: "partner.stroke", discipline: trait }),
          delay({ stimulus: "give.release", discipline: trait }),
          0,
        ), "stimuli draw independently except for style alone");

    const combat: IAutoMovieMotionHumanVariation.IDiscipline = {
      name: "combat",
      ranges: [],
      mechanisms: {
        reaction: {
          seen: {
            key: "combat.reaction",
            novice: 0.375,
            elite: 0.31,
            unit: "s",
            source: { type: "cited", citation: "a test discipline" },
            axis: "reaction",
          },
        },
      },
    };
    const firstSkill: IAutoMovieMotionHumanActionContext = occurrence();
    const lastSkill: IAutoMovieMotionHumanActionContext = occurrence(1);
    assert.ok(nclose(
        AutoMovieMotionHumanVariation.reaction(firstSkill, { discipline: combat })
          .delay,
        0.375,
        0,
      ) &&
        nclose(
          AutoMovieMotionHumanVariation.reaction(
            { ...lastSkill, discipline: combat },
            {},
          ).delay,
          0.31,
          0,
        ) &&
        nclose(
          AutoMovieMotionHumanVariation.reaction(firstSkill, {
            sense: "heard",
            discipline: combat,
          }).delay,
          AutoMovieMotionHumanVariation.reaction(firstSkill, { sense: "heard" })
            .delay,
          0,
        ), "a discipline replaces only its supplied band");

    const read: IAutoMovieMotionHumanVariation.IReacted =
      AutoMovieMotionHumanVariation.reaction(lastSkill, { sense: "touch" });
    assert.deepEqual(read.uses, [
      {
        key: "variation.reaction.touch",
        value: read.delay,
        source: {
          type: "cited",
          citation:
            "the seen band times 271.3 / 292.8 = 0.927, the tactile to visual single-stimulus simple reaction time of the same 18 subjects (Forster et al. 2002, Exp Brain Res 143:480, Table 1)",
        },
      },
    ], "the report entry");
  });
});
