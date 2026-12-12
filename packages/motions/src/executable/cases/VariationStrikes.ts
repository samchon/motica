import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEnginePhysics,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidRegion,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionHumanSkill,
  IAutoMovieMotionHumanStrikingRecord,
  IAutoMovieMotionTarget,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { prepareHumanColliderPlacement } from "../../internal/collider-placement/prepareHumanColliderPlacement";
import { humanContactSeconds } from "../../internal/human-contact-windows/humanContactSeconds";
import { humanVariationStrike } from "../../internal/seeded-variation/humanVariationStrike";
import { motionHumanVariation } from "../../internal/seeded-variation/motionHumanVariation";
import { STRIKING_DISCIPLINE } from "../../internal/striking-actions/STRIKING_DISCIPLINE";
import { prepareStrikingRegion } from "../../internal/striking-body/prepareStrikingRegion";
import { readStrikingRegionRadius } from "../../internal/striking-body/readStrikingRegionRadius";
import { resolve as humanSkillResolve } from "../../internal/striking-timing/human-skill/resolve";
import { series as humanSkillSeries } from "../../internal/striking-timing/human-skill/series";
import { AutoMovieMotionHumanStrike } from "../../striking/AutoMovieMotionHumanStrike";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { StrikingEventVerdicts } from "./StrikingEventVerdicts";
import { StrikingLimb } from "./StrikingLimb";
import { VariationSeries } from "./VariationSeries";
import { strikingScenarios } from "./strikingScenarios";

/*
 * The strike verdicts of the variation capture: the points a straight punch
 * aims at within the partner's abdomen over `VariationSeries.REPEATS` repeats
 * at `variation` 1, and one performed, varied punch with its defence.
 */
export namespace VariationStrikes {
  /*
   * The least span of the strike points on each tangent axis, region radii.
   */
  export const SPAN: number = 0.5;

  /*
   * The bound on a strike point's distance from the collider surface and from
   * the record's aim, metres.
   */
  export const ON: number = 0.001;

  /*
   * Read the strike verdicts of one striker and one struck body.
   * Parameter body: The striker.
   * Parameter struck: The partner.
   * Returns: The verdicts, and the region's radius with the two dispersions,
   * metres.
   */
  export function read(
    body: IAutoMovieMotionHumanBody,
    struck: IAutoMovieMotionHumanBody,
  ): IAutoMovieResult<IReadResult, IAutoMovieMotionError, IReadResult | null> {
    const verdicts: IMotionCaptureCase.IVerdict[] = [];
    const radius: number = readStrikingRegionRadius(struck, "abdomen");
    const prepared = VariationSeries.perform(body, ready().with(waits(0.8)), { body: struck, gap: range(body) });
    if (!prepared.success) return { ...prepared, value: null };
    const read = prepareStrikes(struck, prepared.value);
    const admittedNovice: ReturnType<typeof read> = read(0);
    if (!admittedNovice.success) return { ...admittedNovice, value: null };
    const admittedExpert: ReturnType<typeof read> = read(1);
    if (!admittedExpert.success) return { ...admittedExpert, value: null };
    const novice: IStruck[] = admittedNovice.value;
    const expert: IStruck[] = admittedExpert.value;
    for (const [label, run] of [
      ["0", novice],
      ["1", expert],
    ] as const) {
      const off: number = Math.max(
        ...run.map((s: IStruck): number => Math.abs(s.gap)),
      );
      verdicts.push({
        name: `strike points on the collider, proficiency ${label}`,
        passed: off <= VariationStrikes.ON,
        detail: `${(1000 * off).toFixed(3)} mm at most from the surface over ${run.length}; bound ${1000 * VariationStrikes.ON} mm`,
      });
      const elsewhere: IStruck[] = run.filter(
        (s: IStruck): boolean => s.nearest !== "abdomen",
      );
      verdicts.push({
        name: `strike points nearest to abdomen, proficiency ${label}`,
        passed: elsewhere.length === 0,
        detail: `${run.length - elsewhere.length} of ${run.length}${elsewhere.length === 0 ? "" : `; first other: ${elsewhere[0]!.nearest}`}`,
      });
    }
    for (const axis of ["y", "x"] as const) {
      const values: number[] = novice.map(
        (s: IStruck): number => s.point[axis] - s.centre[axis],
      );
      const span: number = (Math.max(...values) - Math.min(...values)) / radius;
      verdicts.push({
        name: `strike points span ${axis === "y" ? "upward" : "sideways"}`,
        passed: span >= VariationStrikes.SPAN,
        detail: `${span.toFixed(2)} of the region's ${(1000 * radius).toFixed(0)} mm radius; bound ${VariationStrikes.SPAN}`,
      });
    }
    function offsets(run: IStruck[]): IAutoMovieVector3[] {
      return run.map((s: IStruck): IAutoMovieVector3 =>
        AutoMovieEngineVector3.subtract(s.point, s.centre),
      );
    }
    const wide: number = VariationSeries.dispersion(offsets(novice));
    const narrow: number = VariationSeries.dispersion(offsets(expert));
    verdicts.push({
      name: "strike point dispersion ratio",
      // A novice whose strike points do not spread at all shows no variation.
      passed: wide > 0 && wide >= VariationSeries.RATIO * narrow,
      detail: `${(1000 * wide).toFixed(1)} mm at proficiency 0, ${(1000 * narrow).toFixed(1)} mm at 1, ratio ${(wide / narrow).toFixed(2)}; bound ${VariationSeries.RATIO}`,
    });
    const defence = defended(body, struck);
    verdicts.push(...(defence.value ?? []));
    const value = { verdicts, metrics: { radius, wide, narrow } };
    const warnings = [...(prepared.warnings ?? []), ...(defence.warnings ?? [])];
    return { ...defence, value, ...(warnings.length === 0 ? {} : { warnings }) };
  }
}

/*
 * The record of `IReadResult`'s site.
 */
type IReadResult = {
  verdicts: IMotionCaptureCase.IVerdict[];
  metrics: IReadMetricsResult;
};

/*
 * The record of `IReadMetricsResult`'s site.
 */
type IReadMetricsResult = { radius: number; wide: number; narrow: number };

/*
 * One repeat's strike point.
 */
interface IStruck {
  /*
   * The point aimed at on the struck body, world metres.
   */
  point: IAutoMovieVector3;

  /*
   * The region's own point on the struck body, world metres.
   */
  centre: IAutoMovieVector3;

  /*
   * The point's signed distance from the struck body's colliders, metres.
   */
  gap: number;

  /*
   * The region nearest to the point on the body at rest.
   */
  nearest: AutoMovieHumanoidRegion;
}

/*
 * The target of the varied punch.
 */
const ABDOMEN: IAutoMovieMotionTarget = {
  kind: "person",
  subject: "b",
  region: "abdomen",
};

/*
 * The partner's standing guard.
 */
function waits(seconds: number): AutoMovieMotionHumanChain {
  return AutoMovieMotionHumanChain.subject("b").play({
    name: "guard",
    template: AutoMovieMotionHumanStrike.guard,
    params: {
      duration: seconds,
      facing: { kind: "person", subject: "a", region: "face" },
    },
  });
}

/*
 * The striker's guard before a punch.
 */
function ready(seconds: number = 0.8): AutoMovieMotionHumanChain {
  return AutoMovieMotionHumanChain.subject("a").play({
    name: "guard",
    template: AutoMovieMotionHumanStrike.guard,
    params: {
      duration: seconds,
      facing: { kind: "person", subject: "b", region: "face" },
    },
  });
}

/*
 * The distance between the two, a jab's range of the striker.
 */
function range(body: IAutoMovieMotionHumanBody): number {
  return (
    strikingScenarios.JAB_RANGE * StrikingLimb.length(body, "leftHand", false)
  );
}

/*
 * The offset one repeat of a punch aims at within the abdomen: the owner's
 * strike offset on the series the performance gives the punch's repeat, so it
 * is the offset a performed punch carries on its plan (`defended` compares the
 * two on a performed punch).
 */
function aimed(
  struck: IAutoMovieMotionHumanBody,
  anchor: string,
  index: number,
  proficiency: number,
): IAutoMovieResult<IAutoMovieHumanoidSurfaces.ITangent, IAutoMovieMotionError, null> {
  const skill: IAutoMovieMotionHumanSkill = humanSkillResolve(
    { type: "level", level: "trained" },
    "variation",
  );
  const source: ReturnType<typeof motionHumanVariation> = motionHumanVariation(
      {
        skill,
        series: (channel: string) => ({
          random: humanSkillSeries(skill, "a", anchor, channel),
          index,
        }),
      },
      { variation: 1, consistency: proficiency },
  );
  return source.success ? { ...source, value: humanVariationStrike(
    source.value, "point", { radius: readStrikingRegionRadius(struck, "abdomen"), scatter: 0 },
  ) } : source;
}

/*
 * The strike points of the repeats of a punch at the partner's abdomen, on the
 * partner standing in their guard. A performed punch at a person costs its
 * whole contact search, so the repeats are read from the owner and one
 * performed punch is checked against it in `defended`.
 */
function prepareStrikes(
  struck: IAutoMovieMotionHumanBody,
  performance: IAutoMovieMotionHumanPerformance.IView,
): (proficiency: number) => IAutoMovieResult<IStruck[], IAutoMovieMotionError, IStruck[] | null> {
  const bones = performance.bones("b")(0.4);
  const placed = prepareHumanColliderPlacement(struck)(bones);
  // Each placed collider's distance reader to a world point, prepared once.
  const distances: readonly AutoMovieEnginePhysics.SegmentDistance[] =
    placed.flatMap(
      ({ pose, shapes }): AutoMovieEnginePhysics.SegmentDistance[] =>
        shapes.map((shape): AutoMovieEnginePhysics.SegmentDistance =>
          AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(shape)(
            pose,
          ),
        ),
    );
  const centre: IAutoMovieVector3 = prepareStrikingRegion(
    struck,
    "abdomen",
  )(bones).point;
  // At rest, where the region's radius is defined.
  const offsetOf: ReturnType<
    typeof AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfaceOffset
  > = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfaceOffset(
    struck.skeleton,
    struck.profile,
    "abdomen",
  );
  function rest(region: AutoMovieHumanoidRegion): IAutoMovieVector3 {
    const frame = struck.surfaces.regions[region];
    return AutoMovieEngineVector3.add(
      struck.rest[AutoMovieEngineBoneIndex[frame.bone]]!,
      frame.point,
    );
  }
  return (proficiency: number): IAutoMovieResult<IStruck[], IAutoMovieMotionError, IStruck[] | null> => {
    const out: IStruck[] = [];
    for (let i: number = 0; i < VariationSeries.REPEATS; i++) {
    const planned: ReturnType<typeof aimed> = aimed(
      struck,
      "punch",
      i,
      proficiency,
    );
    if (!planned.success) return { ...planned, value: out.length === 0 ? null : out };
    const tangent: IAutoMovieHumanoidSurfaces.ITangent = planned.value;
    const point: IAutoMovieVector3 = prepareStrikingRegion(
      struck,
      "abdomen",
      tangent,
    )(bones).point;
    let gap: number = Infinity;
    for (const distance of distances)
      gap = Math.min(gap, distance(point, point));
    const frame: IAutoMovieHumanoidSurfaces.IFrame = offsetOf(tangent);
    const still: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      struck.rest[AutoMovieEngineBoneIndex[frame.bone]]!,
      frame.point,
    );
    let nearest: AutoMovieHumanoidRegion = "abdomen";
    let least: number = Infinity;
    for (const region of Object.keys(
      struck.surfaces.regions,
    ) as AutoMovieHumanoidRegion[]) {
      const d: number = AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(rest(region), still),
      );
      if (d < least) {
        least = d;
        nearest = region;
      }
    }
      out.push({ point, centre, gap, nearest });
    }
    return { success: true, value: out };
  };
}
/*
 * The record of `IDefendedReadResult`'s site.
 */
type IDefendedReadResult = {
  carried: IAutoMovieHumanoidSurfaces.ITangent | undefined;
  audit: IAutoMovieVector3;
  point: IAutoMovieVector3;
};

/*
 * Two performed, varied punches at the abdomen. Against a partner standing in
 * their guard, the plan carries the owner's offset for that repeat, and the
 * record's aim (its planned point less its landing offset) moves from that of
 * the same punch without variation by what the varied point moves from the
 * region's own point. The two are compared as moves because the record's plan
 * is a prediction made at the launch, not the partner's point at the contact.
 * Against a cover forced to fail, the cover classes as declared: a reactive
 * cover is never in time against a lead straight, whose preparation shows the
 * least, so the failed cover is the outcome its timing reaches.
 */
function defended(
  body: IAutoMovieMotionHumanBody,
  struck: IAutoMovieMotionHumanBody,
): IAutoMovieResult<IMotionCaptureCase.IVerdict[], IAutoMovieMotionError, IMotionCaptureCase.IVerdict[] | null> {
  const varied = {
    technique: "straight",
    at: ABDOMEN,
    manner: { variation: 1, aimSkill: 0 },
  } as const;
  function read(manner: boolean): IAutoMovieResult<IDefendedReadResult, IAutoMovieMotionError, null> {
    const planned = VariationSeries.perform(
        body,
        ready(2)
          .play({
            name: "punch",
            template: AutoMovieMotionHumanStrike.punch,
            params: manner ? varied : { technique: "straight", at: ABDOMEN },
            discipline: STRIKING_DISCIPLINE,
          })
          .with(waits(4)),
        { body: struck, gap: range(body) },
      );
    if (!planned.success) return { ...planned, value: null };
    const standing = planned.value;
    const punch: IAutoMovieMotionHumanSegment = standing
      .segments("a")
      .find((g: IAutoMovieMotionHumanSegment): boolean => g.name === "punch")!;
    const record: IAutoMovieMotionHumanStrikingRecord.IRecord | undefined =
      StrikingLimb.record(punch);
    if (record === undefined || punch.motion.decisive === undefined)
      throw new Error("A punch records its aim and has a contact");
    const landing: number = humanContactSeconds({
      contact: punch.motion.decisive,
      events: punch.motion.events,
    })!;
    const value: IDefendedReadResult = {
      carried: punch.motion.aimed,
      audit: AutoMovieEngineVector3.subtract(record.planned, record.offset),
      point: prepareStrikingRegion(
        struck,
        "abdomen",
        punch.motion.aimed,
      )(standing.bones("b")(punch.offset + landing)).point,
    };
    return { ...planned, value };
  }
  const baseline = read(false);
  if (!baseline.success) return baseline;
  const variedAim = read(true);
  if (!variedAim.success) return variedAim;
  const plain = baseline.value;
  const moved = variedAim.value;
  const sampled: ReturnType<typeof aimed> = aimed(
    struck,
    "punch",
    0,
    0,
  );
  if (!sampled.success) return sampled;
  const expected: IAutoMovieHumanoidSurfaces.ITangent = sampled.value;
  const carried: IAutoMovieHumanoidSurfaces.ITangent | undefined =
    moved.carried;
  const apart: number = AutoMovieEngineVector3.length(
    AutoMovieEngineVector3.subtract(
      AutoMovieEngineVector3.subtract(moved.audit, plain.audit),
      AutoMovieEngineVector3.subtract(moved.point, plain.point),
    ),
  );
  const covered = VariationSeries.perform(
    body,
    ready()
      .play({
        name: "punch",
        template: AutoMovieMotionHumanStrike.punch,
        params: varied,
        anchor: "body",
        discipline: STRIKING_DISCIPLINE,
      })
      .with(
        waits(0.8).play({
          name: "defend",
          template: strikingScenarios.DEFEND,
          params: { kind: "cover", against: "body", outcome: "fail" },
        }),
      ),
    { body: struck, gap: range(body) },
  );
  const value: IMotionCaptureCase.IVerdict[] = [
    {
      name: "the performed punch carries the owner's strike offset",
      passed:
        carried !== undefined &&
        carried.up === expected.up &&
        carried.out === expected.out &&
        Math.hypot(carried.up, carried.out) > 0,
      detail: `up ${carried?.up.toFixed(4)} out ${carried?.out.toFixed(4)} m, the owner's up ${expected.up.toFixed(4)} out ${expected.out.toFixed(4)} m`,
    },
    {
      name: "the record's aim moves with the strike point",
      passed: apart <= VariationStrikes.ON,
      detail: `${(1000 * apart).toFixed(3)} mm between the record's move and the varied point's move; bound ${1000 * VariationStrikes.ON} mm`,
    },
  ];
  if (covered.success)
    value.push(StrikingEventVerdicts.defence("b", covered.value.segments("b")
      .find((g: IAutoMovieMotionHumanSegment): boolean => g.name === "defend")!));
  const warnings = [...(baseline.warnings ?? []), ...(variedAim.warnings ?? []), ...(covered.warnings ?? [])];
  return { ...covered, value, ...(warnings.length === 0 ? {} : { warnings }) };
}
