import type {
  AutoMovieSkinJoint,
  IAutoMovieHumanFaceLandmarks,
} from "@automovie/interface";

import { humanEyelidPortBand } from "../head/eyelid-port/humanEyelidPortBand";
import { HUMAN_MOUTH_LINING_OWNERS } from "../skin-rig/HUMAN_MOUTH_LINING_OWNERS";
import { smoothstep5 } from "../skin-rig/smoothstep5";
import type { IHumanThinPlateSpline } from "../thin-plate-spline/IHumanThinPlateSpline";
import { prepareHumanThinPlateSpline } from "../thin-plate-spline/prepareHumanThinPlateSpline";
import { bindHumanFaceUnits } from "./bindHumanFaceUnits";
import { decodeHumanFaceUnits } from "./decodeHumanFaceUnits";
import { HUMAN_FACE_UNITS_HM08 } from "./HUMAN_FACE_UNITS_HM08";
import type { IHumanFaceUnits } from "./IHumanFaceUnits";
import type { IHumanFaceUnitsBinding } from "./IHumanFaceUnitsBinding";
import type { IHumanFaceUnitsRegion } from "./IHumanFaceUnitsRegion";
import type { IHumanFaceUnitsSubdivision } from "./IHumanFaceUnitsSubdivision";
import { subdivideHumanFaceUnits } from "./subdivideHumanFaceUnits";

/**
 * Register HM08's face region onto a prepared skin's face and bind the face's
 * vertices to it (#5089), as MPFB2 binds a proxy to the base mesh before it
 * carries weights (`interpolate_weights`) and shape keys
 * (`interpolate_targets`) through the binding: a thin-plate spline carries
 * HM08's landmarks onto the face's, the warped region is subdivided, and each
 * face vertex binds to it.
 *
 * The face vertices are those any joint of the head's subtree weighs and every
 * other within the warped region's bounds: the region's outer ring stays still
 * in every target, so a carried shift fades to zero there rather than stopping
 * where the head's weights end. The lining, by its surface owner, follows its
 * lips' rims instead (`followHumanMouthRims`). Beside the slit, in Farkas'
 * lips from the subnasale's height to the sublabiale's, between the cheilia
 * and in front of the tragia, a vertex names its lip: a rim vertex by the
 * lining it starts (`readHumanMouthRimSides`), another by the side of the
 * realized cut it lies on (`prepareHumanLipContact`). Beside an eye,
 * within the farther canthus's distance of its globe centre, a vertex
 * names its lid by the side it lies on of the plane through the canthi
 * and the globe centre.
 *
 * References: MakeHuman community, MPFB2 d9648f3,
 * `src/mpfb/services/clothesservice.py` and `faceservice.py` (GPL-3, read as
 * an algorithm only).
 *
 * @param input The skin, its weights, the fitted slit, the side of each
 *   rim vertex and the face's landmarks.
 * @returns The region bound to the face.
 */
export function prepareHumanFaceUnitRegion(input: {
  positions: ArrayLike<number>;
  coordinates: ArrayLike<number>;
  owners: readonly string[];
  palette: readonly AutoMovieSkinJoint[];
  boneIndices: ArrayLike<number>;
  weights: ArrayLike<number>;
  rimSides: Int8Array;
  lipContact: (z: number) => number;
  landmarks: IAutoMovieHumanFaceLandmarks;
}): IHumanFaceUnitsRegion {
  const units: IHumanFaceUnits = decodeHumanFaceUnits(HUMAN_FACE_UNITS_HM08);
  const metres = (p: readonly number[], side: 1 | -1): number[] => [
    p[0]! / 1000,
    p[1]! / 1000,
    (side * p[2]!) / 1000,
  ];
  const l: IAutoMovieHumanFaceLandmarks = input.landmarks;
  const pairs: [string, number[]][] = [
    ["nasion", metres(l.nasion, 1)],
    ["pronasale", metres(l.pronasale, 1)],
    ["subnasale", metres(l.subnasale, 1)],
    ["stomion", metres(l.stomion, 1)],
    ["labraleInferius", metres(l.labraleInferius, 1)],
    ["sublabiale", metres(l.sublabiale, 1)],
    ["pogonion", metres(l.pogonion, 1)],
    ["menton", metres(l.menton, 1)],
    ["rightGlobe", metres(l.globe, 1)],
    ["leftGlobe", metres(l.globe, -1)],
    ["rightEndocanthion", metres(l.endocanthion, 1)],
    ["leftEndocanthion", metres(l.endocanthion, -1)],
    ["rightExocanthion", metres(l.exocanthion, 1)],
    ["leftExocanthion", metres(l.exocanthion, -1)],
    ["rightCheilion", metres(l.cheilion, 1)],
    ["leftCheilion", metres(l.cheilion, -1)],
    ["rightTragion", metres(l.tragion, 1)],
    ["leftTragion", metres(l.tragion, -1)],
  ];
  const spline: IHumanThinPlateSpline = prepareHumanThinPlateSpline(
    pairs.map(([name]): readonly number[] => {
      const point: readonly number[] | undefined = units.landmarks.get(name);
      if (point === undefined) throw new Error(`HM08 has no landmark ${name}`);
      return point;
    }),
    pairs.map(([, point]): number[] => point),
  );
  const warped: Float64Array = new Float64Array(3 * units.vertexCount);
  const image: number[] = [0, 0, 0];
  for (let v: number = 0; v < units.vertexCount; ++v) {
    spline.map(
      [
        units.positions[3 * v]!,
        units.positions[3 * v + 1]!,
        units.positions[3 * v + 2]!,
      ],
      image,
    );
    warped[3 * v] = image[0]!;
    warped[3 * v + 1] = image[1]!;
    warped[3 * v + 2] = image[2]!;
  }
  const lo: number[] = [Infinity, Infinity, Infinity];
  const hi: number[] = [-Infinity, -Infinity, -Infinity];
  for (let v: number = 0; v < units.vertexCount; ++v)
    for (let a: number = 0; a < 3; ++a) {
      lo[a] = Math.min(lo[a]!, warped[3 * v + a]!);
      hi[a] = Math.max(hi[a]!, warped[3 * v + a]!);
    }

  // The face's vertices and their binding classes.
  const subtree: Set<number> = new Set(
    (["head", "jaw", "leftEye", "rightEye"] as const)
      .map((joint): number => input.palette.indexOf(joint))
      .filter((index: number): boolean => index !== -1),
  );
  const lidPlane = (side: 1 | -1): number[] => {
    const en: number[] = metres(l.endocanthion, side);
    const ex: number[] = metres(l.exocanthion, side);
    const globe: number[] = metres(l.globe, side);
    const a: number[] = [0, 1, 2].map((k: number): number => ex[k]! - en[k]!);
    const b: number[] = [0, 1, 2].map(
      (k: number): number => globe[k]! - en[k]!,
    );
    const n: number[] = [
      a[1]! * b[2]! - a[2]! * b[1]!,
      a[2]! * b[0]! - a[0]! * b[2]!,
      a[0]! * b[1]! - a[1]! * b[0]!,
    ];
    const up: number = n[1]! < 0 ? -1 : 1;
    return [
      up * n[0]!,
      up * n[1]!,
      up * n[2]!,
      -up * (n[0]! * en[0]! + n[1]! * en[1]! + n[2]! * en[2]!),
    ];
  };
  const planes: Record<1 | -1, number[]> = {
    1: lidPlane(1),
    [-1]: lidPlane(-1),
  };
  const globes: Record<1 | -1, number[]> = {
    1: metres(l.globe, 1),
    [-1]: metres(l.globe, -1),
  };
  const orbit: number =
    Math.max(
      Math.hypot(
        l.endocanthion[0]! - l.globe[0]!,
        l.endocanthion[1]! - l.globe[1]!,
        l.endocanthion[2]! - l.globe[2]!,
      ),
      Math.hypot(
        l.exocanthion[0]! - l.globe[0]!,
        l.exocanthion[1]! - l.globe[1]!,
        l.exocanthion[2]! - l.globe[2]!,
      ),
    ) / 1000;
  const vertices: number[] = [];
  const classes: number[] = [];
  const lining: number[] = [];
  const rims: number[] = [];
  const vertexCount: number = input.positions.length / 3;
  for (let v: number = 0; v < vertexCount; ++v) {
    let head: number = 0;
    for (let k: number = 0; k < 4; ++k)
      if (subtree.has(input.boneIndices[4 * v + k]!))
        head += input.weights[4 * v + k]!;
    if (
      head <= 0 &&
      [0, 1, 2].some(
        (a: number): boolean =>
          input.positions[3 * v + a]! < lo[a]! ||
          input.positions[3 * v + a]! > hi[a]!,
      )
    )
      continue;
    if (
      HUMAN_MOUTH_LINING_OWNERS.has(input.owners[input.coordinates[3 * v]!]!)
    ) {
      lining.push(v);
      continue;
    }
    const x: number = input.positions[3 * v]!;
    const y: number = input.positions[3 * v + 1]!;
    const z: number = input.positions[3 * v + 2]!;
    let c: number = 0;
    const rim: number = input.rimSides[v]!;
    if (rim !== 0) rims.push(v);
    if (
      x >= l.tragion[0]! / 1000 &&
      Math.abs(z) <= l.cheilion[2]! / 1000 &&
      y >= l.sublabiale[1]! / 1000 &&
      y <= l.subnasale[1]! / 1000
    ) {
      const side: number =
        rim !== 0
          ? rim
          : 1000 * y >= input.lipContact(1000 * z)
            ? 1
            : -1;
      c |= side > 0 ? 1 : 3;
    }
    const eye: 1 | -1 = z >= 0 ? 1 : -1;
    const globe: number[] = globes[eye];
    if (Math.hypot(x - globe[0]!, y - globe[1]!, z - globe[2]!) <= orbit) {
      const plane: number[] = planes[eye];
      c |=
        plane[0]! * x + plane[1]! * y + plane[2]! * z + plane[3]! >= 0 ? 4 : 8;
    }
    vertices.push(v);
    classes.push(c);
  }
  // Two subdivisions leave quads of about 2 mm, inside the binding's 32
  // closest samples, so what turns remain at their edges are averaged away.
  const subdivision: IHumanFaceUnitsSubdivision = subdivideHumanFaceUnits(
    units,
    warped,
    2,
  );
  const binding: IHumanFaceUnitsBinding = bindHumanFaceUnits(
    units,
    subdivision,
    input.positions,
    Int32Array.from(vertices),
    Uint8Array.from(classes),
  );
  // Source: Blender 4.5 key_evaluate_relative applies vertex groups to
  // shape keys separately from bone weights (mpfb2-face-target-transfer.md).
  // Derived: the port runs from skin to pocket. Its evenly spaced interior
  // stations are i L / rows, so the first and last sum to L. Quintic
  // Hermite interpolation matches both seams through second order.
  const pocket: Set<number> = new Set();
  const spans: Map<number, [number, number]> = new Map();
  for (const name of ["eye.pocket", "eye.pocket.mirror"]) {
    const owner: number = input.owners.indexOf(name);
    if (owner >= 0) pocket.add(owner);
    const band: number = input.owners.indexOf(humanEyelidPortBand(name));
    if (band >= 0) spans.set(band, [Infinity, -Infinity]);
  }
  if (pocket.size > 0) {
    for (const v of binding.vertices) {
      const range = spans.get(input.coordinates[3 * v]!);
      if (range === undefined) continue;
      const station: number = input.coordinates[3 * v + 1]!;
      range[0] = Math.min(range[0], station);
      range[1] = Math.max(range[1], station);
    }
    binding.mobility = Float64Array.from(binding.vertices, (v: number): number => {
      const owner: number = input.coordinates[3 * v]!;
      if (pocket.has(owner)) return 0;
      const range = spans.get(owner);
      if (range === undefined) return 1;
      return 1 - smoothstep5(input.coordinates[3 * v + 1]! / (range[0] + range[1]));
    });
  }
  return {
    units,
    spline,
    warped,
    subdivision,
    binding,
    lining,
    rims,
  };
}
