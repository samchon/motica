import {
  AutoMovieEngineIllinois,
  AutoMovieEnginePlanarHull,
  AutoMovieEngineViewCurves,
  AutoMovieEngineViewOutline,
  AutoMovieEngineViewSection,
} from "@automovie/engine";
import type {
  IAutoMovieConstructionView,
  IAutoMovieHumanTrunkTape,
  IAutoMovieGeometryError,
  IAutoMovieViewCurves,
  IAutoMovieViewPart,
  IAutoMovieViewSection,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanResultFailure } from "../../result/humanResultFailure";
import { HUMAN_TRUNK_TAPE_PHASES } from "./HUMAN_TRUNK_TAPE_PHASES";
import { humanResultReason } from "../../result/humanResultReason";
import { humanResultContext } from "../../result/humanResultContext";

/**
 * Solve the base's shoulder at the site.
 *
 * @param input The site, the base's box, the masses and the tape.
 * @returns The shoulder and the diagnostics.
 */
export function humanTrunkTapeSolve(
  input: IAutoMovieHumanTrunkTape.IInput,
): IAutoMovieHumanTrunkTape.IResult {
  const reach: IAutoMovieViewSection.IRange | null =
    AutoMovieEngineViewSection.range(input.plane.box);
  if (reach === null)
    return {
      shoulder: null,
      diagnostics: [
        {
          producer: input.producer,
          level: 2,
          contract: "tape",
          detail: `the box [${input.plane.box.extents.join(", ")}] mm admits no valid section`,
        },
      ],
    };

  // At the common AP-axis level, the exact cut loci are the original side
  // curves. Their sampled hull remains an approximation, not a skin read.
  const cuts: [number, number][] = [];
  const owners: Map<
    [number, number],
    ISolveOwnersEntry
  > = new Map();
  for (const parent of input.parents ?? []) {
    if (!parent.points.success)
      return {
        shoulder: null,
        diagnostics: [
          {
            producer: input.producer,
            level: 2,
            contract: "parent tape cut",
            detail: `${parent.name}: ${humanResultReason(parent.points)}`,
          },
        ],
      };
    const points: readonly [number, number][] = parent.points.value;
    if (
      points.some(
        (point: readonly number[]): boolean =>
          point.some((x: number): boolean => Math.abs(x) === Infinity),
      )
    )
      return {
        shoulder: null,
        diagnostics: [
          {
            producer: input.producer,
            level: 2,
            contract: "parent tape cut",
            detail: `${parent.name}: overflowed original cut point`,
          },
        ],
      };
    cuts.push(...points);
    points.forEach((point: [number, number], index: number): void => {
      const source: ISolveSource | undefined =
        parent.provenance?.[index];
      owners.set(point, { owner: parent.name, ...source });
    });
  }
  for (const mass of input.masses) {
    const points: IAutoMovieResult<[number, number][], IAutoMovieGeometryError, null> = cut(
      mass,
      input.plane.y,
      owners,
    );
    if (!points.success)
      return {
        shoulder: null,
        diagnostics: [
          {
            producer: input.producer,
            level: 2,
            contract: "source tape cut",
            detail: humanResultReason(points),
          },
        ],
      };
    cuts.push(...points.value);
  }
  function sectionPoints(r: number): [number, number][] {
    const section: IAutoMovieViewSection.ISection = input.plane.section(r);
    const points: [number, number][] = Array.from(
      { length: HUMAN_TRUNK_TAPE_PHASES },
      (_: unknown, i: number): [number, number] => {
        const phi: number = (2 * Math.PI * i) / HUMAN_TRUNK_TAPE_PHASES;
        const rho: number = AutoMovieEngineViewSection.radius(section, phi)[0];
        return [
          input.plane.origin[0] + rho * Math.cos(phi),
          input.plane.origin[1] + rho * Math.sin(phi),
        ];
      },
    );
    return points;
  }
  const moving: Map<number, [number, number][]> = new Map();
  let unavailable: string | undefined;
  function additional(r: number): [number, number][] {
    const retained: [number, number][] | undefined = moving.get(r);
    if (retained !== undefined) return retained;
    const points: [number, number][] = [];
    for (const parent of input.parentsAt?.(r) ?? []) {
      if (!parent.points.success) {
        unavailable = `${parent.name}: ${humanResultReason(parent.points)}`;
        return [];
      }
      for (const [index, point] of parent.points.value.entries()) {
        if (point.some((x: number): boolean => Math.abs(x) === Infinity)) {
          unavailable = `${parent.name}: overflowed coupled original cut`;
          return [];
        }
        points.push(point);
        owners.set(point, {
          owner: parent.name,
          ...parent.provenance?.[index],
        });
      }
    }
    moving.set(r, points);
    return points;
  }
  function parentError(): IAutoMovieHumanTrunkTape.IResult {
    return {
      shoulder: null,
      diagnostics: [
        {
          producer: input.producer,
          level: 2,
          contract: "parent tape cut",
          detail: unavailable!,
        },
      ],
    };
  }
  const hullVertices = AutoMovieEnginePlanarHull.prepareVertices(0, 1);
  const boundaryLength = AutoMovieEnginePlanarHull.prepareBoundaryLength(0, 1);
  /**
   * The perimeter of a point set's convex hull (Andrew's monotone chain).
   * Parameter points: The points `[x, z]`.
   * Parameter vertices: Optional output for the selected boundary witnesses.
   * Returns: The hull's perimeter, mm.
   */
  function hull(
    points: readonly [number, number][],
    vertices?: [number, number][],
  ): number {
    if (points.length < 2) return 0;
    const boundary: [number, number][] = hullVertices(points);
    vertices?.push(...boundary);
    return boundaryLength(boundary);
  }
  function perimeter(r: number): number {
    return hull([...sectionPoints(r), ...cuts, ...additional(r)]);
  }

  const [lo, hi]: readonly [number, number] = reach.shoulder;
  const low: number = perimeter(lo);
  const high: number = perimeter(hi);
  if (unavailable !== undefined) return parentError();
  if (Math.abs(low) === Infinity || Math.abs(high) === Infinity)
    return {
      shoulder: null,
      diagnostics: [
        {
          producer: input.producer,
          level: 2,
          contract: "source tape reach",
          detail: `overflowed sampled-hull reach [${low}, ${high}] for tape ${input.tape} mm at ${input.plane.y} mm`,
        },
      ],
    };
  function outside(): IAutoMovieHumanTrunkTape.IResult {
    const base: [number, number][] = sectionPoints(lo);
    const boundary: [number, number][] = [];
    hull([...base, ...cuts, ...additional(lo)], boundary);
    const witness: ISolveWitnessItem[] = boundary.map(
      (
        point: [number, number],
      ): {
        point: [number, number];
        owner: string;
        station?: number;
        phase?: number;
      } => ({
        point,
        ...(owners.get(point) ?? {
          owner: "trunk",
          station: input.plane.y,
          phase: (base.indexOf(point) * 2 * Math.PI) / HUMAN_TRUNK_TAPE_PHASES,
        }),
      }),
    );
    return {
      shoulder: null,
      diagnostics: [
        {
          producer: input.producer,
          level: 2,
          contract: "tape",
          detail: `the tape ${input.tape} mm lies outside the sampled original envelope's reach [${low}, ${high}] mm at ${input.plane.y} mm; no solved shoulder replaces the admitted original; lower hull ${JSON.stringify({ origin: input.plane.origin, box: input.plane.box, shoulder: lo, vertices: witness })}`,
        },
      ],
    };
  }
  if (input.tape <= low || input.tape >= high) return outside();
  const r: number | null = AutoMovieEngineIllinois.root(
    (s: number): number => perimeter(s) - input.tape,
    lo,
    hi,
    1e-6,
    100,
  );
  const residual: number | null =
    r === null ? null : perimeter(r) - input.tape;
  if (unavailable !== undefined) return parentError();
  if (
    r === null ||
    residual === null ||
    Math.abs(r) === Infinity ||
    Math.abs(residual) === Infinity ||
    Math.abs(residual) > 1e-6
  )
    return {
      shoulder: null,
      diagnostics: [
        {
          producer: input.producer,
          level: 2,
          contract: "source tape root",
          detail: `sampled-hull shoulder ${r} has residual ${residual} mm against tape ${input.tape} mm at ${input.plane.y} mm; the bounded root estimate is not accepted as convergence`,
        },
      ],
    };
  return { shoulder: r, diagnostics: [] };
}

/**
 * A mass's central level cut from its original side curves. The actual
 * straight AP declaration and world-Y up prove that this level intersects
 * each source section on its +/-v guides; no loft surface or phase search
 * supplies these points. A changed plane is refused, not silently omitted.
 * Parameter mass: The mass.
 * Parameter y: The height, mm.
 * Returns: Original-curve samples `[x,z]`, mm, or the unsupported premise.
 */
function cut(
  mass: IAutoMovieHumanTrunkTape.IMass,
  y: number,
  owners: Map<
    [number, number],
    ICutOwnersEntry
  >,
): IAutoMovieResult<[number, number][], IAutoMovieGeometryError, null> {
  const out: [number, number][] = [];
  const axis: IAutoMovieConstructionView["axis"] = mass.view.axis;
  if (
    axis.type !== "straight" ||
    axis.u.x !== 0 ||
    axis.u.y !== 1 ||
    axis.u.z !== 0 ||
    axis.v.x !== 0 ||
    axis.v.y !== 0 ||
    Math.abs(axis.v.z) !== 1 ||
    Math.abs(axis.origin.y * 1000 - y) > ON_PLANE
  )
    return humanResultFailure(
      `${mass.part.name}: tape needs the actual fixed AP chart at the common generating level`,
      "$input.mass.part.axis",
      y,
      "an actual fixed AP chart at the generating level",
    );
  const prepared: IAutoMovieViewCurves.IResult = AutoMovieEngineViewCurves.create(
    mass.part,
  );
  if (prepared.diagnostics.length !== 0)
    return humanResultFailure(
      `${mass.part.name}: ${JSON.stringify(prepared.diagnostics)}`,
      "$input.mass.part",
      prepared.diagnostics,
      "admitted tape-edge source curves",
    );
  for (const curve of prepared.curves) {
    if (!curve.name.startsWith("side.")) continue;
    if (curve.outline === null)
      return humanResultFailure(
        `${mass.part.name}: unavailable original tape edge ${curve.name}`,
        "$input.mass.part",
        curve.name,
        "an admitted original side-edge curve",
      );
    const [s0, s1]: readonly [number, number] = curve.outline.domain;
    const stations: Set<number> = new Set([
      ...curve.outline.knots.map(
        (knot: IAutoMovieViewPart.IKnot): number => knot.station,
      ),
      ...AutoMovieEngineViewOutline.criticalStations(curve.outline),
    ]);
    for (let sample: number = 0; sample <= LINE_SAMPLES; sample++)
      stations.add(s0 + ((s1 - s0) * sample) / LINE_SAMPLES);
    for (const station of stations) {
      const pointResult: ReturnType<typeof AutoMovieEngineViewCurves.at> =
        AutoMovieEngineViewCurves.at(curve, mass.part.axis, station);
      if (!pointResult.success)
        return humanResultContext(pointResult, `${mass.part.name}`);
      const point: typeof pointResult.value = pointResult.value;
      const position: [number, number] = [point.point[0], point.point[2]];
      out.push(position);
      owners.set(position, {
        owner: `${mass.part.name}/${curve.name}`,
        station,
        phase:
          curve.name === "side.positive" ? Math.PI / 2 : (3 * Math.PI) / 2,
      });
    }
  }
  return { success: true, value: out };
}

/**
 * Intervals along each original mass side edge; the resulting hull is
 * sampled, not a continuous perimeter certificate.
 */
const LINE_SAMPLES: number = 64;

/**
 * Height off the plane under which a sample lies on it, mm.
 */
const ON_PLANE: number = 1e-6;

interface ISolveOwnersEntry {
  owner: string;
  station?: number;
  phase?: number;
}

interface ISolveSource {
  station: number;
  phase: number;
}

interface ISolveWitnessItem {
  point: [number, number];
  owner: string;
  station?: number;
  phase?: number;
}

interface ICutOwnersEntry {
  owner: string;
  station?: number;
  phase?: number;
}
