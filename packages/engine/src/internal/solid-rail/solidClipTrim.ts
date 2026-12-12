import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  IAutoMovieSolidBody,
  IAutoMovieSolidClip,
  IAutoMovieSolidCycle,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import type { SolidClipDisposition } from "./SolidClipDisposition";
import { solidClipClip } from "./solidClipClip";
import { solidClipClipPair } from "./solidClipClipPair";

export function solidClipTrim(
  body: IAutoMovieSolidBody.IBody,
  rail: IAutoMovieSolidClip.IRailPoint[],
  blend: number,
  kind: IAutoMovieSolidCycle.ICycle["kind"],
  exact?: IAutoMovieSolidCycle.IExact,
): IAutoMovieResult<null, IAutoMovieGeometryError, null> {
  const n: number = rail.length;
  /** Build the blend-side neighbour record from rail point `a` to `b`. */
  function along(
    a: IAutoMovieSolidClip.IRailPoint,
    b: IAutoMovieSolidClip.IRailPoint,
  ): IAutoMovieSolidCycle.INeighbour {
    return {
      face: blend,
      from: [0, a.phase],
      to: [
        0,
        b.phase +
          2 * Math.PI * Math.round((a.phase - b.phase) / (2 * Math.PI)),
      ],
    };
  }

  // One face: the rail is its own loop.
  const first: number = rail[0]!.faces[0]!;
  if (
    rail.every(
      (r: IAutoMovieSolidClip.IRailPoint): boolean =>
        r.faces.length === 1 && r.faces[0] === first,
    )
  ) {
    body.faces[first]!.cycles.push({
      kind,
      ...(exact === undefined ? {} : { exact }),
      vertices: rail.map(
        (r: IAutoMovieSolidClip.IRailPoint): number => r.vertex,
      ),
      chart: rail.map(
        (r: IAutoMovieSolidClip.IRailPoint): [number, number] =>
          r.chart.get(first)!,
      ),
      neighbours: rail.map(
        (
          r: IAutoMovieSolidClip.IRailPoint,
          k: number,
        ): IAutoMovieSolidCycle.INeighbour => along(r, rail[(k + 1) % n]!),
      ),
    });
    return { success: true, value: null };
  }

  // Runs from crossing to crossing, each on one face. A run that joins two
  // of a face's trims (a cut across a band, from its one rim to its other)
  // cuts nothing off by itself; it waits for the face's next such run, and
  // the two are clipped together (`clipPair`).
  const pending: Map<number, IAutoMovieSolidClip.IRailPoint[]> = new Map();
  const start: number = rail.findIndex(
    (r: IAutoMovieSolidClip.IRailPoint): boolean => r.faces.length === 2,
  );
  for (let k: number = 0; k < n; ) {
    const a: number = (start + k) % n;
    const entry: IAutoMovieSolidClip.IRailPoint = rail[a]!;
    const run: IAutoMovieSolidClip.IRailPoint[] = [entry];
    let j: number = k + 1;
    for (; j <= n; j++) {
      const p: IAutoMovieSolidClip.IRailPoint = rail[(start + j) % n]!;
      run.push(p);
      if (p.faces.length === 2) break;
    }
    const exit: IAutoMovieSolidClip.IRailPoint = run[run.length - 1]!;
    const face: number | undefined = entry.faces.find(
      (f: number): boolean =>
        exit.faces.includes(f) &&
        run
          .slice(1, -1)
          .every(
            (p: IAutoMovieSolidClip.IRailPoint): boolean => p.faces[0] === f,
          ),
    );
    if (face === undefined)
      return refuseGeometry("construction", `the rail's run from phase ${entry.phase} to ${exit.phase} lies on no one face`);
    const clipped: IAutoMovieResult<SolidClipDisposition, IAutoMovieGeometryError, null> = solidClipClip(
      body,
      face,
      run,
      along,
    );
    if (!clipped.success) return clipped;
    if (clipped.value === "across") {
      const first: IAutoMovieSolidClip.IRailPoint[] | undefined =
        pending.get(face);
      if (first === undefined) pending.set(face, run);
      else {
        pending.delete(face);
        const paired: IAutoMovieResult<null, IAutoMovieGeometryError, null> = solidClipClipPair(
          body,
          face,
          first,
          run,
          along,
        );
        if (!paired.success) return paired;
      }
    }
    k = j;
  }
  for (const face of pending.keys())
    return refuseGeometry("construction", `the rail enters face ${body.faces[face]!.surface.name} through one trim and leaves through another, and crosses it only once`);
  return { success: true, value: null };
}
