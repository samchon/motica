import {
  AutoMovieEngineConstructionViews,
  AutoMovieEngineIllinois,
  AutoMovieEngineLoftSectionNative,
  AutoMovieEngineLoftViewRead,
  AutoMovieEngineSolidVector,
  AutoMovieEngineViewAxis,
  AutoMovieEngineViewOutline,
  AutoMovieEngineViewOutlineRead,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionView,
  IAutoMovieHumanGlutealParent,
  IAutoMovieGeometryError,
  IAutoMovieRootSearch,
  IAutoMovieViewPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanResultFailure } from "../../result/humanResultFailure";
import { HUMAN_GLUTEAL_PARENT_TOLERANCE } from "./HUMAN_GLUTEAL_PARENT_TOLERANCE";
import type { HumanGlutealParentField } from "./HumanGlutealParentField";
import { humanGlutealParentBoundary } from "./humanGlutealParentBoundary";
import { humanGlutealParentPrepare } from "./humanGlutealParentPrepare";
import { humanGlutealParentTrunkChord } from "./humanGlutealParentTrunkChord";

/**
 * Prepare the actual trunk and same leg once; values and jets remain separate
 * capabilities.
 */
export function humanGlutealParentCreate(
  trunk: IAutoMovieViewPart,
  leg: IAutoMovieHumanGlutealParent.ICreateLeg,
): IAutoMovieResult<IAutoMovieHumanGlutealParent.IParent, IAutoMovieGeometryError, null> {
  const upperResult: IAutoMovieResult<
    HumanGlutealParentField,
    IAutoMovieGeometryError,
    null
  > = humanGlutealParentPrepare(
    trunk,
  );
  if (!upperResult.success) return upperResult;
  const lowerResult: IAutoMovieResult<
    HumanGlutealParentField,
    IAutoMovieGeometryError,
    null
  > = humanGlutealParentPrepare(
    leg.part,
  );
  if (!lowerResult.success) return lowerResult;
  const upper: HumanGlutealParentField = upperResult.value;
  const lower: HumanGlutealParentField = lowerResult.value;
  const readerResult: IAutoMovieResult<ChordReader, IAutoMovieGeometryError, null> = legReader(
    lower,
    leg.view,
  );
  if (!readerResult.success) return readerResult;
  const lowerReader: ChordReader = readerResult.value;
  return {
    success: true,
    value: {
      parts: [trunk, leg.part],
      sources: [upper, lower],
      chord(
        y: number,
        z: number,
      ): IAutoMovieResult<IAutoMovieHumanGlutealParent.IChord[], IAutoMovieGeometryError, null> {
        const a: IAutoMovieResult<IAutoMovieHumanGlutealParent.IChord[], IAutoMovieGeometryError, null> =
          humanGlutealParentTrunkChord(upper, y, z);
        if (!a.success) return a;
        const b: IAutoMovieResult<IAutoMovieHumanGlutealParent.IChord[], IAutoMovieGeometryError, null> =
          lowerReader(y, z);
        if (!b.success) return b;
        return { success: true, value: unite([...a.value, ...b.value]) };
      },
    },
  };
}

/**
 * Bounded discovery subdivisions; absence of a bracket is not an absence proof.
 */
const BRACKETS: number = 16;

/**
 * Prepare the actual proximal path; an AP query changes station as well as
 * phase.
 */
function legReader(
  field: HumanGlutealParentField,
  view: IAutoMovieConstructionView,
): IAutoMovieResult<ChordReader, IAutoMovieGeometryError, null> {
  if (view.axis.type !== "jointed")
    return humanResultFailure(
      `${field.part.name}: gluteal contact needs the actual jointed leg declaration.`,
      "$input.view.axis",
      view.axis.type,
      "the actual jointed leg declaration",
      "construction",
    );
  const centres: Vec3[] = view.axis.centres.map(
    AutoMovieEngineConstructionViews.point,
  );
  const runsResult: ReturnType<typeof AutoMovieEngineViewAxis.runs> =
    AutoMovieEngineViewAxis.runs(
      centres,
      view.axis.halves.map(
        (value: number): number =>
          value * AutoMovieEngineConstructionViews.SCALE,
      ),
    );
  if (!runsResult.success) return runsResult;
  const runs: typeof runsResult.value = runsResult.value;
  if (runs[1] === undefined || centres[2] === undefined)
    return humanResultFailure(
      `${field.part.name}: no actual proximal femur path.`,
      "$input.view.axis",
      view.axis,
      "an admitted proximal femur path",
      "construction",
    );
  const domain: [number, number] = [
    field.source.domain[0],
    Math.min(field.source.domain[1], runs[1].end),
  ];
  const boundsResult: IAutoMovieResult<[number, number], IAutoMovieGeometryError, null> = apBounds(
    field,
    domain,
    centres.slice(0, 3),
  );
  if (!boundsResult.success) return boundsResult;
  const bounds: [number, number] = boundsResult.value;
  function chords(
    y: number,
    z: number,
  ): IAutoMovieResult<IAutoMovieHumanGlutealParent.IChord[], IAutoMovieGeometryError, null> {
    const cache: Map<number, IAutoMovieResult<Reading | null, IAutoMovieGeometryError, null>> = new Map();
    function evaluate(x: number): IAutoMovieResult<Reading | null, IAutoMovieGeometryError, null> {
      const cached: IAutoMovieResult<Reading | null, IAutoMovieGeometryError, null> | undefined = cache.get(x);
      if (cached !== undefined) return cached;
      const value: IAutoMovieResult<Reading | null, IAutoMovieGeometryError, null> = radial(
        field,
        [x, y, z],
        domain,
      );
      cache.set(x, value);
      return value;
    }
    const starts: number[] = Array.from(
      { length: BRACKETS + 1 },
      (_: unknown, i: number): number =>
        bounds[0] + ((bounds[1] - bounds[0]) * i) / BRACKETS,
    );
    const readings: IBracketReading[] = [];
    for (const x of starts) {
      const value: IAutoMovieResult<Reading | null, IAutoMovieGeometryError, null> = evaluate(x);
      if (!value.success) return value;
      readings.push({ x, value: value.value });
    }
    const intersections: IAutoMovieHumanGlutealParent.IBoundary[] = [];
    for (let i: number = 1; i < readings.length; i++) {
      const a: IBracketReading = readings[i - 1]!;
      const b: IBracketReading = readings[i]!;
      if (
        a.value === null ||
        b.value === null ||
        a.value.residual * b.value.residual > 0
      )
        continue;
      // A failed or empty reading has no residual and stops the root search.
      const found: IAutoMovieRootSearch = AutoMovieEngineIllinois.search(
        (x: number): number | null => {
          const at: IAutoMovieResult<Reading | null, IAutoMovieGeometryError, null> = evaluate(x);
          return at.success && at.value !== null ? at.value.residual : null;
        },
        a.x,
        b.x,
        HUMAN_GLUTEAL_PARENT_TOLERANCE,
        100,
      );
      if (typeof found.value !== "number" && found.value.type === "evaluation")
        return humanResultFailure(
          `${field.part.name}: AP contact has no admitted source residual.`,
          "$input.z",
          { y, z, bracket: [a.x, b.x] },
          "an admitted AP residual inside the bracket",
          "construction",
        );
      if (!found.success || typeof found.value !== "number")
        return humanResultFailure(
          `${field.part.name}: AP contact root did not converge.`,
          "$input.z",
          { y, z, bracket: [a.x, b.x] },
          "an AP root that converges within the bracket",
          "construction",
        );
      const root: number = found.value;
      const at: IAutoMovieResult<Reading | null, IAutoMovieGeometryError, null> = evaluate(root);
      if (
        !at.success ||
        at.value === null ||
        Math.abs(at.value.residual) > HUMAN_GLUTEAL_PARENT_TOLERANCE
      )
        return humanResultFailure(
          `${field.part.name}: AP contact has no admitted source residual.`,
          "$input.z",
          { y, z, root },
          "an admitted source residual at the AP root",
          "construction",
        );
      if (
        !intersections.some(
          (old: IAutoMovieHumanGlutealParent.IBoundary): boolean =>
            Math.abs(old.x - root) <= HUMAN_GLUTEAL_PARENT_TOLERANCE,
        )
      )
        intersections.push(
          humanGlutealParentBoundary(field, root, at.value.station, at.value.phase),
        );
    }
    if (intersections.length === 0)
      return humanResultFailure(
        `${field.part.name}: bounded AP search has no admitted contact bracket; absence is not established.`,
        "$input.z",
        { y, z, bounds },
        "an admitted intersection bracket",
        "construction",
      );
    if (intersections.length % 2 !== 0)
      return humanResultFailure(
        `${field.part.name}: AP contact leaves its proximal source domain or has an unresolved tangency.`,
        "$input.z",
        { y, z, intersections: intersections.length },
        "an even set of resolved AP crossings",
        "construction",
      );
    const out: IAutoMovieHumanGlutealParent.IChord[] = [];
    for (let i: number = 0; i < intersections.length; i += 2)
      out.push({ back: intersections[i]!, front: intersections[i + 1]! });
    return { success: true, value: out };
  }
  return { success: true, value: chords };
}

/**
 * Intersect a world point's normal plane with the original proximal path;
 * null when the plane misses the path domain.
 */
function radial(
  field: HumanGlutealParentField,
  point: Vec3,
  domain: [number, number],
): IAutoMovieResult<Reading | null, IAutoMovieGeometryError, null> {
  function plane(station: number): number {
    const frame: ReturnType<IAutoMovieViewPart["axis"]["at"]> =
      field.part.axis.at(station);
    return AutoMovieEngineSolidVector.dot(
      AutoMovieEngineSolidVector.sub(point, frame.origin),
      AutoMovieEngineViewAxis.normal(frame),
    );
  }
  const a: number = plane(domain[0]);
  const b: number = plane(domain[1]);
  if (Math.abs(a) === Infinity || Math.abs(b) === Infinity)
    return humanResultFailure(
      `${field.part.name}: overflowed original path projection.`,
      "$input.point",
      { point, domain },
      "a representable normal-plane projection",
      "construction",
    );
  if (a * b > 0) return { success: true, value: null };
  const station: number | null = AutoMovieEngineIllinois.root(
    plane,
    domain[0],
    domain[1],
    HUMAN_GLUTEAL_PARENT_TOLERANCE,
    100,
  );
  if (station === null || Math.abs(plane(station)) > HUMAN_GLUTEAL_PARENT_TOLERANCE)
    return humanResultFailure(
      `${field.part.name}: no admitted original source-plane projection.`,
      "$input.point",
      { point, domain },
      "an admitted source-plane intersection",
      "construction",
    );
  const frame: ReturnType<IAutoMovieViewPart["axis"]["at"]> =
    field.part.axis.at(station);
  const delta: Vec3 = AutoMovieEngineSolidVector.sub(point, frame.origin);
  const u: number = AutoMovieEngineSolidVector.dot(delta, frame.u);
  const v: number = AutoMovieEngineSolidVector.dot(delta, frame.v);
  const phase: number = Math.atan2(v, u);
  const valuesResult: ReturnType<typeof AutoMovieEngineLoftViewRead.values> =
    AutoMovieEngineLoftViewRead.values(field.source, station);
  if (!valuesResult.success) return valuesResult;
  const values: typeof valuesResult.value = valuesResult.value;
  if (values.extents.every((value: number): boolean => value === 0))
    return {
      success: true,
      value: { residual: Math.hypot(u, v), station, phase },
    };
  try {
    const prepared: ReturnType<typeof AutoMovieEngineLoftSectionNative.point> =
      AutoMovieEngineLoftSectionNative.point(values);
    if (!prepared.success) return prepared;
    const sampled: ReturnType<typeof prepared.value> = prepared.value(phase);
    if (!sampled.success) return sampled;
    return {
      success: true,
      value: {
        residual: Math.hypot(u, v) - Math.hypot(...sampled.value),
        station,
        phase,
      },
    };
  } catch (error: unknown) {
    return humanResultFailure(
      `${field.part.name}: ${error instanceof Error ? error.message : String(error)}`,
      "$input.point",
      { point, station, phase },
      "an admitted source profile at the projection",
      "construction",
    );
  }
}

/**
 * Conservative original-source box used only to bracket the local implicit
 * residual.
 */
function apBounds(
  field: HumanGlutealParentField,
  domain: [number, number],
  centres: Vec3[],
): IAutoMovieResult<[number, number], IAutoMovieGeometryError, null> {
  let radius: number = 0;
  for (const outline of field.source.extents) {
    const stations: number[] = [
      domain[0],
      domain[1],
      ...outline.knots.map((k: IAutoMovieViewPart.IKnot): number => k.station),
      ...AutoMovieEngineViewOutline.criticalStations(outline),
    ].filter((s: number): boolean => s >= domain[0] && s <= domain[1]);
    for (const station of stations) {
      const valueResult: ReturnType<typeof AutoMovieEngineViewOutlineRead.value> =
        AutoMovieEngineViewOutlineRead.value(outline, station);
      if (!valueResult.success) return valueResult;
      radius = Math.max(radius, Math.abs(valueResult.value));
    }
  }
  const reach: number = Math.SQRT2 * radius;
  return {
    success: true,
    value: [
      Math.min(...centres.map((p: Vec3): number => p[0])) - reach,
      Math.max(...centres.map((p: Vec3): number => p[0])) + reach,
    ],
  };
}

/**
 * Union only local occupied AP intervals, retaining each actual outer owner.
 */
function unite(
  chords: IAutoMovieHumanGlutealParent.IChord[],
): IAutoMovieHumanGlutealParent.IChord[] {
  const sorted: IAutoMovieHumanGlutealParent.IChord[] = [...chords].sort(
    (
      a: IAutoMovieHumanGlutealParent.IChord,
      b: IAutoMovieHumanGlutealParent.IChord,
    ): number => a.back.x - b.back.x,
  );
  const out: IAutoMovieHumanGlutealParent.IChord[] = [];
  for (const chord of sorted) {
    const last: IAutoMovieHumanGlutealParent.IChord | undefined = out.at(-1);
    if (last === undefined || chord.back.x > last.front.x + HUMAN_GLUTEAL_PARENT_TOLERANCE)
      out.push({ ...chord });
    else if (chord.front.x > last.front.x) last.front = chord.front;
  }
  return out;
}

/**
 * A calibration-mm point or dimensionless direction.
 */
type Vec3 = AutoMovieVector3Tuple;

/**
 * Value-only radial residual in the actual source plane, without a closest
 * surface foot.
 */
interface Reading {
  /**
   * Query distance minus the actual whole-section radius, mm.
   */
  residual: number;
  /**
   * Actual source-plane station, mm.
   */
  station: number;
  /**
   * Original local polar phase, radians.
   */
  phase: number;
}

/**
 * One parent contact query at a world Y/Z.
 */
type ChordReader = (
  y: number,
  z: number,
) => IAutoMovieResult<IAutoMovieHumanGlutealParent.IChord[], IAutoMovieGeometryError, null>;

/**
 * One AP bracket start with its reading, or null where the plane misses.
 */
interface IBracketReading {
  x: number;
  value: Reading | null;
}
