import type { IHumanThinPlateSpline } from "../thin-plate-spline/IHumanThinPlateSpline";
import type { IHumanFaceUnits } from "./IHumanFaceUnits";
import type { IHumanFaceUnitsBinding } from "./IHumanFaceUnitsBinding";
import type { IHumanFaceUnitsSubdivision } from "./IHumanFaceUnitsSubdivision";

/**
 * HM08's face region registered onto a prepared skin's face and bound to it,
 * which carries MPFB2's weights and MakeHuman's targets onto the face.
 */
export interface IHumanFaceUnitsRegion {
  /** HM08's region, its MPFB2 weights and its targets. */
  units: IHumanFaceUnits;

  /** The thin-plate spline from HM08's landmarks to the face's. */
  spline: IHumanThinPlateSpline;

  /** Each region vertex warped by the spline, three per vertex, metres. */
  warped: Float64Array;

  /** The warped region subdivided. */
  subdivision: IHumanFaceUnitsSubdivision;

  /** The face's vertices bound to the subdivided region. */
  binding: IHumanFaceUnitsBinding;

  /** The lining's vertices, which follow their lips' rims. */
  lining: number[];

  /** The rims' vertices beside the binding. */
  rims: number[];
}
