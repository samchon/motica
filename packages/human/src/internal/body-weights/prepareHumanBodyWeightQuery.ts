import { AutoMovieEngineGeometry } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  AutoMovieSkinJoint,
  AutoMovieVector3Tuple,
  IAutoMovieSignedMeshQueryHit,
} from "@automovie/interface";

import type { IHumanThinPlateSpline } from "../thin-plate-spline/IHumanThinPlateSpline";
import { prepareHumanThinPlateSpline } from "../thin-plate-spline/prepareHumanThinPlateSpline";
import type { IHumanBodyWeightSource } from "./IHumanBodyWeightSource";
import { prepareHumanBodyWeightSamples } from "./prepareHumanBodyWeightSamples";

/**
 * Register the CC0 surface by homologous rest joints, then interpolate its
 * sparse weight rows by modified Shepard interpolation. The nearest
 * triangle determines trust only. Using its three corners for the weights
 * would jump between nearby sheets when the closest triangle changes.
 *
 * Abdrashitov et al. 2023 section 3.1 accepts a match within 5 percent of
 * the target diagonal and 35 degrees of the target normal. The caller fills
 * untrusted rows across the connected skin. The raw result still includes
 * every source influence and its original sum, for the transfer check.
 */
export function prepareHumanBodyWeightQuery(
  source: IHumanBodyWeightSource,
  target: ReadonlyMap<AutoMovieSkinJoint, AutoMovieVector3Tuple>,
  diagonal: number,
): (
  point: AutoMovieVector3Tuple,
  normal: AutoMovieVector3Tuple,
  row: Map<AutoMovieSkinJoint, number>,
) => boolean {
  const from: AutoMovieVector3Tuple[] = [];
  const to: AutoMovieVector3Tuple[] = [];
  for (const bone of source.palette) {
    const origin: AutoMovieVector3Tuple | undefined = source.landmarks[bone];
    const image: AutoMovieVector3Tuple | undefined = target.get(bone);
    if (origin === undefined || image === undefined) continue;
    from.push(origin);
    to.push(image);
  }
  const spline: IHumanThinPlateSpline = prepareHumanThinPlateSpline(from, to);
  function bytes(encoded: string): Uint8Array<ArrayBuffer> {
    return Uint8Array.from(atob(encoded), (c: string): number => c.charCodeAt(0));
  }
  const original: Float32Array = new Float32Array(bytes(source.positions).buffer);
  const indices: number[] = Array.from(new Uint16Array(bytes(source.indices).buffer));
  const starts: Uint32Array = new Uint32Array(bytes(source.starts).buffer);
  const slots: Uint8Array = bytes(source.slots);
  const weights: Float32Array = new Float32Array(bytes(source.weights).buffer);
  const positions: number[] = new Array<number>(original.length);
  const mapped: number[] = [];
  for (let i: number = 0; i < original.length; i += 3) {
    spline.map([original[i]!, original[i + 1]!, original[i + 2]!], mapped);
    positions[i] = mapped[0]!;
    positions[i + 1] = mapped[1]!;
    positions[i + 2] = mapped[2]!;
  }
  const nearest: (p: readonly number[]) => IAutoMovieSignedMeshQueryHit =
    AutoMovieEngineGeometry.createSignedMeshQuery(
      { positions, indices, uvs: null, normals: null, skin: null },
      { boundary: "open" },
    );
  const limit: number = 0.05 * diagonal;
  const cosine: number = Math.cos(35 * Math.PI / 180);
  function add(row: Map<AutoMovieSkinJoint, number>, vertex: number, share: number): void {
    if (share <= 0) return;
    for (let k: number = starts[vertex]!; k < starts[vertex + 1]!; ++k) {
      const bone: AutoMovieHumanoidBone = source.palette[slots[k]!]!;
      row.set(bone, (row.get(bone) ?? 0) + share * weights[k]!);
    }
  }
  const sample: ReturnType<typeof prepareHumanBodyWeightSamples> =
    prepareHumanBodyWeightSamples(positions, add);
  return (
    point: AutoMovieVector3Tuple,
    normal: AutoMovieVector3Tuple,
    row: Map<AutoMovieSkinJoint, number>,
  ): boolean => {
    row.clear();
    const hit: IAutoMovieSignedMeshQueryHit = nearest(point);
    if (hit.distance > limit ||
        hit.normal[0]! * normal[0] + hit.normal[1]! * normal[1] + hit.normal[2]! * normal[2] < cosine)
      return false;
    sample(point, row);
    return true;
  };
}
