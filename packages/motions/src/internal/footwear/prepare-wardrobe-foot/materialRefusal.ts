import type { IWardrobeFootMaterialWitness } from "../IWardrobeFootMaterialWitness";
import type { IAutoMovieVector3 } from "@automovie/interface";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Report the actual material obstruction of a candidate shoe path. */
export function materialRefusal(
  witness: IWardrobeFootMaterialWitness,
  time: number,
  film: number,
  point: IAutoMovieVector3,
): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind: "reach",
    axis: "material",
    value: 1_000 * witness.excess,
    feasible: null,
    reason: `the footwear path puts ${witness.parts} ${(-1_000 * witness.gap).toFixed(1)} mm into contact at ${time.toFixed(3)} s`,
    fix: "present the held shoe where its material and the working foot clear each other",
  }, film, point);
}
