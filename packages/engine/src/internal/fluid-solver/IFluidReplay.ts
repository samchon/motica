/** The working state of a fluid domain replay at its current step. */
export interface IFluidReplay {
  /** Steps the arrays and ledgers hold; Infinity while an advance runs. */
  step: number;
  readonly depth: Float64Array;
  readonly velocityX: Float64Array;
  readonly velocityZ: Float64Array;
  readonly fluxX: Float64Array;
  readonly fluxZ: Float64Array;
  readonly donorX: Int32Array;
  readonly donorZ: Int32Array;
  readonly sourceCell: Float64Array;
  readonly drainCell: Float64Array;
  readonly scale: Float64Array;
  sourceVolume: number;
  drainVolume: number;
  outflowVolume: number;
}
