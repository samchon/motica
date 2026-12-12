import type {
  IAutoMovieAngleRange,
  IAutoMovieJointAxes,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieEngineMotionWristChord } from "../../motion/AutoMovieEngineMotionWristChord";
import { CARDINAL_COMPONENTS } from "./CARDINAL_COMPONENTS";
import { DOT_ROUNDOFF } from "./DOT_ROUNDOFF";
import { cardinalCoordinate } from "./cardinalCoordinate";
import { prepareChordArc } from "./prepareChordArc";

/**
 * Prepare a squared chord lower bound on the local wrist rotation error for
 * exactly cardinal crossed flexion and abduction axes with zero rig twist. The
 * original rotation is abduction times flexion in either factor order once the
 * twist is identity. With abduction axis n and flexion axis v, R(v) lies on the
 * abduction arc and R⁻¹(n) on the flexion arc. Each direction's chord to its
 * permitted arc bounds the full rotation angle.
 * Parameter basis: The projector's admitted cardinal joint axes.
 * Parameter flexion: The actual sorted rig flexion interval, degrees.
 * Parameter abduction: The actual sorted rig abduction interval, degrees.
 * Returns: A squared chord bound for a finite local demand, or undefined for
 * unsupported axes or intervals.
 */
export function prepareCardinalWristChord(
  basis: IAutoMovieJointAxes,
  flexion: IAutoMovieAngleRange,
  abduction: IAutoMovieAngleRange,
): AutoMovieEngineMotionWristChord | undefined {
  if (basis.rotationOrder !== undefined) return undefined;
  const a: number = cardinalCoordinate(basis.abduction);
  const f: number = cardinalCoordinate(basis.flexion);
  const t: number = cardinalCoordinate(basis.twist);
  if (a < 0 || f < 0 || t < 0 || a === f || a === t || f === t)
    return undefined;

  const abductionOf: (vector: IAutoMovieVector3) => number = CARDINAL_COMPONENTS[a]!;
  const flexionOf: (vector: IAutoMovieVector3) => number = CARDINAL_COMPONENTS[f]!;
  const crossOf: (vector: IAutoMovieVector3) => number = CARDINAL_COMPONENTS[t]!;
  const sign: number = (a - f + 3) % 3 === 1 ? 1 : -1;
  const abd: ((x: number, y: number) => number) | undefined = prepareChordArc(
    abduction,
    abductionOf(basis.abduction),
  );
  const flex: ((x: number, y: number) => number) | undefined = prepareChordArc(
    flexion,
    flexionOf(basis.flexion),
  );
  if (abd === undefined || flex === undefined) return undefined;

  return (rotation: IAutoMovieQuaternion): number => {
    const x: number = abductionOf(rotation);
    const y: number = flexionOf(rotation);
    const z: number = crossOf(rotation);
    const w: number = rotation.w;
    const xx: number = x * x;
    const yy: number = y * y;
    const zz: number = z * z;
    const squared: number = xx + yy + zz + w * w;
    if (squared < 0.5 || squared > 2) return 0;
    const scale: number = 2 / squared;
    const dotA: number = abd(
      1 - scale * (xx + zz),
      scale * (w * x - sign * z * y),
    );
    const dotF: number = flex(
      1 - scale * (yy + zz),
      scale * (w * y - sign * x * z),
    );

    // A norm-square read in this exponent interval incurs at most five
    // relative unit roundoffs, giving at most eighteen absolute roundoffs
    // per normalized matrix entry. The two endpoint products, addition and
    // displayed cardinal quaternion products fit within the wider dot guard.
    return 2 * Math.max(0, 1 - Math.min(dotA, dotF) - DOT_ROUNDOFF);
  };
}
