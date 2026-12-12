import type {
  IAutoMovieCompileSweepFeatureOutput,
  IAutoMovieCompileSweepGuideOutput,
  IAutoMovieGeometryError,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieSweep,
  IAutoMovieSweepFrame,
  IAutoMovieSweepOrientation,
  IAutoMovieSweepPath,
  IAutoMovieSweepSection,
  IAutoMovieSweepTransport,
  IAutoMovieVector3,
} from "@automovie/interface";

import { overflowsBinary64 } from "../binary64/overflowsBinary64";
import { refuseGeometry } from "../geometry-result/refuseGeometry";
import {
  add,
  cross,
  normalize,
  scale as scaleVector,
  subtract,
} from "../vectors/vector3";
import type { ICompiledLoop } from "./ICompiledLoop";
import type { ICompiledSweepSurface } from "./ICompiledSweepSurface";
import type { ISweepDomainPoint } from "./ISweepDomainPoint";
import type { ISweepSectionRow } from "./ISweepSectionRow";
import { SWEEP_GUIDE_DIRECTIONS } from "./SWEEP_GUIDE_DIRECTIONS";
import { SWEEP_GUIDE_STEP } from "./SWEEP_GUIDE_STEP";
import { checkSweepFeature } from "./checkSweepFeature";
import { compileLoop } from "./compileLoop";
import { compileSweepGuide } from "./compileSweepGuide";
import { compileSweepProfile } from "./compileSweepProfile";
import { interpolateSpline } from "./interpolateSpline";
import { loadSweepSpine } from "./loadSweepSpine";
import { orientSweep } from "./orientSweep";
import { pathSweepTransport } from "./pathSweepTransport";
import { prepareGuideCorrection } from "./prepareGuideCorrection";
import { prepareSweepFeature } from "./prepareSweepFeature";
import { sampleSweepSection } from "./sampleSweepSection";

/** Compile an evaluable sweep in metres. */
export function compileSweepResult(
  sweep: IAutoMovieSweep,
): IAutoMovieResult<ICompiledSweepSurface, IAutoMovieGeometryError, null> {
  const loaded = loadSweepSpine(sweep.spine, true);
  if (!loaded.success) return loaded;
  const transport: IAutoMovieSweepTransport = loaded.value;
  const path: IAutoMovieSweepPath = pathSweepTransport(transport);
  const stations: IAutoMovieSweep.IStation[] = sweep.stations;
  if (stations.length === 0)
    return refuseGeometry("surface", "sweep needs at least one station", {
      path: "$input.sweep.stations",
      value: stations,
    });
  for (const [k, s] of stations.entries()) {
    if (s.at < 0 || s.at > 1)
      return refuseGeometry("surface",
        `sweep station ${k} must lie on the spine, at from 0 to 1`,
        { path: `$input.sweep.stations[${k}].at`, value: s.at },
      );
    if (k > 0 && s.at <= stations[k - 1]!.at)
      return refuseGeometry("surface", `sweep station ${k} does not follow station ${k - 1}`, {
        path: `$input.sweep.stations[${k}].at`, value: s.at,
      });
  }
  const knots: number[] = stations.map(
    (s: IAutoMovieSweep.IStation): number => s.at,
  );
  const byParameter: boolean = sweep.correspondence === "parameter";
  const holes: number = stations[0]!.holes?.length ?? 0;
  for (const [k, s] of stations.entries()) {
    if ((s.holes?.length ?? 0) !== holes)
      return refuseGeometry("surface",
        `sweep station ${k} must declare the same ${holes} holes as station 0`,
        { path: `$input.sweep.stations[${k}].holes`, value: s.holes },
      );
  }
  if (!byParameter && holes > 0)
    return refuseGeometry("surface", "sweep holes need parameter correspondence", {
      path: "$input.sweep.correspondence",
      value: sweep.correspondence,
    });
  if (
    byParameter &&
    ((sweep.guides?.length ?? 0) > 0 || (sweep.features?.length ?? 0) > 0)
  )
    return refuseGeometry("surface",
      "sweep guides and features need direction correspondence",
      { path: "$input.sweep.correspondence", value: sweep.correspondence },
    );
  const loops: ICompiledLoop[] = byParameter
    ? Array.from(
        { length: 1 + holes },
        (_: unknown, l: number): ICompiledLoop =>
          compileLoop(
            stations.map(
              (s: IAutoMovieSweep.IStation): IAutoMovieSweepSection =>
                l === 0 ? s.section : s.holes![l - 1]!,
            ),
            knots,
            l,
          ),
      )
    : [];
  const radii: number[][] = byParameter
    ? []
    : stations.map((s: IAutoMovieSweep.IStation): number[] =>
        sampleSweepSection({
          section: s.section,
          count: SWEEP_GUIDE_DIRECTIONS,
        }),
      );
  const profiles: Array<(u: number) => number> = byParameter
    ? []
    : Array.from(
        { length: SWEEP_GUIDE_DIRECTIONS },
        (_: unknown, d: number): ((u: number) => number) =>
          interpolateSpline({
            knots,
            values: radii.map((r: number[]): number => r[d]!),
          }),
      );
  const guides: IAutoMovieCompileSweepGuideOutput[] = (sweep.guides ?? [])
    .map(compileSweepGuide)
    .sort(
      (
        a: IAutoMovieCompileSweepGuideOutput,
        b: IAutoMovieCompileSweepGuideOutput,
      ): number => a.angle - b.angle,
    );
  for (const [k, g] of guides.entries()) {
    if (k > 0 && g.angle === guides[k - 1]!.angle)
      return refuseGeometry("surface", "sweep guides must have distinct directions", {
        path: "$input.sweep.guides",
        value: g.angle,
      });
  }
  const correctRow: ReturnType<typeof prepareGuideCorrection> | undefined =
    guides.length === 0 ? undefined : prepareGuideCorrection(guides);
  const scale: ((u: number) => number) | null =
    sweep.scale === undefined
      ? null
      : compileSweepProfile(sweep.scale, "sweep scale");
  (sweep.features ?? []).forEach(checkSweepFeature);
  const featureRadius: number =
    (sweep.features?.length ?? 0) === 0
      ? 0
      : radii.reduce(
          (sum: number, row: number[]): number =>
            row.reduce(
              (total: number, radius: number): number => total + radius,
              sum,
            ),
          0,
        ) / Math.max(1, radii.length * SWEEP_GUIDE_DIRECTIONS);
  const features: IAutoMovieCompileSweepFeatureOutput[] = (
    sweep.features ?? []
  ).map(
    (f: IAutoMovieSweep.IFeature): IAutoMovieCompileSweepFeatureOutput =>
      prepareSweepFeature(
        f,
        {
          length: path.length,
          // The mean station radius spaces a feature's knots in metres.
          radius: featureRadius,
        },
        guided,
      ),
  );

  function row(u: number): Float64Array {
    const base: Float64Array = new Float64Array(SWEEP_GUIDE_DIRECTIONS);
    for (let d: number = 0; d < SWEEP_GUIDE_DIRECTIONS; ++d)
      base[d] = profiles[d]!(u);
    return correctRow === undefined ? base : correctRow(base, u);
  }
  function guided(u: number, angle: number, radii?: Float64Array): number {
    const at: number = Math.min(1, Math.max(0, u));
    const x: number =
      ((((angle / (2 * Math.PI)) % 1) + 1) % 1) * SWEEP_GUIDE_DIRECTIONS;
    const d: number = Math.floor(x) % SWEEP_GUIDE_DIRECTIONS;
    const next: number = (d + 1) % SWEEP_GUIDE_DIRECTIONS;
    const t: number = x - Math.floor(x);
    const r: Float64Array | undefined =
      radii ?? (guides.length === 0 ? undefined : row(at));
    const value: number =
      r === undefined
        ? profiles[d]!(at) * (1 - t) + profiles[next]!(at) * t
        : r[d]! * (1 - t) + r[next]! * t;
    if (value <= 0) throw new Error(`sweep profile is not positive at u ${u}`);
    return value;
  }
  function directional(u: number, v: number, radii?: Float64Array): number {
    const angle: number = 2 * Math.PI * v;
    const current: Float64Array | undefined =
      radii ?? (correctRow === undefined ? undefined : row(u));
    const own: number = guided(u, angle, current);
    const readGuided = (at: number, direction: number): number =>
      guided(at, direction, at === u ? current : undefined);
    let r: number = own;
    for (const feature of features)
      r += feature.displacement(u, angle, own, path.length, readGuided);
    if (r <= 0)
      throw new Error(`featured sweep is not positive at u ${u}, v ${v}`);
    return r;
  }
  function scaleAt(input: number): number {
    return scale === null ? 1 : scale(Math.min(1, Math.max(0, input)));
  }
  // the loop point before the scale profile
  function shaped(
    input: number,
    v: number,
    loop: number = 0,
    radii?: Float64Array,
  ): IAutoMovieSweepSection.IPoint {
    const u: number = Math.min(1, Math.max(0, input));
    if (!byParameter) {
      if (loop !== 0) throw new Error("a sweep by direction has one loop");
      const r: number = directional(u, v, radii);
      const angle: number = 2 * Math.PI * v;
      return { x: r * Math.cos(angle), y: r * Math.sin(angle) };
    }
    const compiled: ICompiledLoop | undefined = loops[loop];
    if (compiled === undefined) throw new Error(`sweep has no loop ${loop}`);
    const point: IAutoMovieSweepSection.IPoint = compiled.point(u, v);
    return point;
  }
  function section(
    input: number,
    v: number,
    loop: number = 0,
  ): IAutoMovieSweepSection.IPoint {
    return scalePoint(shaped(input, v, loop), scaleAt(input));
  }
  function scalePoint(
    p: IAutoMovieSweepSection.IPoint,
    k: number,
  ): IAutoMovieSweepSection.IPoint {
    const x: number = p.x * k;
    const y: number = p.y * k;
    // A finite scale and section point can overflow their product.
    if (overflowsBinary64(x) || overflowsBinary64(y))
      throw new Error("scaled sweep section overflows");
    const length: number = Math.hypot(x, y);
    if (
      (length === 0 && (p.x !== 0 || p.y !== 0)) ||
      overflowsBinary64(length)
    )
      throw new Error("scaled sweep section radius vanishes or overflows");
    return { x, y };
  }
  function profile(input: number, v: number, radii?: Float64Array): number {
    const u: number = Math.min(1, Math.max(0, input));
    if (!byParameter) return directional(u, v, radii);
    const p: IAutoMovieSweepSection.IPoint = shaped(u, v, 0);
    const value: number = Math.hypot(p.x, p.y);
    return value;
  }
  function prepareRow(input: number, dense: boolean = true): ISweepSectionRow {
    const u: number = Math.min(1, Math.max(0, input));
    const radii: Float64Array | undefined =
      !byParameter && (dense || guides.length > 0) ? row(u) : undefined;
    return {
      profile: (v: number): number => profile(u, v, radii),
      shape: (v: number, loop: number = 0): IAutoMovieSweepSection.IPoint =>
        shaped(u, v, loop, radii),
    };
  }
  function radius(u: number, v: number): number {
    const shape: number = profile(u, v);
    const value: number = scaleAt(u) * shape;
    // A finite scale and profile can overflow their product.
    if (value < 0 || (shape > 0 && value === 0) || overflowsBinary64(value))
      throw new Error("scaled sweep radius is not positive or overflows");
    return value;
  }

  // each station's plane, turned relative to the carried frame by the orientation kernel
  const orientation: IAutoMovieSweepOrientation = orientSweep({
    transport,
    knots: Float64Array.from(knots),
    fixed: sweep.orientation === "fixed",
  });
  stations.forEach((s: IAutoMovieSweep.IStation, k: number): void => {
    if (s.rotation === undefined) return;
    const q: IAutoMovieQuaternion = s.rotation;
    if (Math.hypot(q.x, q.y, q.z, q.w) === 0)
      throw new Error("sweep station rotation must be a non-zero quaternion");
    orientation.given[k] = 1;
    orientation.rotations.set([q.x, q.y, q.z, q.w], 4 * k);
  });
  orientation.update();
  const scratch: Float64Array = new Float64Array(12);
  function vector(at: number): IAutoMovieVector3 {
    return {
      x: scratch[at]!,
      y: scratch[at + 1]!,
      z: scratch[at + 2]!,
    };
  }
  function frame(u: number): IAutoMovieSweepFrame {
    orientation.frame(u, scratch, 0);
    return {
      origin: vector(0),
      x: vector(3),
      y: vector(6),
      normal: vector(9),
    };
  }
  function point(u: number, v: number, loop: number = 0): IAutoMovieVector3 {
    const f: IAutoMovieSweepFrame = frame(u);
    return place(f, section(u, v, loop));
  }
  function place(
    f: IAutoMovieSweepFrame,
    p: IAutoMovieSweepSection.IPoint,
  ): IAutoMovieVector3 {
    return add(f.origin, add(scaleVector(f.x, p.x), scaleVector(f.y, p.y)));
  }
  function along(u: number, v: number, loop: number = 0): IAutoMovieVector3 {
    const a: number = Math.max(0, u - SWEEP_GUIDE_STEP);
    const b: number = Math.min(1, u + SWEEP_GUIDE_STEP);
    return scaleVector(
      subtract(point(b, v, loop), point(a, v, loop)),
      1 / (b - a),
    );
  }
  function normal(u: number, v: number, loop: number = 0): IAutoMovieVector3 {
    const f: IAutoMovieSweepFrame = frame(u);
    if (!byParameter && loop !== 0)
      throw new Error("a sweep by direction has one loop");
    const band: ISweepSectionRow = prepareRow(u, false);
    const after: IAutoMovieSweepSection.IPoint = band.shape(
      v + SWEEP_GUIDE_STEP,
      loop,
    );
    const k: number = scaleAt(u);
    const around: IAutoMovieVector3 = subtract(
      place(f, scalePoint(after, k)),
      place(f, scalePoint(band.shape(v - SWEEP_GUIDE_STEP, loop), k)),
    );
    return normalize(cross(around, along(u, v, loop)));
  }
  const surface: ICompiledSweepSurface = {
    sweep,
    path,
    step: SWEEP_GUIDE_STEP,
    loops: byParameter ? loops.length : 1,
    feature: (index: number, t: number): ISweepDomainPoint => {
      const feature: IAutoMovieCompileSweepFeatureOutput | undefined =
        features[index];
      if (feature === undefined)
        throw new Error(`sweep has no feature ${index}`);
      return feature.point(t);
    },
    radius,
    profile,
    scale: scaleAt,
    shape: shaped,
    section,
    frame,
    point,
    normal,
    along,
    prepareRow,
    scalePoint,
  };
  return { success: true, value: surface };
}
