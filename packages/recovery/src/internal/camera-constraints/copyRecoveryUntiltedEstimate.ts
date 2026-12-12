import type {
  AutoMovieRecoveryBudgetCallback,
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryUntiltedEstimate,
  IAutoMovieResult,
} from "@automovie/interface";

/** Copy a selected original affine dual estimate into fit-owned storage. */
export function copyRecoveryUntiltedEstimate(
  estimate: IAutoMovieRecoveryUntiltedEstimate | null,
  width: number,
  rowCount: number,
  charge: AutoMovieRecoveryBudgetCallback.Charge,
): IAutoMovieResult<IAutoMovieRecoveryUntiltedEstimate | null, IAutoMovieRecoveryError.ISceneBudget, null> {
  const count: number = estimate?.selected.length ?? 0;
  const work: number = 64 * (count + 1);
  if (width < 1 || rowCount < 1 || count < 0 || count >= rowCount)
    throw new Error(
      "camera-curvature: bounded borrowed selected count required",
    );
  const charged: ReturnType<typeof charge> = charge(work);
  if (charged?.success === false) return charged;
  if (estimate === null) return { success: true, value: null };
  if (
    estimate.width !== width ||
    estimate.rowCount !== rowCount ||
    estimate.multipliers.length !== count
  )
    throw new Error(
      "camera-curvature: unchanged original dual identity required",
    );
  const selected: number[] = [],
    multipliers: number[] = [];
  for (let at: number = 0; at < count; at++) {
    const id: number = estimate.selected[at]!,
      multiplier: number = estimate.multipliers[at]!;
    if (
      id < 1 ||
      id >= rowCount ||
      (at > 0 && id <= estimate.selected[at - 1]!) ||
      multiplier < 0
    )
      throw new Error(
        "camera-curvature: qualified ordered original dual required",
      );
    selected.push(id);
    multipliers.push(multiplier);
  }
  return { success: true, value: { width, rowCount, selected, multipliers } };
}
