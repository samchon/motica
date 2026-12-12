/** Read one drawn piece in metres, with its optional piece-to-source map. */
export type HumanContactPieceVisitor = (
  part: string,
  sources: Int32Array | undefined,
  positions: Float32Array,
) => void;
