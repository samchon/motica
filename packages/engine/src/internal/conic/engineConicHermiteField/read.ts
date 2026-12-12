import type {
  IAutoMovieConicArc,
  IAutoMovieConicArcField,
  IAutoMovieConicFieldJet,
  IAutoMovieConicHermite,
  IAutoMovieConicHermiteField,
} from "@automovie/interface";

import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import { finish } from "../engineConicArcField/finish";
import { orient } from "../engineConicArcField/orient";
import { AD } from "../engineConicFieldJet/AD";
import { direction } from "./direction";
import { projective } from "./projective";

/** Read prepared G2 source partials at the final primal clock. */
export function read(
  patch: IAutoMovieConicHermite.IPatch<IAutoMovieConicFieldJet.IJet>,
  ray: IAutoMovieConicArc.IRay,
): IAutoMovieConicArcField.IRead {
  if (ray.position === "interior" && ray.clock === null)
    return refuseGeometry(
      "measurement",
      "A G2 source reading requires the selected interior log-odds clock.",
      { path: "$input.ray.clock", value: ray.clock },
    );

  const weights: IAutoMovieConicFieldJet.IJet[] = patch.weights.map(
    (weight: IAutoMovieConicFieldJet.IJet): IAutoMovieConicFieldJet.IJet =>
      AD.log(weight),
  );
  const reading: IAutoMovieConicHermiteField.IProjective<IAutoMovieConicFieldJet.IJet> =
    projective(AD, patch, weights, ray.clock, ray.position);
  const tangent: IAutoMovieConicHermiteField.IDirection<IAutoMovieConicFieldJet.IJet> =
    direction(AD, patch, reading, ray.position);
  return finish(
    orient(AD, { point: reading.point, tangent: tangent.tangent }, ray.reverse),
    ray,
  );
}
