import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieComposition,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanEffort,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionHumanWalkParams,
  IAutoMoviePose,
  IAutoMovieProficiency,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanEveryday } from "../../everyday/AutoMovieMotionHumanEveryday";
import { modifiers as humanEffortModifiers } from "../../internal/human-effort/human-effort/modifiers";
import { prepareSurfaceSwim } from "../../internal/surface-swim/prepareSurfaceSwim";
import { AutoMovieMotionHumanGait } from "../../locomotion/AutoMovieMotionHumanGait";
import { AutoMovieMotionHumanPerformance } from "../../perform/AutoMovieMotionHumanPerformance";
import { requireCapturePerformance } from "./internal/requireCapturePerformance";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { FamilyCaseKit } from "./FamilyCaseKit";
import { TouchVerdicts } from "./TouchVerdicts";
import { everydayVerdicts } from "./internal/everydayVerdicts";

/*
 * Matched visual and displayed-skeleton comparisons for distinct variation
 * mechanisms.
 */
export function* motionDiversityCases(
  only?: (name: string) => boolean,
): Iterable<IMotionCaptureCase> {
  const actor: string = "a";
  const seed: string = "diversity";
  const trained: IAutoMovieProficiency = { type: "level", level: "trained" };
  const seededWave = {
    name: "gesture",
    template: AutoMovieMotionHumanEveryday.gesture,
    params: { kind: "wave", manner: { variation: 1, consistency: 0 } },
  } as const;
  const gesture: IAutoMovieComposition = AutoMovieMotionHumanChain.subject(actor)
    .play(seededWave)
    .play(seededWave).node;
  const crawlStroke: IAutoMovieComposition = AutoMovieMotionHumanChain.subject(
    actor,
  ).play({
    name: "swim",
    template: prepareSurfaceSwim,
    params: { kind: "frontCrawl", count: 2, water: 1.2 },
  }).node;
  const wave: IAutoMovieComposition = AutoMovieMotionHumanChain.subject(
    actor,
  ).play({
    name: "gesture",
    template: AutoMovieMotionHumanEveryday.gesture,
    params: { kind: "wave", manner: { variation: 1 } },
  }).node;
  const stand: IAutoMovieComposition = AutoMovieMotionHumanChain.subject(
    actor,
  ).play({
    name: "stand",
    template: AutoMovieMotionHumanEveryday.stand,
    params: { hold: 2 },
  }).node;
  function walk(params: IAutoMovieMotionHumanWalkParams): IAutoMovieComposition {
    return AutoMovieMotionHumanChain.subject(actor).play({
      name: "walk",
      template: AutoMovieMotionHumanGait.walk,
      params,
    }).node;
  }
  // A neutral manner selects the gait planner with skill-scaled step timing.
  const levelWalk: IAutoMovieComposition = walk({
    to: WALK_DESTINATION,
    manner: {},
  });
  const look: IAutoMovieComposition = AutoMovieMotionHumanChain.subject(actor)
    .play({
      name: "look",
      template: AutoMovieMotionHumanEveryday.look,
      params: {
        target: {
          kind: "point",
          at: { x: 1.53, y: 2.2, z: 1.29 },
          frame: "world",
        },
        cue: "signal",
        duration: 1.2,
      },
    })
    .play({
      name: "look",
      template: AutoMovieMotionHumanEveryday.look,
      params: {
        target: {
          kind: "point",
          at: { x: 0, y: 1.65, z: 2 },
          frame: "world",
        },
        duration: 0.6,
      },
    }).node;
  function level(
    composition: IAutoMovieComposition,
    name: "novice" | "amateur" | "trained" | "elite",
  ): IVariant {
    return {
      label: name,
      seed,
      proficiency: { type: "level", level: name },
      composition,
    };
  }
  const waveLevels: IPair = {
    name: "diversity-wave-level",
    variants: [level(wave, "novice"), level(wave, "trained")],
    feature: "rightHand",
    phaseEvents: WAVE_PHASES,
  };
  function flowVariants(
    pose: (flow: -1 | 1) => IAutoMovieComposition,
  ): readonly [IVariant, IVariant] {
    return [
      { label: "bound", seed, proficiency: trained, composition: pose(1) },
      { label: "free", seed, proficiency: trained, composition: pose(-1) },
    ];
  }
  const walkFlow: IPair = {
    name: "diversity-walk-flow",
    variants: flowVariants((flow): IAutoMovieComposition => {
      const effort: IAutoMovieMotionHumanEffort.IEffort = { flow };
      return walk({
        to: WALK_DESTINATION,
        manner: { effort },
        // Keep the same effective stride to isolate the effect on the arms.
        stride: 1 / humanEffortModifiers(effort).step,
      });
    }),
    feature: "rightHand",
    relativeToHips: true,
    phaseEvents: WALK_PHASES,
  };
  const cases: readonly (IPair | IUnavailablePair)[] = [
    {
      name: "diversity-wave-seed",
      variants: [
        { label: "seed-a", seed, proficiency: trained, composition: gesture },
        {
          label: "seed-b",
          seed: "diversity-b",
          proficiency: trained,
          composition: gesture,
        },
      ],
      feature: "rightHand",
      phaseEvents: WAVE_PHASES,
    },
    {
      name: "diversity-dance-size",
      reason: "Sway needs a prepared template that applies manner.intensity to hip travel and preserves beat1 through beat4 at 120 bpm.",
    },
    {
      name: "diversity-dance-path",
      reason: "Sway needs a prepared template that consumes the path proficiency axis while holding timing and the four beat events fixed.",
    },
    {
      name: "diversity-swim-sequencing",
      variants: [
        {
          label: "loose-coordination",
          seed,
          proficiency: {
            type: "level",
            level: "trained",
            axes: { sequencing: 0 },
          },
          composition: crawlStroke,
        },
        {
          label: "tight-coordination",
          seed,
          proficiency: {
            type: "level",
            level: "trained",
            axes: { sequencing: 1 },
          },
          composition: crawlStroke,
        },
      ],
      feature: "leftHand",
      water: 1.2,
    },
    {
      name: "diversity-squat-pace",
      reason: "The repeated squat needs a prepared template that consumes manner.pace, preserves its pelvis path, and publishes bottom events.",
    },
    waveLevels,
    {
      ...waveLevels,
      name: "diversity-wave-level-phase",
      alignPhase: true,
    },
    {
      ...waveLevels,
      name: "diversity-wave-amateur-elite",
      variants: [level(wave, "amateur"), level(wave, "elite")],
    },
    {
      name: "diversity-stand-level",
      variants: [level(stand, "novice"), level(stand, "trained")],
      feature: "head",
    },
    {
      name: "diversity-walk-level",
      variants: [level(levelWalk, "novice"), level(levelWalk, "trained")],
      feature: "leftFoot",
      phaseEvents: WALK_PHASES,
    },
    {
      name: "diversity-wave-flow",
      variants: flowVariants(
        (flow): IAutoMovieComposition =>
          AutoMovieMotionHumanChain.subject(actor).play({
            name: "gesture",
            template: AutoMovieMotionHumanEveryday.gesture,
            params: { kind: "wave", effort: { flow } },
          }).node,
      ),
      feature: "rightHand",
      phaseEvents: WAVE_PHASES,
    },
    walkFlow,
    {
      ...walkFlow,
      name: "diversity-walk-flow-phase",
      alignPhase: true,
    },
    {
      name: "diversity-look-reaction",
      variants: [level(look, "novice"), level(look, "trained")],
      feature: "head",
      phaseEvents: ["gazeOn", "settled"],
    },
    {
      name: "diversity-squat-depth",
      reason: "The squat needs a prepared template that accepts quarter and parallel depth and publishes bottom1 for both.",
    },
  ];
  let body: FamilyCaseKit.IBody | undefined;
  for (const pair of cases) {
    if (only !== undefined && !only(pair.name)) continue;
    if ("reason" in pair) {
      yield FamilyCaseKit.refused(pair.name, pair.reason);
      continue;
    }
    body ??= FamilyCaseKit.body("m-average");
    try {
      yield compare(body, pair);
    } catch (error: unknown) {
      yield FamilyCaseKit.refused(pair.name, error);
    }
  }
}

/*
 * One side of a matched pair; the simulated subject remains the same.
 */
interface IVariant {
  /*
   * Figure and manifest label.
   */
  label: string;
  /*
   * Performance seed.
   */
  seed: string;
  /*
   * Per-actor proficiency for this take.
   */
  proficiency: IAutoMovieProficiency;
  /*
   * The authored action.
   */
  composition: IAutoMovieComposition;
}

/*
 * Paired takes sharing the body, staging, film seconds and camera.
 */
interface IPair {
  /*
   * The capture's output name.
   */
  name: string;
  /*
   * The two independently prepared takes.
   */
  variants: readonly [IVariant, IVariant];
  /*
   * The bone whose world positions are compared, metres.
   */
  feature: AutoMovieHumanoidBone;
  /*
   * Compare the feature from the character's hips in a traveling action.
   */
  relativeToHips?: boolean;
  /*
   * Water plane, world metres, when the author stages a swim.
   */
  water?: number;
  /*
   * Common instants used to compare parts of the movement at equal phase.
   */
  phaseEvents?: readonly string[];
  /*
   * Draw in the first take's event clock instead of elapsed film seconds.
   */
  alignPhase?: boolean;
}

/*
 * A named comparison whose required template or variation is unavailable.
 */
interface IUnavailablePair {
  name: string;
  reason: string;
}

/*
 * The provenance of a row on the capture clock.
 */
interface IPhaseMark {
  /*
   * The named action event, plus the boundaries of the performance.
   */
  name: string;
  /*
   * The seconds at which this mark occurs in the first and second take.
   */
  time: readonly [number, number];
}
/*
 * Stills are at 12 Hz, with neighboring frames of the native video clock.
 */
const STILL_FPS: number = 12;
const NATIVE_FPS: number = 32;
const WALK_DESTINATION: IAutoMovieVector3 = { x: 0, y: 0, z: 2.4 };
const WALK_PHASES: readonly string[] = [
  "rightHeelStrike1",
  "leftHeelStrike1",
  "rightHeelStrike2",
  "leftHeelStrike2",
  "lastFootfall",
];
const WAVE_PHASES: readonly string[] = ["strokeStart", "strokeEnd"];

/*
 * Prepare each take before sampling it in film seconds.
 */
function compare(figure: FamilyCaseKit.IBody, pair: IPair): IMotionCaptureCase {
  const body: IAutoMovieMotionHumanBody = figure.body;
  const origin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
  function make(variant: IVariant): AutoMovieMotionHumanPerformance {
    return requireCapturePerformance({
      seed: variant.seed,
      performers: [
        {
          subject: "a",
          body,
          at: origin,
          yaw: 0,
          proficiency: variant.proficiency,
        },
      ],
      composition: variant.composition,
    });
  }
  const a: AutoMovieMotionHumanPerformance = make(pair.variants[0]);
  const b: AutoMovieMotionHumanPerformance = make(pair.variants[1]);
  const marks: readonly IPhaseMark[] = phaseMarks(a, b, pair.phaseEvents ?? []);
  const toSecond: (t: number) => number = preparePhaseSecond(marks, 0);
  const toFirst: ((t: number) => number) | null =
    pair.alignPhase === true ? preparePhaseSecond(marks, 1) : null;
  const end: number =
    toFirst === null ? Math.max(a.end, b.end) : a.end;
  function gridAt(last: number): number[] {
    return Array.from(
      { length: Math.ceil(last * STILL_FPS) + 1 },
      (_: unknown, index: number): number => Math.min(index / STILL_FPS, last),
    );
  }
  const seconds: number[] = gridAt(Math.max(a.end, b.end));
  const grid: number[] = toFirst === null ? seconds : gridAt(end);
  const critical: readonly string[] = [
    ...(pair.phaseEvents ?? []),
    "strokeStart",
    "stroke",
    "strokeEnd",
    "retract",
    "settled",
    "rightHeelStrike1",
    "leftHeelStrike1",
    "lastFootfall",
    "beat1",
    "entryLeft1",
    "entryLeft2",
    "breath1",
    "breath2",
    "bottom1",
  ];
  const around: number[] = [a, b].flatMap(
    (take: AutoMovieMotionHumanPerformance, index: number): number[] =>
      take.segments("a").flatMap(({ offset, motion }): number[] =>
        motion.events.flatMap(({ name, time }): number[] => {
          if (!critical.includes(name)) return [];
          const instant: number = offset + time;
          const frame: number = Math.floor(instant * NATIVE_FPS);
          return [
            (frame - 1) / NATIVE_FPS,
            frame / NATIVE_FPS,
            instant,
            (frame + 1) / NATIVE_FPS,
            (frame + 2) / NATIVE_FPS,
          ]
            .filter((t: number): boolean => t >= 0 && t <= take.end)
            .map((t: number): number =>
              index === 1 && toFirst !== null ? toFirst(t) : t,
            );
        }),
      ),
  );
  const times: IMotionCaptureCase.ITime[] = [
    ...new Set([...grid, ...around]),
  ]
    .sort((x: number, y: number): number => x - y)
    .map(
      (time: number): IMotionCaptureCase.ITime => ({
        time,
        label: `${time.toFixed(3)} s`,
      }),
    );
  // Each take's pose reader, held where the take is first known.
  function preparePose(
    take: AutoMovieMotionHumanPerformance,
  ): (t: number) => IAutoMoviePose {
    const poseOf: ReturnType<typeof take.pose> = take.pose("a");
    return (t: number): IAutoMoviePose => poseOf(Math.min(t, take.end));
  }
  // Each take's feature position.
  function prepareRead(
    take: AutoMovieMotionHumanPerformance,
  ): (t: number) => IAutoMovieVector3 {
    const bonesOf: ReturnType<typeof take.bones> = take.bones("a");
    const feature: number = AutoMovieEngineBoneIndex[pair.feature];
    return (t: number): IAutoMovieVector3 => {
      const bones = bonesOf(Math.min(t, take.end));
      const position: IAutoMovieVector3 = bones[feature]!.worldPosition;
      return pair.relativeToHips === true
        ? AutoMovieEngineVector3.subtract(
            position,
            bones[AutoMovieEngineBoneIndex.hips]!.worldPosition,
          )
        : position;
    };
  }
  const poseA: ReturnType<typeof preparePose> = preparePose(a);
  const poseB: ReturnType<typeof preparePose> = preparePose(b);
  const readA: ReturnType<typeof prepareRead> = prepareRead(a);
  const readB: ReturnType<typeof prepareRead> = prepareRead(b);
  const largest: number = Math.max(
    ...seconds.map((t: number): number =>
      AutoMovieEngineVector3.distance(readA(t), readB(t)),
    ),
  );
  const phaseDifference: number = Math.max(
    ...Array.from({ length: 65 }, (_, index: number): number => {
      const t: number = (index / 64) * a.end;
      return AutoMovieEngineVector3.distance(
        readA(t),
        readB(toSecond(t)),
      );
    }),
  );
  const deterministic: boolean = [a, b].every(
    (take: AutoMovieMotionHumanPerformance, index: number): boolean => {
      const actual: ReturnType<typeof preparePose> =
        index === 0 ? poseA : poseB;
      const probes: number[] = [0, 0.172, 0.414, 0.827, 1].map(
        (ratio): number => ratio * take.end,
      );
      const snapshot: string[] = probes.map((t): string =>
        JSON.stringify(actual(t)),
      );
      const rebuilt: ReturnType<typeof preparePose> = preparePose(
        make(pair.variants[index]!),
      );
      return [...probes]
        .reverse()
        .every((t: number, reverse: number): boolean => {
          const expected: string = snapshot[probes.length - 1 - reverse]!;
          return (
            JSON.stringify(actual(t)) === expected &&
            JSON.stringify(rebuilt(t)) === expected
          );
        });
    },
  );
  const verdicts: IMotionCaptureCase.IVerdict[] = [
    {
      ...(toFirst === null
        ? {
            name: `${pair.feature} differs at matched seconds`,
            passed: largest > 1e-6,
            detail: `${(1000 * largest).toFixed(2)} mm maximum difference on the 12 Hz elapsed-time grid`,
          }
        : {
            name: `${pair.feature} differs at matched phases`,
            passed: phaseDifference > 1e-6,
            detail: `${(1000 * phaseDifference).toFixed(2)} mm maximum difference across 65 phase-aligned samples`,
          }),
    },
    {
      name: "same-source repeat and reversed seeks",
      passed: deterministic,
      detail: "Five exact full-pose matches per take on independent rebuilds",
    },
  ];
  const invariant: IMotionCaptureCase.IVerdict | undefined = outcome(
    pair,
    a,
    b,
  );
  if (invariant !== undefined) verdicts.push(invariant);
  for (const [variant, take] of [
    [pair.variants[0], a],
    [pair.variants[1], b],
  ] as const) {
    if (pair.water === undefined)
      for (const check of everydayVerdicts.standard(take, "a", body))
        verdicts.push({ ...check, name: `${variant.label} ${check.name}` });
    else {
      const water: number = pair.water;
      const mouth: ReturnType<typeof TouchVerdicts.preparePlace> =
        TouchVerdicts.preparePlace(take, {
          subject: "a",
          body,
          region: "mouth",
        });
      const breaths: number[] = [1, 2].map((cycle): number =>
        TouchVerdicts.event(take, "a", `breath${cycle}`),
      );
      const clearance: number = Math.min(
        ...breaths.map((t): number => mouth(t).point.y - water),
      );
      verdicts.push({
        name: `${variant.label} mouth clears water at both breaths`,
        passed: clearance > 0,
        detail: `${(1000 * clearance).toFixed(2)} mm minimum at the breathing events`,
      });
    }
  }
  return {
    name: pair.name,
    times,
    performers: [a, b].map(
      (
        _: AutoMovieMotionHumanPerformance,
        index: number,
      ): IMotionCaptureCase.IPerformer => {
        const offset: IAutoMovieVector3 = {
          x: index === 0 ? -0.72 : 0.72,
          y: 0,
          z: 0,
        };
        return {
          id: pair.variants[index]!.label,
          body: figure.man.body,
          pose: (t: number): IAutoMoviePose => {
            const local: number =
              toFirst !== null && index === 1 ? toSecond(t) : t;
            const pose: IAutoMoviePose = (index === 0 ? poseA : poseB)(local);
            return {
              ...pose,
              root: {
                translation: AutoMovieEngineVector3.add(
                  pose.root?.translation ?? origin,
                  offset,
                ),
                rotation:
                  pose.root?.rotation ?? AutoMovieEngineQuaternion.identity(),
                scale: pose.root?.scale ?? { x: 1, y: 1, z: 1 },
              },
            };
          },
        };
      },
    ),
    verdicts,
    ...(pair.water === undefined
      ? {}
      : {
          trails: [
            {
              color: 0x4080c0,
              points: [
                { x: 0, y: pair.water, z: -0.4 },
                { x: 0, y: pair.water, z: 3 },
              ],
            },
          ],
        }),
    metrics: {
      feature: pair.feature,
      featureOrigin: pair.relativeToHips === true ? "hips" : "world",
      maximumSameSecondDifferenceM: largest,
      maximumSamePhaseDifferenceM: phaseDifference,
      phaseMarks: marks,
      renderedClock:
        pair.alignPhase === true
          ? "event phase of first take"
          : "elapsed seconds",
      durationSeconds: [a.end, b.end],
      variants: pair.variants.map(
        ({ label, seed, proficiency, composition }): object => ({
          label,
          seed,
          proficiency,
          composition,
        }),
      ),
      instants: [a, b].map((take: AutoMovieMotionHumanPerformance): object =>
        take.segments("a").map(({ offset, motion }) =>
          motion.events.map(({ name, time }) => ({
            name,
            time: offset + time,
          })),
        ),
      ),
      water: pair.water,
    },
  };
}

/*
 * Keep only homologous events that are strictly ordered in both takes.
 */
function phaseMarks(
  a: AutoMovieMotionHumanPerformance,
  b: AutoMovieMotionHumanPerformance,
  names: readonly string[],
): readonly IPhaseMark[] {
  const selected: readonly string[] = names;
  function events(take: AutoMovieMotionHumanPerformance): [string, number][] {
    return take
      .segments("a")
      .flatMap(({ offset, motion }, index): [string, number][] =>
        motion.events
          .filter(({ name }): boolean => selected.includes(name))
          .map(({ name, time }): [string, number] => [
            `${name}#${index + 1}`,
            offset + time,
          ]),
      )
      .sort((x, y): number => x[1] - y[1]);
  }
  const right: readonly [string, number][] = events(b);
  const result: IPhaseMark[] = [{ name: "start", time: [0, 0] }];
  for (const [name, x] of events(a)) {
    const y: number | undefined = right.find(
      ([other]: [string, number]): boolean => other === name,
    )?.[1];
    const previous: IPhaseMark = result[result.length - 1]!;
    if (
      y === undefined ||
      x <= previous.time[0] ||
      y <= previous.time[1] ||
      x >= a.end ||
      y >= b.end
    )
      continue;
    result.push({ name, time: [x, y] });
  }
  result.push({ name: "end", time: [a.end, b.end] });
  return result;
}

/*
 * Map a film second to the same fraction between two common action events.
 */
function preparePhaseSecond(
  marks: readonly IPhaseMark[],
  from: 0 | 1,
): (t: number) => number {
  const to: 0 | 1 = from === 0 ? 1 : 0;
  const boundary: readonly [number, number] = marks.at(-1)!.time;
  const segments: IPhaseSegment[] = marks.slice(1).map(
    (mark: IPhaseMark, index: number): IPhaseSegment => {
      const start: readonly [number, number] = marks[index]!.time;
      return {
        start: start[from],
        end: mark.time[from],
        value: start[to],
        endValue: mark.time[to],
        rate: (mark.time[to] - start[to]) / (mark.time[from] - start[from]),
      };
    },
  );
  const segmentAt: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAtOrAfter(
      segments.length,
      (index: number): number => segments[index]!.end,
    );
  return (t: number): number => {
    if (t <= 0) return 0;
    if (t >= boundary[from]) return boundary[to];
    const segment: IPhaseSegment = segments[segmentAt(t)]!;
    return t === segment.end
      ? segment.endValue
      : segment.value + (t - segment.start) * segment.rate;
  };
}

interface IPhaseSegment {
  start: number;
  end: number;
  value: number;
  endValue: number;
  rate: number;
}

/*
 * Compare the authored invariant associated with the variable in each pair.
 */
function outcome(
  pair: IPair,
  a: AutoMovieMotionHumanPerformance,
  b: AutoMovieMotionHumanPerformance,
): IMotionCaptureCase.IVerdict | undefined {
  function equal(x: number, y: number): boolean {
    return Math.abs(x - y) <= 1e-9;
  }
  if (pair.name === "diversity-wave-seed") {
    function strokes(take: AutoMovieMotionHumanPerformance): number[] {
      return take
        .segments("a")
        .map(
          ({ motion }: IAutoMovieMotionHumanSegment): number =>
            (motion.events.find(({ name }): boolean => name === "strokeEnd")!
              .time -
              motion.events.find(({ name }): boolean => name === "strokeStart")!
                .time),
        );
    }
    const lengths: number[] = strokes(a);
    const other: number[] = strokes(b);
    return {
      name: "both wave strokes retain their length",
      passed:
        lengths.length === 2 &&
        lengths.every((length: number, index: number): boolean =>
          equal(length, other[index]!),
        ),
      detail: `${lengths.join(", ")} s and ${other.join(", ")} s`,
    };
  }
  if (pair.name === "diversity-swim-sequencing") {
    const x: number = a.bones("a")(a.end)[AutoMovieEngineBoneIndex.hips]!
      .worldPosition.z;
    const y: number = b.bones("a")(b.end)[AutoMovieEngineBoneIndex.hips]!
      .worldPosition.z;
    return {
      name: "both swims finish the same distance in the same time",
      passed: equal(x, y) && equal(a.end, b.end),
      detail: `${x.toFixed(3)} m and ${y.toFixed(3)} m`,
    };
  }
  if (pair.name === "diversity-walk-level") {
    function arrival(take: AutoMovieMotionHumanPerformance): IAutoMovieVector3 {
      // The path ends at the closing feet; the pelvis settles behind them.
      const bones = take.bones("a")(take.end);
      return AutoMovieEngineVector3.scale(
        AutoMovieEngineVector3.add(
          bones[AutoMovieEngineBoneIndex.leftFoot]!.worldPosition,
          bones[AutoMovieEngineBoneIndex.rightFoot]!.worldPosition,
        ),
        0.5,
      );
    }
    const novice: IAutoMovieVector3 = arrival(a);
    const trained: IAutoMovieVector3 = arrival(b);
    const footfall: string = "lastFootfall";
    const fallA: number = TouchVerdicts.event(a, "a", footfall);
    const fallB: number = TouchVerdicts.event(b, "a", footfall);
    return {
      name: "both walks reach the same destination with different footfall timing",
      passed:
        [novice, trained].every(
          (point): boolean =>
            equal(point.x, WALK_DESTINATION.x) &&
            equal(point.z, WALK_DESTINATION.z),
        ) && !equal(fallA, fallB),
      detail: `Last footfalls at ${fallA.toFixed(3)} s and ${fallB.toFixed(3)} s, arrival z ${novice.z.toFixed(3)} m and ${trained.z.toFixed(3)} m`,
    };
  }
  if (
    pair.name === "diversity-walk-flow" ||
    pair.name === "diversity-walk-flow-phase"
  ) {
    const left: IAutoMovieMotionHumanSegment["motion"] =
      a.segments("a")[0]!.motion;
    const right: IAutoMovieMotionHumanSegment["motion"] =
      b.segments("a")[0]!.motion;
    return {
      name: "both walks retain the same footfall schedule",
      passed:
        equal(left.end, right.end) &&
        left.events.length === right.events.length &&
        left.events.every(
          ({ name, time }: IAutoMovieMotionEvent, index: number): boolean =>
            name === right.events[index]!.name &&
            equal(time, right.events[index]!.time),
        ),
      detail: `${left.events.length} instants in ${left.end.toFixed(3)} s and ${right.events.length} instants in ${right.end.toFixed(3)} s`,
    };
  }
  return undefined;
}
