import type {
  IAutoMovieRecoveryChartFitRows,
  IAutoMovieRecoveryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";
import { computeRecoveryCubicBasis } from "./computeRecoveryCubicBasis";

/**
 * Stream one position row and its optional two physical-gradient rows. Signed
 * derivative Bernstein weights are linear observations of coefficients, not
 * additional point positions. Physical operators already contain the leaf
 * parameter scales and the declared millimetre exchange length. No derivative
 * target is restricted to the position enclosure. Row mass is measured in the
 * same arithmetic so a solver can translate position coordinates without
 * subtracting its origin from an unscaled derivative target.
 * An invalid position or direction yields a refusal and ends the stream.
 * Previously yielded rows and their target references stay unchanged.
 */
export function* streamRecoveryChartFitRows(
  sample: IAutoMovieRecoveryChartFitRows.ISample,
  path: string = "$input",
): Generator<IAutoMovieResult<IAutoMovieRecoveryChartFitRows.IRow, IAutoMovieRecoveryError.IAdmission, null>, void, void> {
  function refuse(
    location: string,
    value: unknown,
    reason: string,
  ): IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IAdmission> {
    return refuseRecoveryAdmission(
      location,
      value,
      "A finite unit-chart position row or a representable nonzero tangent observation.",
      reason,
      "Correct the correspondence or express its derivative in representable units.",
    );
  }
  if (!(sample.u >= 0 && sample.u <= 1 && sample.v >= 0 && sample.v <= 1)) {
    yield refuse(path, sample, "Unit-chart position observations are required");
    return;
  }
  function derivative(t: number): number[] {
    return [
      -3 * (1 - t) ** 2,
      3 * (1 - t) * (1 - 3 * t),
      3 * t * (2 - 3 * t),
      3 * t ** 2,
    ];
  }
  const u: number[] = computeRecoveryCubicBasis(sample.u),
    v: number[] = computeRecoveryCubicBasis(sample.v),
    du: number[] = derivative(sample.u),
    dv: number[] = derivative(sample.v);
  const position: number[] = Array.from(
    { length: 16 },
    (_: unknown, id: number): number => u[id % 4]! * v[Math.floor(id / 4)]!,
  );
  yield {
    success: true,
    value: {
      kind: "position",
      coefficients: position,
      targetMm: sample.pointMm,
      mass: position.reduce(
        (sum: number, value: number): number => sum + value,
        0,
      ),
    },
  };
  if (sample.physicalJet) {
    const directionsPath: string = `${path}.physicalJet.directions`;
    if (sample.physicalJet.directions.length !== 2) {
      yield refuse(
        directionsPath,
        sample.physicalJet.directions,
        "A physical tangent frame requires exactly two directional observations",
      );
      return;
    }
    for (const [index, direction] of sample.physicalJet.directions.entries()) {
      if (direction.du === 0 && direction.dv === 0) {
        yield refuse(`${directionsPath}[${index}]`, direction, "Nonzero physical directional operators are required");
        return;
      }
      const coefficients: number[] = Array.from(
        { length: 16 },
        (_: unknown, id: number): number =>
          direction.du * du[id % 4]! * v[Math.floor(id / 4)]! +
          direction.dv * u[id % 4]! * dv[Math.floor(id / 4)]!,
      );
      const mass: number = coefficients.reduce(
        (sum: number, value: number): number => sum + value,
        0,
      );
      if (
        !Number.isFinite(mass) ||
        !coefficients.every((value: number): boolean => Number.isFinite(value)) ||
        !coefficients.some((value: number): boolean => value !== 0)
      ) {
        yield refuse(`${directionsPath}[${index}]`, direction, "The physical directional operator is not representable");
        return;
      }
      yield {
        success: true,
        value: {
          kind: "physical-gradient",
          coefficients,
          targetMm: direction.targetMm,
          mass,
        },
      };
    }
  }
}
