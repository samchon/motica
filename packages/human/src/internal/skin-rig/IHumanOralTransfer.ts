/** A displacement transfer on the material shared by the lining and skin. */
export interface IHumanOralTransfer {
  /** Apply to one channel with its rigid jaw motion. */
  apply: (
    shift: Float64Array,
    turn: (point: readonly number[], out: number[]) => void,
  ) => void;

  /** Skin that may move even when the donor has no sample there. */
  vertices: readonly number[];

  /** Redistribute the jaw share with the same weights as the displacements. */
  bind: (write: (vertex: number, share: number) => void) => void;
}
