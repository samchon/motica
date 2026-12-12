import type {
  IAutoMovieViewConic,
  IAutoMovieViewSectionField,
} from "@automovie/interface";

import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import { read as conicRead } from "../engineViewConic/read";
import { evaluate } from "../engineViewSectionReading/evaluate";
import { validate } from "../engineViewSectionReading/validate";

/** Read one polar ray and its radial 2-jet over the station. */
export function read(
  prepared: IAutoMovieViewSectionField.IPrepared,
  phi: number,
): IAutoMovieViewSectionField.IRead {
  const fault: string | null =
    validate(prepared);
  if (fault !== null) return refuseGeometry("surface", fault, { path: "$input.prepared" });
  const ray: IAutoMovieViewConic.IRay | null = conicRead(
    prepared.geometry,
    phi,
  );
  if (ray === null)
    return refuseGeometry(
      "measurement",
      "The original section has no admitted numeric ray reading.",
      { path: "$input.phi", value: phi },
    );
  return evaluate(prepared, ray);
}
