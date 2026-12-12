import type { AutoMovieVector3Tuple, IAutoMovieHumanOralAnatomy } from "@automovie/interface";

import { HUMAN_MOUTH_PRIOR_MUCOSA } from "../head/mouth-prior/HUMAN_MOUTH_PRIOR_MUCOSA";
import type { IHumanJawRig } from "./IHumanJawRig";

/**
 * Prepare the common lip paths for speech and jaw opening.
 *
 * Use the carried central and corner displacements for speech. Model
 * the two free edges together, as in VocalTractLab's lip construction
 * (docs/sources/birkholz-2013-vocal-tract.md).
 *
 * Source: the registered HM08 jawOpen target at the central free edges
 * and both commissures (docs/sources/mpfb2-face-target-transfer.md).
 * Derived: the sagittal similarity mapping the lower centre's shift to
 * the incisor's travel also carries the upper centre and the corner.
 * Average both sides in one half-face frame for a symmetric opening.
 * Without a donor opening, interpolate from the fixed maxilla to the
 * moving mandible, meeting halfway at the commissures.
 *
 * ESTIMATE: the lowest even polynomial joining centre and corner makes
 * the opening symmetric and tangent to the midline normal. Narrowing is
 * odd. The lower lip turns through the jaw angle from the free edge to
 * the vermilion border. The influence fades to the donor by the subnasale
 * and menton and over a half-width into each cheek, with zero end slopes.
 * These ranges do not model individual lip stiffness.
 *
 * Inputs use metres except for the mouth's dimensions in millimetres.
 * Write the residual before the free lining follows its own rim.
 */
export function prepareHumanLipOpening(
  mouth: IAutoMovieHumanOralAnatomy,
  sides: Int8Array,
  lipContact: (z: number) => number,
  positions: ArrayLike<number>,
): (motion: IHumanJawRig.IMotion, carried: Float64Array) => (v: number, rest: readonly number[], turned: readonly number[], soft: Float64Array) => void {
  let upperCentre: number = -1;
  let lowerCentre: number = -1;
  let left: number = -1;
  let right: number = -1;
  function lateral(v: number): number {
    return positions[3 * v + 2]!;
  }
  for (let v: number = 0; v < sides.length; ++v) {
    if (sides[v] === 0) continue;
    const z: number = lateral(v);
    if (left < 0 || z < lateral(left)) left = v;
    if (right < 0 || z > lateral(right)) right = v;
    if (sides[v] === 1) {
      if (upperCentre < 0 || Math.abs(z) < Math.abs(lateral(upperCentre))) upperCentre = v;
    } else if (lowerCentre < 0 || Math.abs(z) < Math.abs(lateral(lowerCentre))) lowerCentre = v;
  }

  interface ISample {
    upper: boolean;
    weight: number;
    turn: number;
    lateral: number;
    corner: number;
  }
  const leftZ: number = left >= 0 ? lateral(left) : 0;
  const rightZ: number = right >= 0 ? lateral(right) : 0;
  const paired: boolean = lowerCentre >= 0 && upperCentre >= 0 && leftZ < 0 && rightZ > 0;
  const width: number = paired ? 500 * (rightZ - leftZ) : mouth.width;
  // ESTIMATE: the two layers join over one mucosal thickness, limited to
  // the lip's half-width. This is a geometric scale, not material stiffness.
  const transition: number = Math.min(width, HUMAN_MOUTH_PRIOR_MUCOSA);
  const samples: Map<number, ISample | null> = new Map();
  function fade(t: number): number {
    return 1 - t * t * (3 - 2 * t);
  }
  function sample(v: number, rest: readonly number[]): ISample | null {
    const x: number = 1000 * rest[0]!;
    const z: number = 1000 * rest[2]!;
    const radial: number = Math.hypot(
      Math.max(0, Math.abs(z) - width),
      Math.max(0, mouth.front - width - x),
    ) / width;
    if (radial >= 1) return null;
    const contact: number = lipContact(z);
    const h: number = 1000 * rest[1]! - contact;
    const upper: boolean = sides[v] === 0 ? h >= 0 : sides[v] === 1;
    const height: number = upper ? mouth.upper : mouth.lower;
    const end: number = upper ? mouth.subnasale - contact : contact - mouth.menton[1];
    if (Math.abs(h) >= end) return null;
    const extent: number = Math.abs(h) <= height ? 0 : (Math.abs(h) - height) / (end - height);
    // Derived: match the linear coordinate to the constant cheek with
    // a cubic Hermite segment. At u = 0 the slope is zero, at u = 1 it
    // is one (Three.js r180 GLTFCubicSplineInterpolant.interpolate_).
    const distance: number = Math.max(0, width - Math.abs(z));
    const u: number = distance / transition;
    const t: number = u >= 1 ? z / width
      : Math.sign(z) * (1 - distance * u * (2 - u) / width);
    return {
      upper, weight: fade(radial) * fade(extent), lateral: t, corner: t * t,
      turn: upper ? 0 : Math.max(-height, h) / 1000,
    };
  }
  type Apply = ReturnType<ReturnType<typeof prepareHumanLipOpening>>;
  return (motion: IHumanJawRig.IMotion, carried: Float64Array): Apply => {
    const [retreat, fall]: AutoMovieVector3Tuple = motion.incisorShift;
    const opening: boolean = motion.channel === "jawOpen";
    let lowerX: number = retreat;
    let lowerY: number = fall;
    let upperX: number = 0;
    let upperY: number = 0;
    let cornerX: number = retreat / 2;
    let cornerY: number = fall / 2;
    let cornerZ: number = 0;
    if (paired) {
      const x: number = carried[3 * lowerCentre]!;
      const y: number = carried[3 * lowerCentre + 1]!;

      if (!opening) {
        lowerX = x;
        lowerY = y;
        upperX = carried[3 * upperCentre]!;
        upperY = carried[3 * upperCentre + 1]!;
        cornerX = (carried[3 * right]! + carried[3 * left]!) / 2;
        cornerY = (carried[3 * right + 1]! + carried[3 * left + 1]!) / 2;
        cornerZ = (carried[3 * right + 2]! - carried[3 * left + 2]!) / 2;
      } else if (x !== 0 || y !== 0) {
        const length2: number = x * x + y * y;
        const a: number = (retreat * x + fall * y) / length2;
        const b: number = (fall * x - retreat * y) / length2;
        const u: number = carried[3 * upperCentre]!;
        const v: number = carried[3 * upperCentre + 1]!;
        upperX = a * u - b * v;
        upperY = b * u + a * v;
        const dx: number = (carried[3 * right]! + carried[3 * left]!) / 2;
        const dy: number = (carried[3 * right + 1]! + carried[3 * left + 1]!) / 2;
        cornerX = a * dx - b * dy;
        cornerY = b * dx + a * dy;
        cornerZ = Math.hypot(a, b) * (carried[3 * right + 2]! - carried[3 * left + 2]!) / 2;
      }
    }
    const tilt: number = opening ? Math.sin(motion.flexion * Math.PI / 180) : 0;

    return (v: number, rest: readonly number[], turned: readonly number[], soft: Float64Array): void => {
      let row: ISample | null | undefined = samples.get(v);
      if (row === undefined) {
        row = sample(v, rest);
        samples.set(v, row);
      }
      if (!row) return;
      const centreX: number = row.upper ? upperX : lowerX + tilt * row.turn;
      const centreY: number = row.upper ? upperY : lowerY;
      const displacement: number[] = [
        centreX + row.corner * (cornerX - centreX),
        centreY + row.corner * (cornerY - centreY),
        cornerZ * row.lateral,
      ];
      for (let k: number = 0; k < 3; ++k) {
        const i: number = 3 * v + k;
        const residual: number = rest[k]! + displacement[k]! - turned[k]!;
        soft[i]! += row.weight * (residual - soft[i]!);
      }
    };
  };
}
