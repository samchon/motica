import { humanCalibratedValue } from "../../result/humanCalibratedValue";
import {
  AutoMovieEngineConstructionPortCurve,
  AutoMovieEngineLoftViewFullSource,
  AutoMovieEnginePeriodicCubic,
  AutoMovieEngineSolidVector,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieConstructionSplitBand,
  IAutoMovieHumanF1NativeRoot,
  IAutoMovieLoftViewFullSource,
  IAutoMoviePeriodicCubic,
  IAutoMovieSolidSurface,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { readHumanF1RootTargets } from "../f1-native-root-control/readHumanF1RootTargets";
import { prepareHumanF1RootLevel } from "../f1-native-root-level/prepareHumanF1RootLevel";
import { prepareHumanRootVectorJet } from "../root-clock/prepareHumanRootVectorJet";

/*
 * Resolve F1 native root operator correspondences.
 */
/**
 * Issue an actual parent-source level loop, the existing native child rail and
 * their actual operator correspondence. Off-surface affine targets survive only
 * as observations of the discarded hypothesis, never as constraints.
 */
export function resolveHumanF1NativeRoot(
  input: IInput,
): IAutoMovieHumanF1NativeRoot.IRootSpec {
  const { original, parent, scale, reader, candidate, placement }: IInput = input;
  const child: IAutoMovieLoftViewFullSource.IReader = humanCalibratedValue(AutoMovieEngineLoftViewFullSource.create(
    candidate,
  ));
  const cut: IAutoMovieHumanF1NativeRoot.ILevelResult = prepareHumanF1RootLevel(
    {
      original,
      prepared: original.level,
      parent,
      reader,
      candidate,
      scale,
      footprint: placement?.loop,
    },
  );
  const rails: number[] = placement === undefined
    ? [...original.input.rails]
    : original.input.rails.map(
        (station: number): number => station + placement.stationAdvance,
      );
  const periodic: IAutoMoviePeriodicCubic.IPrepared | undefined =
    rails.length === 1 ? undefined : AutoMovieEnginePeriodicCubic.create(rails);
  const range: readonly [number, number] =
    periodic === undefined ? [rails[0]!, rails[0]!] : periodic.range();
  if (range[0] < child.domain[0] || range[1] > child.domain[1])
    throw new Error(
      original.input.name +
        ": original material rail enclosure leaves the actual candidate source domain",
    );
  const railAt: (phase: number) => number =
    periodic === undefined ? (): number => rails[0]! : periodic.at;
  const ring: NonNullable<ReturnType<typeof child.pointAt>["value"]> | undefined =
    periodic === undefined ? humanCalibratedValue(child.pointAt(rails[0]!)) : undefined;
  function childPoint(stage: string, station: number, phase: number): V {
    if (ring === undefined || station !== rails[0]!)
      return point(child, candidate.name, stage, station, phase);
    try {
      return humanCalibratedValue(ring(phase));
    } catch (error: unknown) {
      throw refusal(error, candidate.name, stage, child.domain, station, phase);
    }
  }
  const chart: [number, number][] = AutoMovieEngineConstructionPortCurve.chart(
    cut.loop,
    original.input.count,
  ).addresses;
  const points: V[] = chart.map(([s, t]: [number, number]): V =>
    point(reader, parent.name, "published-parent-chart", s, t),
  );
  const surface: IAutoMovieSolidSurface = {
    name: candidate.name,
    period: turn,
    orientation: 1,
    domain: [...child.domain],
    point: (s: number, t: number): ReturnType<typeof child.point> =>
      ring === undefined || s !== rails[0]! ? child.point(s, t) : ring(t),
    jet: (s: number, t: number): ReturnType<typeof child.jet> => child.jet(s, t),
  };
  const side: IAutoMovieConstructionSplitBand.ISide = {
    surface,
    station: rails[0]!,
    into: 1,
    along: (phase: number): ReturnType<NonNullable<IAutoMovieConstructionSplitBand.ISide["along"]>> => ({ success: true, value: railAt(phase) }),
  };
  const phasesResult: ReturnType<typeof AutoMovieEngineConstructionPortCurve.correspondence> = AutoMovieEngineConstructionPortCurve.correspondence(
    side,
    points,
    original.input.correspondence,
  );
  if (!phasesResult.success)
    throw new AggregateError(phasesResult.errors, original.input.name + ": actual source clock", { cause: phasesResult });
  const phases: number[] = phasesResult.value;

  // A local source-control identity borrows the original clock exactly. It
  // makes no person-level selection and never suppresses changed controls.
  const originalPoints: boolean = points.every((p: V, k: number): boolean =>
    p.every((v: number, j: number): boolean =>
      Object.is(v, original.parent[k]![j]),
    ),
  );
  const childPoints: V[] = phases.map((phase: number): V =>
    childPoint("issued-child-rail", railAt(phase), phase),
  );
  const unchanged: boolean =
    scale[0] === 1 &&
    scale[1] === 1 &&
    originalPoints &&
    phases.every(
      (phase: number, k: number): boolean =>
        Object.is(phase, original.childPhases[k]) &&
        childPoints[k]!.every((v: number, j: number): boolean =>
          Object.is(v, original.child[k]![j]),
        ),
    );
  const wall: V[] = original.charts.map(([s, t]: [number, number]): V =>
    point(reader, parent.name, "discarded-target-original-address", s, t),
  );
  const diagnostic: IAutoMovieHumanF1NativeRoot.ICurves = readHumanF1RootTargets(
    {
      parent: original.parent,
      child: original.child,
      wall,
      basis: original.input.basis,
      scale,
    },
  );
  const clockParent: ReturnType<typeof prepareHumanRootVectorJet> = prepareHumanRootVectorJet(
    diagnostic.parent,
  );
  const clockChild: ReturnType<typeof prepareHumanRootVectorJet> = prepareHumanRootVectorJet(
    diagnostic.child,
  );
  const rows: IAutoMovieHumanF1NativeRoot.IRootRow[] = phases.map(
    (phase: number, k: number): IAutoMovieHumanF1NativeRoot.IRootRow => {
      const address: [number, number] = chart[k]!;
      const station: number = railAt(phase);

      // Both real physical2 capabilities are premises of publishing this root.
      // In particular a value-only candidate cannot invent transverse data.
      jet(
        reader,
        parent.name,
        "published-parent-physical2",
        address[0],
        address[1],
      );
      jet(child, candidate.name, "issued-child-physical2", station, phase);
      const eC: V = AutoMovieEngineSolidVector.sub(points[k]!, diagnostic.parent[k]!);
      const eQ: V = AutoMovieEngineSolidVector.sub(childPoints[k]!, diagnostic.child[k]!);
      return {
        level: cut.columns[k]!,
        clock: (turn * k) / original.input.count,
        sourceClock: (turn * k) / original.input.count,
        parentAddress: address,
        targetChildAddress: [station, phase],
        targetParent: diagnostic.parent[k]!,
        targetChild: diagnostic.child[k]!,
        actualParent: points[k]!,
        actualChild: childPoints[k]!,
        eC,
        eQ,
        pairedGap: AutoMovieEngineSolidVector.sub(eQ, eC),
      };
    },
  );

  /**
   * Candidate/final source equality is separate from the discarded-target
   * residual.
   */
  const inspect: IAutoMovieHumanF1NativeRoot.IRootSpec["inspect"] = (
    part: IAutoMovieViewPart,
  ): IAutoMovieHumanF1NativeRoot.IInspection[] => {
    const final: ReturnType<typeof AutoMovieEngineLoftViewFullSource.create> =
      AutoMovieEngineLoftViewFullSource.create(part);
    return rows.map(
      (
        row: IAutoMovieHumanF1NativeRoot.IRootRow,
      ): IAutoMovieHumanF1NativeRoot.IInspection => {
        const [s, phase]: [number, number] = row.targetChildAddress;
        if (!final.success) return { ...final, value: { ...row, reading: null } };
        const host: ReturnType<typeof reader.jet> = reader.jet(...row.parentAddress);
        const provisional: ReturnType<typeof child.jet> = child.jet(s, phase);
        const emitted: ReturnType<typeof final.value.jet> = final.value.jet(s, phase);
        const warnings: IAutoMovieGeometryError[] = [
          ...(final.warnings ?? []),
          ...(host.warnings ?? []),
          ...(provisional.warnings ?? []),
          ...(emitted.warnings ?? []),
        ];
        if (!host.success || !provisional.success || !emitted.success)
          return {
            success: false,
            value: { ...row, reading: null },
            errors: [
              ...(host.success ? [] : host.errors),
              ...(provisional.success ? [] : provisional.errors),
              ...(emitted.success ? [] : emitted.errors),
            ],
            warnings,
          };
        const parent2: IAutoMovieSolidSurface.IJet = host.value;
        const candidate2: IAutoMovieSolidSurface.IJet = provisional.value;
        const actual2: IAutoMovieSolidSurface.IJet = emitted.value;
          const eQ: V = AutoMovieEngineSolidVector.sub(actual2.p, row.targetChild);
          const signed: IAutoMovieSolidSurface.IJet = {
            p: AutoMovieEngineSolidVector.sub(actual2.p, candidate2.p),
            u: AutoMovieEngineSolidVector.sub(actual2.u, candidate2.u),
            v: AutoMovieEngineSolidVector.sub(actual2.v, candidate2.v),
            uu: AutoMovieEngineSolidVector.sub(actual2.uu, candidate2.uu),
            uv: AutoMovieEngineSolidVector.sub(actual2.uv, candidate2.uv),
            vv: AutoMovieEngineSolidVector.sub(actual2.vv, candidate2.vv),
          };
          const reading: IAutoMovieHumanF1NativeRoot.IReading = {
            targetClock2: {
              parent: clockParent(row.sourceClock),
              child: clockChild(row.sourceClock),
            },
            railReclockStationResidualMm: s - row.targetChildAddress[0],
            normalAndTangent: {
              parent: components(row.eC, parent2),
              candidate: components(row.eQ, candidate2),
              final: components(eQ, actual2),
            },
            physicalParent2: parent2,
            physicalCandidate2: candidate2,
            physicalFinal2: actual2,
            protectedSourceSigned: signed,
            candidateResidual: {
              eC: row.eC,
              eQ: row.eQ,
              pairedGap: row.pairedGap,
            },
            finalResidual: {
              eC: row.eC,
              eQ,
              pairedGap: AutoMovieEngineSolidVector.sub(eQ, row.eC),
            },
            units:
              "actual physical2: station-mm/phase-radians; affine-target clock2 and eC/eQ/g are discarded-hypothesis diagnostics, not the new source-membership residual",
          };
        return { success: true, value: { ...row, reading }, warnings };
      },
    );
  };

  /**
   * Retain an original search line only under unchanged root and material
   * bindings.
   */
  const seed: IAutoMovieHumanF1NativeRoot.IRootSpec["seed"] = (
    beforePart: IAutoMovieViewPart,
    afterPart: IAutoMovieViewPart,
    old: IAutoMovieHumanF1NativeRoot.ISeed,
  ): IAutoMovieHumanF1NativeRoot.ISeedTransport => {
    if (
      old.from < 0 || old.to > 1 || old.to <= old.from
    )
      throw new Error("original seed window must be ordered");
    const before: IAutoMovieLoftViewFullSource.IReader =
      humanCalibratedValue(AutoMovieEngineLoftViewFullSource.create(beforePart));
    const after: IAutoMovieLoftViewFullSource.IReader = humanCalibratedValue(AutoMovieEngineLoftViewFullSource.create(
      afterPart,
    ));
    const controls: IAutoMovieHumanF1NativeRoot.ISeedTransport["controls"] = [
      old.from,
      (old.from + old.to) / 2,
      old.to,
    ].map(
      (
        share: number,
      ): IAutoMovieHumanF1NativeRoot.ISeedTransport["controls"][number] => {
        const s: number =
          before.domain[0] + share * (before.domain[1] - before.domain[0]);
        const p: V = point(
          before,
          beforePart.name,
          "original-search-material",
          s,
          old.phase,
        );
        const q: V = point(
          after,
          afterPart.name,
          "current-search-material",
          s,
          old.phase,
        );
        return {
          original: [s, old.phase],
          actual: [s, old.phase],
          target: p,
          point: q,
          residual: AutoMovieEngineSolidVector.sub(q, p),
          sourceClock: 0,
        };
      },
    );
    const literal: boolean =
      unchanged &&
      before.domain[0] === after.domain[0] &&
      before.domain[1] === after.domain[1] &&
      controls.every(
        (
          c: IAutoMovieHumanF1NativeRoot.ISeedTransport["controls"][number],
        ): boolean =>
          c.point.every((v: number, j: number): boolean =>
            Object.is(v, c.target[j]),
          ),
      );
    const lo: number = controls[0]!.actual[0];
    const hi: number = controls[2]!.actual[0];
    if (lo < after.domain[0] || hi > after.domain[1] || hi <= lo)
      throw new Error(
        "original physical seed controls leave their current cutter source domain",
      );
    const span: number = after.domain[1] - after.domain[0];
    return {
      seed: literal
        ? { ...old }
        : {
            phase: old.phase,
            from: (lo - after.domain[0]) / span,
            to: (hi - after.domain[0]) / span,
          },
      unchanged: literal,
      controls,
      qualification:
        "original physical material search controls; changed production roots use their separately named actual band-chart point prior, never this as a failed-search fallback",
    };
  };
  return {
    loop: cut.loop,
    railStations: rails,
    railDistances: rails.map((s: number): number => s - child.domain[0]),
    range,
    rows,
    unchanged,
    inspect,
    seed,
    qualification: placement === undefined
      ? "qualified actual parent-source elliptic-level P, original child material rail and actual operator angle/length clock; finite-column branch checks, no all-domain uniqueness or clinical claim; old affine eC/eQ/g remain discarded-hypothesis diagnostics"
      : "held mammary wall footprint and child material ring on corrected sources; actual operator clock with elliptic levels recorded at the held addresses",
  };
}

/**
 * Complete current sources from one invocation, before lofting or any band.
 */
interface IInput {
  /**
   * Borrowed original control, source and actual-clock calibration.
   */
  original: IAutoMovieHumanF1NativeRoot.ICalibration;
  /**
   * Current complete parent source and its already prepared reader.
   */
  parent: IAutoMovieViewPart;
  /**
   * Independent caliper ratios in the original directional basis.
   */
  scale: readonly [number, number];
  /**
   * Complete current parent, including its source-owned reliefs and shifts.
   */
  reader: IAutoMovieLoftViewFullSource.IReader;
  /**
   * Independently generated complete child root definition.
   */
  candidate: IAutoMovieViewPart;
  placement?: IAutoMovieHumanF1NativeRoot.IPlacement;
}

type V = AutoMovieVector3Tuple;

const turn: number = 2 * Math.PI;

/**
 * Actual normal/tangent projection, preserving singular physical-source data.
 */
function components(
  error: V,
  jet: IAutoMovieSolidSurface.IJet,
): IAutoMovieHumanF1NativeRoot.IProjection {
  const n: V = AutoMovieEngineSolidVector.cross(jet.u, jet.v);
  const length: number = Math.hypot(...n);
  if (Math.abs(length) === Infinity || length <= 0)
    return { unavailable: "actual physical source normal is singular" };
  const normal: number = AutoMovieEngineSolidVector.dot(error, n) / length;
  return {
    normal,
    tangent: error.map(
      (v: number, k: number): number => v - (normal * n[k]!) / length,
    ) as V,
  };
}

/**
 * Keep the original admission reason without inventing a numeric substitute.
 */
function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Add callsite coordinates to the original Point0 refusal, with one reader
 * call.
 */
function point(
  reader: IAutoMovieLoftViewFullSource.IReader,
  source: string,
  stage: string,
  s: number,
  t: number,
): V {
  try {
    return humanCalibratedValue(reader.point(s, t));
  } catch (error: unknown) {
    throw refusal(error, source, stage, reader.domain, s, t);
  }
}

/**
 * Add physical2 callsite context without evaluating Point0 or another jet.
 */
function jet(
  reader: IAutoMovieLoftViewFullSource.IReader,
  source: string,
  stage: string,
  s: number,
  t: number,
): IAutoMovieSolidSurface.IJet {
  try {
    return humanCalibratedValue(reader.jet(s, t));
  } catch (error: unknown) {
    throw refusal(error, source, stage, reader.domain, s, t);
  }
}

/**
 * Keep nonfinite coordinates explicit rather than losing them to JSON null.
 */
function refusal(
  error: unknown,
  source: string,
  stage: string,
  domain: readonly [number, number],
  s: number,
  t: number,
): Error {
  return new Error(
    message(error) +
      "; diagnostic=" +
      JSON.stringify(
        {
          source,
          stage,
          address: [s, t],
          domain,
          value: "unavailable:original reader refused this query",
        },
        (_key: string, value: unknown): unknown =>
          typeof value === "number" && Math.abs(value) === Infinity
            ? "infinite:" + String(value)
            : value,
      ),
    { cause: error },
  );
}
