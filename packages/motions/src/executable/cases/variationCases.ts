import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieResult,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionHumanSkill,
  IAutoMovieMotionHumanTarget,
  IAutoMovieMotionHumanTargetGridGrid,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBody } from "../../body/AutoMovieMotionHumanBody";
import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanEveryday } from "../../everyday/AutoMovieMotionHumanEveryday";
import { prepareFrame as humanHandPrepareFrame } from "../../internal/hand-placement/human-hand/prepareFrame";
import { humanTimingTransport } from "../../internal/partner-contact/humanTimingTransport";
import { HUMAN_TARGET_DEFAULTS } from "../../internal/reference-frames/HUMAN_TARGET_DEFAULTS";
import { humanFrameHeading } from "../../internal/reference-frames/humanFrameHeading";
import { prepareHumanTargetFallback } from "../../internal/reference-frames/prepareHumanTargetFallback";
import { motionHumanVariation } from "../../internal/seeded-variation/motionHumanVariation";
import { prepareVaryHumanVariationPlace } from "../../internal/seeded-variation/prepareVaryHumanVariationPlace";
import { resolve as humanSkillResolve } from "../../internal/striking-timing/human-skill/resolve";
import { series as humanSkillSeries } from "../../internal/striking-timing/human-skill/series";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { MotionBodies } from "../internal/MotionBodies";
import type { humanPolygonMan } from "../internal/humanPolygonMan";
import { FamilyCaseKit } from "./FamilyCaseKit";
import { MotionPlaceVerdicts } from "./MotionPlaceVerdicts";
import { VariationSeries } from "./VariationSeries";
import { VariationStrikes } from "./VariationStrikes";

/*
 * Capture cases of the seeded variation of symbolic slots on the polygon men,
 * one per body of `MotionBodies.SWEEP` (`variation-<body>`).
 *
 * Each case performs `VariationSeries.REPEATS` repeats in a row of `wave`, of
 * `stopPalm` at novice and elite performer proficiency, with `variation` 1
 * and 0 for each skill. The straight punch at the partner's abdomen varies
 * the trained performer's manner consistency. The case reads the displayed poses. `RATIO`
 * below is `VariationSeries.RATIO`; `ON` and `SPAN` are `VariationStrikes`'s,
 * which reads the strike and the defence:
 *
 * - Place: at the stroke's middle every hand reads back as the names its law
 *   states (`MotionPlaceVerdicts`);
 * - Dispersion: the root mean square distance of those hands from their mean at
 *   proficiency 0 is at least `RATIO` times that at proficiency 1;
 * - Timing: the spread of the stroke's start is at least `RATIO` times larger at
 *   proficiency 0, and the stroke's own length equals that of the same repeat
 *   without variation;
 * - Reach: the two farthest of the repeats of the place `ahead` are at least
 *   `VISIBLE` arm lengths apart at proficiency 0 and 0 apart without variation.
 *   No shipped law reaches to `ahead` yet, so this reads the owner's place on
 *   the body;
 * - Strike: every point aimed at lies on the partner's colliders within `ON`, is
 *   nearer to `abdomen` than to any other region at rest, the points span at
 *   least `SPAN` of the region's radius upward and sideways at proficiency 0,
 *   their dispersion ratio is at least `RATIO`, and the record's aim (its
 *   planned point less its landing offset) is the same point within `ON`;
 * - Defence: a cover against one varied punch classes as declared.
 *
 * The partner is the average man, except that the tall man and the small woman
 * face each other. The case draws the proficiency 0 wave at its first strokes
 * and marks every repeat's hand, orange at proficiency 0 and blue at 1.
 * Parameter only: Keeps the cases whose name it accepts, the others not being
 * built; every case when absent.
 * Returns: The cases, each built as it is read.
 */
export function* variationCases(
  only?: (name: string) => boolean,
): Iterable<IMotionCaptureCase> {
  for (const who of MotionBodies.SWEEP) {
    const name: string = `variation-${who}`;
    if (only !== undefined && !only(name)) continue;
    try {
      yield build(name, who);
    } catch (error: unknown) {
      yield FamilyCaseKit.refused(name, error);
    }
  }
}
/*
 * Companion constants of variationCases: the reach's verdict bound, a
 * provisional value of the variation's acceptance.
 */
export namespace variationCases {
  /*
   * The least distance between the two farthest reaches, arm lengths.
   */
  export const VISIBLE: number = 0.1;
}

/*
 * One repeat of a gesture, read from the displayed pose.
 */
interface IRepeat {
  /*
   * The palm at the stroke's middle, from the root on the floor, world metres.
   */
  hand: IAutoMovieVector3;

  /*
   * Whether the hand reads back as the names the law states.
   */
  placed: IMotionCaptureCase.IVerdict;

  /*
   * Seconds from the action's start to the stroke's start.
   */
  prepare: number;

  /*
   * The stroke's length, seconds.
   */
  stroke: number;
}
/*
 * The alternatives of `PLACESEntryItem`'s site.
 */
type PLACESEntryItem = "wave" | "stopPalm";

/*
 * The names `wave` and `stopPalm` state.
 */
const PLACES: Readonly<
  Record<PLACESEntryItem, IAutoMovieMotionHumanTargetGridGrid>
> = {
  wave: { height: "eye", lateral: "outside", distance: "near" },
  stopPalm: { height: "shoulder", lateral: "inside", distance: "far" },
};
/*
 * The record of `IBuildStartsRun`'s site.
 */
type IBuildStartsRun = { repeats: IRepeat[] };

/*
 * The record of `IBuildTargetsItem`'s site.
 */
type IBuildTargetsItem = {
  at: IAutoMovieVector3;
  radius: number;
  color: number;
};

/*
 * Build one body's case.
 */
function build(name: string, who: string): IMotionCaptureCase {
  const man: humanPolygonMan.IPolygonMan = MotionBodies.population(who);
  const body: IAutoMovieMotionHumanBody = AutoMovieMotionHumanBody.create(
    man.body.skeleton,
    man.body.profile,
  );
  const partner: string =
    who === "m-tall" ? "f-small" : who === "f-small" ? "m-tall" : "m-average";
  const other: humanPolygonMan.IPolygonMan = MotionBodies.population(partner);
  const struck: IAutoMovieMotionHumanBody = AutoMovieMotionHumanBody.create(
    other.body.skeleton,
    other.body.profile,
  );
  const arm: number = body.measure.upperArm + body.measure.forearm;
  const verdicts: IMotionCaptureCase.IVerdict[] = [];
  const targets: IBuildTargetsItem[] = [];
  const metrics: Record<string, unknown> = { partner };
  const diagnostics: IAutoMovieMotionError[] = [];
  let drawn: IAutoMovieMotionHumanPerformance.IView | undefined;
  const times: IMotionCaptureCase.ITime[] = [];

  for (const kind of ["wave", "stopPalm"] as const) {
    const tried = [
      gestures(body, kind, 0, 1), gestures(body, kind, 1, 1),
      gestures(body, kind, 0, 0), gestures(body, kind, 1, 0),
    ] as const;
    for (const result of tried)
      diagnostics.push(...(result.success ? [] : result.errors), ...(result.warnings ?? []));
    const [{ value: novice }, { value: expert }, { value: stillNovice }, { value: stillExpert }] = tried;
    if (kind === "wave") {
      drawn = novice.performance;
      for (const [index, time] of novice.middles.slice(0, 4).entries())
        times.push({ time, label: `wave ${index + 1}` });
    }
    if (tried.some(({ success }) => !success)) continue;
    for (const [label, run] of [
      ["0", novice],
      ["1", expert],
    ] as const) {
      const missed: IRepeat[] = run.repeats.filter(
        (r: IRepeat): boolean => !r.placed.passed,
      );
      verdicts.push({
        name: `${kind} at its named place, proficiency ${label}`,
        passed: missed.length === 0,
        detail: `${run.repeats.length - missed.length} of ${run.repeats.length}${missed.length === 0 ? "" : `; first other: ${missed[0]!.placed.detail}`}`,
      });
    }
    function hands(run: IBuildStartsRun): IAutoMovieVector3[] {
      return run.repeats.map((r: IRepeat): IAutoMovieVector3 => r.hand);
    }
    const wide: number = VariationSeries.dispersion(hands(novice));
    const narrow: number = VariationSeries.dispersion(hands(expert));
    verdicts.push({
      name: `${kind} place dispersion ratio`,
      // A novice whose places do not spread at all shows no variation, whatever the expert's.
      passed: wide > 0 && wide >= VariationSeries.RATIO * narrow,
      detail: `${(1000 * wide).toFixed(1)} mm at proficiency 0, ${(1000 * narrow).toFixed(1)} mm at 1, ratio ${(wide / narrow).toFixed(2)}; bound ${VariationSeries.RATIO}`,
    });
    function starts(run: IBuildStartsRun): number {
      return VariationSeries.deviation(
        run.repeats.map((r: IRepeat): number => r.prepare),
      );
    }
    const noviceStartSpread: number = starts(novice);
    const eliteStartSpread: number = starts(expert);
    verdicts.push({
      name: `${kind} stroke start spread ratio`,
      passed:
        noviceStartSpread > 0 &&
        noviceStartSpread >= VariationSeries.RATIO * eliteStartSpread,
      detail: `${(1000 * noviceStartSpread).toFixed(1)} ms at proficiency 0, ${(1000 * eliteStartSpread).toFixed(1)} ms at 1, ratio ${(noviceStartSpread / eliteStartSpread).toFixed(2)}; bound ${VariationSeries.RATIO}`,
    });
    const changed: number = Math.max(
      ...([[novice, stillNovice], [expert, stillExpert]] as const).flatMap(
        ([varied, still]) =>
          varied.repeats.map((r: IRepeat, i: number): number =>
            Math.abs(r.stroke - still.repeats[i]!.stroke),
          ),
      ),
    );
    verdicts.push({
      name: `${kind} stroke length unchanged`,
      passed: changed <= 1e-9,
      detail: `${(1000 * changed).toFixed(6)} ms at most from the same repeat without variation`,
    });
    metrics[kind] = {
      wide,
      narrow,
      still: VariationSeries.dispersion(hands(stillNovice)),
      stillElite: VariationSeries.dispersion(hands(stillExpert)),
    };
    for (const [run, color] of [
      [novice, 0xe08030],
      [expert, 0x3c7ad0],
    ] as const)
      if (kind === "wave")
        for (const r of run.repeats)
          targets.push({ at: r.hand, radius: 0.008, color });
  }

  // A reach to `ahead`, read from the owner on this body.
  const reachedAt: ReturnType<typeof prepareReached> = prepareReached(body);
  function reach(variation: number): IAutoMovieResult<number, IAutoMovieMotionError, null> {
    const points: IAutoMovieVector3[] = [];
    for (let i: number = 0; i < VariationSeries.REPEATS; i++) {
      const reached: ReturnType<typeof reachedAt> = reachedAt(i, variation);
      if (!reached.success) return reached;
      points.push(reached.value);
    }
    let farthest: number = 0;
    for (const a of points)
      for (const b of points)
        farthest = Math.max(
          farthest,
          AutoMovieEngineVector3.length(AutoMovieEngineVector3.subtract(a, b)),
        );
    return { success: true, value: farthest / arm };
  }
  const varied: ReturnType<typeof reach> = reach(1);
  const unvaried: ReturnType<typeof reach> = reach(0);
  for (const result of [varied, unvaried])
    diagnostics.push(...(result.success ? [] : result.errors), ...(result.warnings ?? []));
  if (varied.success) verdicts.push({
    name: "reach ahead visibly varies",
    passed: varied.value >= variationCases.VISIBLE,
    detail: `${varied.value.toFixed(3)} arm between the two farthest; bound ${variationCases.VISIBLE}`,
  });
  if (unvaried.success) verdicts.push({
    name: "reach ahead fixed without variation",
    passed: unvaried.value === 0,
    detail: `${unvaried.value.toFixed(6)} arm between the two farthest`,
  });

  // The strike point of a body punch.
  const strike = VariationStrikes.read(body, struck);
  diagnostics.push(...(strike.success ? [] : strike.errors), ...(strike.warnings ?? []));
  if (strike.value !== null) {
    verdicts.push(...strike.value.verdicts);
    metrics.strike = strike.value.metrics;
  }

  if (drawn === undefined) throw new Error("The wave was not performed");
  const performance: IAutoMovieMotionHumanPerformance.IView = drawn;
  return {
    name,
    times,
    performers: [
      {
        id: "a",
        body: man.body,
        pose: performance.pose("a"),
      },
    ],
    targets,
    verdicts,
    metrics,
    ...(diagnostics.length === 0 ? {} : { diagnostics }),
  };
}
/*
 * The record of `IGesturesResult`'s site.
 */
type IGesturesResult = {
  performance: IAutoMovieMotionHumanPerformance.IView;
  repeats: IRepeat[];
  middles: number[];
};

/*
 * The alternatives of `GesturesKind`'s site.
 */
type GesturesKind = "wave" | "stopPalm";

/*
 * The repeats of one gesture in a row, read at each stroke's middle.
 */
function gestures(
  body: IAutoMovieMotionHumanBody,
  kind: GesturesKind,
  proficiency: 0 | 1,
  variation: 0 | 1,
): IAutoMovieResult<IGesturesResult, IAutoMovieMotionError> {
  let chain: AutoMovieMotionHumanChain = AutoMovieMotionHumanChain.subject("a");
  for (let i: number = 0; i < VariationSeries.REPEATS; i++)
    chain = chain.play({
      name: "gesture",
      template: AutoMovieMotionHumanEveryday.gesture,
      params: { kind, manner: { variation } },
    });
  const planned = VariationSeries.perform(body, chain, undefined, { type: "continuous", p: proficiency });
  const performance = planned.value;
  const middles: number[] = [];
  const poseOf: ReturnType<typeof performance.pose> = performance.pose("a");
  const bonesOf: ReturnType<typeof performance.bones> = performance.bones("a");
  const palmOf: ReturnType<typeof humanHandPrepareFrame> =
    humanHandPrepareFrame(body, "right", "palm");
  const strokes: readonly IAutoMovieMotionHumanSegment[] = performance.segments("a");
  if (planned.success && strokes.length !== VariationSeries.REPEATS)
    throw new Error(
      `${kind} at proficiency ${proficiency}, variation ${variation} played ${strokes.length} of ${VariationSeries.REPEATS} repeats`,
    );
  const repeats: IRepeat[] = [];
  for (const g of strokes) {
      const from: number | undefined = g.motion.events.find(({ name }) => name === "strokeStart")?.time;
      const to: number | undefined = g.motion.events.find(({ name }) => name === "strokeEnd")?.time;
      if (from === undefined || to === undefined) {
        if (!planned.success) break;
        throw new Error("A completed gesture records the start and end of its stroke");
      }
      const mid: number = g.offset + (from + to) / 2;
      middles.push(mid);
      const root = poseOf(mid).root;
      if (root === null) throw new Error("A performed pose has a root");
      const palm: IAutoMovieVector3 = palmOf(bonesOf(mid)).point;
      repeats.push({
        hand: {
          x: palm.x - root.translation.x,
          y: palm.y,
          z: palm.z - root.translation.z,
        },
        placed: MotionPlaceVerdicts.at(
          kind,
          body,
          { root: root.translation, yaw: humanFrameHeading(root.rotation) },
          "right",
          palm,
          PLACES[kind],
        ),
        prepare: from,
        stroke: to - from,
      });
  }
  return { ...planned, value: { performance, repeats, middles } };
}

/*
 * One repeat of a reach to `ahead` on a body standing at the origin: the
 * owner's place for the right hand arriving from where it hangs.
 */
function prepareReached(
  body: IAutoMovieMotionHumanBody,
): (index: number, variation: number) => IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
  const posture = { root: { x: 0, y: 0, z: 0 }, yaw: 0 };
  const record: IAutoMovieMotionHumanTarget.IDefault =
    HUMAN_TARGET_DEFAULTS.ahead;
  const place: ReturnType<typeof prepareHumanTargetFallback> =
    prepareHumanTargetFallback(body, record);
  const named: IAutoMovieVector3 = place(posture).point;
  const shoulder: IAutoMovieVector3 =
    body.rest[AutoMovieEngineBoneIndex.rightUpperArm]!;
  const distance: number = AutoMovieEngineVector3.length(
    AutoMovieEngineVector3.subtract(named, {
      ...shoulder,
      y: shoulder.y - body.measure.upperArm - body.measure.forearm,
    }),
  );
  const skill: IAutoMovieMotionHumanSkill = humanSkillResolve(
    { type: "continuous", p: 0 },
    "variation",
  );
  const duration: number = humanTimingTransport(distance);
  return (index: number, variation: number): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> => {
    const source: ReturnType<typeof motionHumanVariation> =
      motionHumanVariation(
        {
          skill,
          series: (channel: string) => ({
            random: humanSkillSeries(skill, "a", "reach", channel),
            index,
          }),
        },
        { variation },
      );
    if (!source.success) return source;
    return { ...source, value: prepareHumanTargetFallback(
      body,
      prepareVaryHumanVariationPlace(source.value, "reach.place", body, "right")(
        record,
        { distance, duration },
      ),
    )(posture).point };
  };
}
