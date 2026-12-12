import type {
  IAutoMovieRecoveryChartPhysicalJet,
  IAutoMovieRecoveryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";

/**
 * Build two physical tangent observation directions for one affine source
 * triangle and a leaf.
 */
export function createRecoveryChartPhysicalJet(
  input: IAutoMovieRecoveryChartPhysicalJet.IInput,
): IAutoMovieResult<IAutoMovieRecoveryChartPhysicalJet.IResult, IAutoMovieRecoveryError.IAdmission, null> {
  function refuse(path: string, value: unknown, reason: string): IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IAdmission> {
    return refuseRecoveryAdmission(
      path, value,
      "A positive, representable physical tangent observation and affine leaf.",
      reason,
      "Use a noncollapsed source triangle and a chart scale that retains both tangent directions.",
    );
  }
  if (input.lengthMm <= 0)
    return refuse(
      "$input.lengthMm", input.lengthMm,
      "Source triangle, UV addresses, leaf bounds and positive physical length are required",
    );
  const hu: number = input.bounds[1] - input.bounds[0],
    hv: number = input.bounds[3] - input.bounds[2];
  if (hu <= 0 || hv <= 0)
    return refuse("$input.bounds", input.bounds, "A positive representable affine leaf is required");
  const a: number[] = input.pointsMm[1].map(
    (x: number, k: number): number => x - input.pointsMm[0][k]!,
  );
  const b: number[] = input.pointsMm[2].map(
    (x: number, k: number): number => x - input.pointsMm[0][k]!,
  );
  const ua: number = input.parameters[1][0] - input.parameters[0][0],
    va: number = input.parameters[1][1] - input.parameters[0][1];
  const ub: number = input.parameters[2][0] - input.parameters[0][0],
    vb: number = input.parameters[2][1] - input.parameters[0][1];
  const determinantUv: number = ua * vb - va * ub;
  const r11: number = Math.hypot(...a),
    bLength: number = Math.hypot(...b);
  // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
  if (
    determinantUv <= 0 ||
    r11 <= 0 ||
    bLength <= 0 ||
    determinantUv === Infinity ||
    r11 === Infinity ||
    bLength === Infinity
  )
    return refuse(
      "$input", { determinantUv, edgeLengthMm: r11, otherEdgeLengthMm: bLength },
      "Positive representable UV orientation and noncollapsed physical edges are required",
    );
  const q1: number[] = a.map((x: number): number => x / r11);
  let r12: number = q1.reduce(
    (sum: number, x: number, k: number): number => sum + x * b[k]!,
    0,
  );
  const remainder: number[] = b.map(
    (x: number, k: number): number => x - r12 * q1[k]!,
  );
  const correction: number = q1.reduce(
    (sum: number, x: number, k: number): number => sum + x * remainder[k]!,
    0,
  );
  r12 += correction;
  for (let k: number = 0; k < 3; k++) remainder[k] -= correction * q1[k]!;
  const r22: number = Math.hypot(...remainder);
  // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
  if (
    r22 <= Number.EPSILON * bLength ||
    r22 === Infinity ||
    Math.abs(r12) === Infinity
  )
    return refuse(
      "$input.pointsMm", { transverseMm: r22, edgeLengthMm: bLength },
      "The physical tangent frame is unresolved at binary64 angular precision",
    );
  const q2: number[] = remainder.map((x: number): number => x / r22);
  const sourceAreaMm2: number = r11 >= r22 ? (r11 / 2) * r22 : r11 * (r22 / 2);
  const tangentScaleRatio: number = Math.min(r11, r22) / Math.max(r11, r22);
  const reconstructionErrorMm: number = Math.max(
    Math.hypot(...a.map((x: number, k: number): number => x - q1[k]! * r11)),
    Math.hypot(
      ...b.map(
        (x: number, k: number): number => x - q1[k]! * r12 - q2[k]! * r22,
      ),
    ),
  );
  const shear: number = r12 / r11;
  const t00: number = ua / r11,
    t10: number = va / r11;
  const transverseU: number = ub - ua * shear,
    transverseV: number = vb - va * shear;
  const t01: number = transverseU / r22,
    t11: number = transverseV / r22;
  if (
    (ua !== 0 && t00 === 0) ||
    (va !== 0 && t10 === 0) ||
    (transverseU !== 0 && t01 === 0) ||
    (transverseV !== 0 && t11 === 0)
  )
    return refuse("$input.parameters", { t00, t01, t10, t11 }, "A nonzero UV-to-physical frame entry underflowed");
  // Equivalent product orders avoid a lost intermediate when the final row is representable.
  function scaled(value: number, width: number): number | undefined {
    if (value === 0) return 0;
    const candidates: number[] = [
      (input.lengthMm * value) / width,
      (input.lengthMm / width) * value,
      (value / width) * input.lengthMm,
    ];
    return candidates.find(
      (x: number): boolean => x !== 0 && Math.abs(x) !== Infinity,
    );
  }
  function direction(
    u: number,
    v: number,
    q: readonly number[],
  ): IRecoveryChartPhysicalJetDirectionResult | null {
    const du: number | undefined = scaled(u, hu);
    const dv: number | undefined = scaled(v, hv);
    if (du === undefined || dv === undefined) return null;
    return {
      du,
      dv,
      targetMm: [
        input.lengthMm * q[0]!,
        input.lengthMm * q[1]!,
        input.lengthMm * q[2]!,
      ],
    };
  }
  const first: IRecoveryChartPhysicalJetDirectionResult | null = direction(t00, t10, q1);
  const second: IRecoveryChartPhysicalJetDirectionResult | null = direction(t01, t11, q2);
  if (first === null || second === null)
    return refuse("$input.lengthMm", { lengthMm: input.lengthMm, hu, hv }, "A nonzero physical derivative weight is not representable");
  const directions: IAutoMovieRecoveryChartPhysicalJet.IResult["directions"] = [first, second];
  // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
  if (
    sourceAreaMm2 <= 0 ||
    tangentScaleRatio <= 0 ||
    sourceAreaMm2 === Infinity ||
    reconstructionErrorMm === Infinity ||
    directions.some(
      (d: (typeof directions)[number]): boolean =>
        (d.du === 0 && d.dv === 0) ||
        [d.du, d.dv, ...d.targetMm].some(
          (value: number): boolean => Math.abs(value) === Infinity,
        ),
    )
  )
    return refuse("$input", { sourceAreaMm2, tangentScaleRatio, reconstructionErrorMm }, "The physical tangent observation is not representable");
  return {
    success: true,
    value: { directions, sourceAreaMm2, determinantUv, tangentScaleRatio, reconstructionErrorMm },
  };
}

interface IRecoveryChartPhysicalJetDirectionResult {
  du: number;
  dv: number;
  targetMm: [number, number, number];
}
