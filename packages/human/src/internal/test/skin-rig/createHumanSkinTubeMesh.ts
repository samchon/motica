import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionRealization,
} from "@automovie/interface";

/**
 * Build a dense synthetic skin of lofted tubes shaped like a realized Human
 * mesh: one tube per surface owner along the synthetic skeleton of
 * {@link createHumanSkinTubeFrames}, rings about every 10 mm, exact seam copies
 * where a chain adopts its owner's end ring, exact `.mirror` reflections, and
 * flat `[owner, station mm, phase rad]` coordinates.
 *
 * Edges stay below the 25 mm floor at which weight smoothing runs, so every
 * preparation stage does work on it.
 */
export function createHumanSkinTubeMesh(): Pick<
  IAutoMovieConstructionRealization.IMesh,
  "positions" | "indices" | "coordinates" | "owners"
> {
  const owners: string[] = [];
  const positions: number[] = [];
  const coordinates: number[] = [];
  const indices: number[] = [];

  function ownerOf(name: string): number {
    const at: number = owners.indexOf(name);
    if (at !== -1) return at;
    owners.push(name);
    return owners.length - 1;
  }

  function ring(
    centre: AutoMovieVector3Tuple,
    axis: AutoMovieVector3Tuple,
    radius: number,
    segments: number,
  ): AutoMovieVector3Tuple[] {
    const helper: AutoMovieVector3Tuple =
      Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const u: AutoMovieVector3Tuple = normalize(cross(axis, helper));
    const w: AutoMovieVector3Tuple = cross(axis, u);
    const out: AutoMovieVector3Tuple[] = [];
    for (let k: number = 0; k < segments; ++k) {
      const phase: number = (2 * Math.PI * k) / segments;
      const c: number = Math.cos(phase) * radius;
      const s: number = Math.sin(phase) * radius;
      out.push([
        centre[0] + c * u[0] + s * w[0],
        centre[1] + c * u[1] + s * w[1],
        centre[2] + c * u[2] + s * w[2],
      ]);
    }
    return out;
  }

  /**
   * Loft one owner's tube from `start` to `end`; `first` replaces the first
   * ring with an adopted copy. Returns the last ring's positions.
   */
  function tube(
    owner: string,
    start: AutoMovieVector3Tuple,
    end: AutoMovieVector3Tuple,
    radius: (t: number) => number,
    segments: number,
    first: readonly AutoMovieVector3Tuple[] | null,
    mirror: boolean,
  ): AutoMovieVector3Tuple[] {
    const axis: AutoMovieVector3Tuple = normalize([
      end[0] - start[0],
      end[1] - start[1],
      end[2] - start[2],
    ]);
    const length: number = Math.hypot(
      end[0] - start[0],
      end[1] - start[1],
      end[2] - start[2],
    );
    const rings: number = Math.max(2, Math.ceil(length / 0.01) + 1);
    const o: number = ownerOf(owner);
    const base: number = positions.length / 3;
    let last: AutoMovieVector3Tuple[] = [];
    for (let r: number = 0; r < rings; ++r) {
      const t: number = r / (rings - 1);
      const points: readonly AutoMovieVector3Tuple[] =
        r === 0 && first !== null
          ? first
          : ring(
              [
                start[0] + t * (end[0] - start[0]),
                start[1] + t * (end[1] - start[1]),
                start[2] + t * (end[2] - start[2]),
              ],
              axis,
              radius(t),
              segments,
            );
      points.forEach((p: AutoMovieVector3Tuple, k: number): void => {
        positions.push(p[0], p[1], mirror ? -p[2] : p[2]);
        coordinates.push(o, 1000 * t * length, (2 * Math.PI * k) / segments);
      });
      last = points.map(
        (p: AutoMovieVector3Tuple): AutoMovieVector3Tuple => [p[0], p[1], p[2]],
      );
    }
    for (let r: number = 0; r + 1 < rings; ++r)
      for (let k: number = 0; k < segments; ++k) {
        const a: number = base + r * segments + k;
        const b: number = base + r * segments + ((k + 1) % segments);
        const c: number = a + segments;
        const d: number = b + segments;
        if (mirror) indices.push(a, c, b, b, c, d);
        else indices.push(a, b, c, b, d, c);
      }
    return last;
  }

  tube("trunk", [0, 0.86, 0], [0, 1.64, 0], (t: number): number => 0.11 + 0.03 * Math.sin(Math.PI * t), 40, null, false);
  for (const mirror of [false, true]) {
    const suffix: string = mirror ? ".mirror" : "";
    const armRoot: AutoMovieVector3Tuple[] = tube(`root.arm${suffix}`, [0, 1.36, 0.1], [0, 1.34, 0.15], (): number => 0.045, 18, null, mirror);
    const wrist: AutoMovieVector3Tuple[] = tube(`arm${suffix}`, [0, 1.34, 0.15], [0.12, 0.96, 0.41], (t: number): number => 0.045 - 0.02 * t, 18, armRoot, mirror);
    const palm: AutoMovieVector3Tuple[] = tube(`hand${suffix}`, [0.12, 0.96, 0.41], [0.17, 0.92, 0.44], (): number => 0.025, 18, wrist, mirror);
    tube(`finger.index${suffix}`, [0.17, 0.92, 0.44], [0.23, 0.87, 0.45], (): number => 0.025, 18, palm, mirror);
    const legRoot: AutoMovieVector3Tuple[] = tube(`band.leg${suffix}`, [0.02, 0.93, 0.07], [0.05, 0.88, 0.1], (): number => 0.07, 24, null, mirror);
    const ankle: AutoMovieVector3Tuple[] = tube(`leg${suffix}`, [0.05, 0.88, 0.1], [0.04, 0.075, 0.125], (t: number): number => 0.07 - 0.035 * t, 24, legRoot, mirror);
    tube(`foot${suffix}`, [0.04, 0.075, 0.125], [0.18, 0.02, 0.13], (): number => 0.035, 24, ankle, mirror);
    tube(`auricle${suffix}`, [0, 1.55, 0.13], [0, 1.6, 0.14], (): number => 0.012, 12, null, mirror);
  }
  return { positions, indices, coordinates, owners };
}

function cross(
  a: AutoMovieVector3Tuple,
  b: AutoMovieVector3Tuple,
): AutoMovieVector3Tuple {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function normalize(v: AutoMovieVector3Tuple): AutoMovieVector3Tuple {
  const n: number = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / n, v[1] / n, v[2] / n];
}
