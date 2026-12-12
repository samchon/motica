import type { IHumanHarmonicField } from "./IHumanHarmonicField";

/** The mouth's harmonic extension and its distribution to physical copies. */
export interface IHumanMouthLiningField {
  /** A single clamped ring can leave no interior to solve. */
  field: IHumanHarmonicField | null;
  /** Free lining vertices and their corresponding rows in the solve. */
  vertices: readonly number[];
  rows: readonly number[];
  /** First band ring vertices and their driving lip vertices. */
  crease: ReadonlyMap<number, number>;
}
