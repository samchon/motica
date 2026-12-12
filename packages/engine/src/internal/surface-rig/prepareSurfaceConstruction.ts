import type {
  IAutoMoviePrepareSurfaceConstruction,
  IAutoMovieSurfaceConstruction,
  IAutoMovieSurfaceCurveRig,
  IAutoMovieSweepRig,
} from "@automovie/interface";

import type { ISweepDomainPoint } from "../mesh-sweep/ISweepDomainPoint";
import type { ISurfaceConstructionEntry } from "./ISurfaceConstructionEntry";
import type { SurfaceConstructionWriter } from "./SurfaceConstructionWriter";

/** Register observation writers and read them after the final rest solve. */
export function prepareSurfaceConstruction(
  props: IAutoMoviePrepareSurfaceConstruction.IProps,
): () => IAutoMovieSurfaceConstruction[] {
  const samples: IAutoMovieSurfaceConstruction.ISamples | undefined =
    props.samples;
  if (samples === undefined) return (): IAutoMovieSurfaceConstruction[] => [];
  const kinds: readonly (keyof IAutoMovieSurfaceConstruction.ISamples)[] = [
    "station",
    "line",
    "feature",
    "curve",
  ];
  for (const kind of kinds) {
    const count: number = samples[kind];
    if (count < (kind === "station" ? 3 : 1))
      throw new Error(
        `construction ${kind} count must be a positive safe integer${kind === "station" ? " of at least three" : ""}`,
      );
  }
  for (const key of Object.keys(samples))
    if (
      !kinds.some(
        (kind: keyof IAutoMovieSurfaceConstruction.ISamples): boolean =>
          kind === key,
      )
    )
      throw new Error(`unknown construction sample count ${key}`);
  const entries: ISurfaceConstructionEntry[] = [];
  function add(
    kind: IAutoMovieSurfaceConstruction["kind"],
    name: string,
    closed: boolean,
    count: number,
    make: (t: number) => (out: Float64Array, at: number) => void,
  ): void {
    entries.push({
      kind,
      name,
      closed,
      writers: Array.from(
        { length: count + (closed ? 0 : 1) },
        (_: unknown, i: number): SurfaceConstructionWriter => make(i / count),
      ),
    });
  }
  for (const [name, sweep] of Object.entries(props.network.sweeps)) {
    const rig: IAutoMovieSweepRig = props.sweepRig(name);
    function point(
      u: number,
      v: number,
    ): (out: Float64Array, at: number) => void {
      return rig.sample(u, v, [0, 0, 0, 0]);
    }
    add(
      "spine",
      name,
      false,
      samples.line,
      (u: number): SurfaceConstructionWriter => {
        const frame: number = 12 * rig.frame(u);
        return (out: Float64Array, at: number): void => {
          for (let c: number = 0; c < 3; ++c)
            out[at + c] = rig.frames[frame + c]!;
        };
      },
    );
    for (const station of sweep.stations)
      add(
        "station",
        name,
        true,
        samples.station,
        (v: number): SurfaceConstructionWriter => point(station.at, v),
      );
    for (const guide of sweep.guides ?? [])
      add(
        "guide",
        name,
        false,
        samples.line,
        (u: number): SurfaceConstructionWriter =>
          point(u, guide.angle / (2 * Math.PI)),
      );
    for (let index: number = 0; index < (sweep.features?.length ?? 0); ++index)
      add(
        "feature",
        name,
        false,
        samples.feature *
          Math.max(1, sweep.features![index]!.points.length - 1),
        (t: number): SurfaceConstructionWriter => {
          const domain: ISweepDomainPoint = rig.surface.feature(index, t);
          return point(domain.u, domain.v);
        },
      );
  }
  for (const [name, curve] of Object.entries(props.network.curves ?? {})) {
    const rig: IAutoMovieSurfaceCurveRig = props.curveRig(name, curve);
    add(
      "curve",
      name,
      false,
      samples.curve,
      (t: number): SurfaceConstructionWriter =>
        (out: Float64Array, at: number): void =>
          rig.point(t, out, at),
    );
  }
  return (): IAutoMovieSurfaceConstruction[] => {
    const result: IAutoMovieSurfaceConstruction[] = entries.map(
      (entry: ISurfaceConstructionEntry): IAutoMovieSurfaceConstruction => {
        const points: Float64Array = new Float64Array(3 * entry.writers.length);
        entry.writers.forEach(
          (write: SurfaceConstructionWriter, i: number): void =>
            write(points, 3 * i),
        );
        return {
          kind: entry.kind,
          name: entry.name,
          closed: entry.closed,
          points: Array.from(points),
        };
      },
    );
    entries.length = 0;
    return result;
  };
}
