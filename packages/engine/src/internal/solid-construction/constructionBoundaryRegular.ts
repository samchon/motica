import type { IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import { AutoMovieEngineLoftSectionNative } from "../../geometry/AutoMovieEngineLoftSectionNative";
import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type { ConstructionBoundaryFrameJets } from "./ConstructionBoundaryFrameJets";
import type { ConstructionBoundaryNative } from "./ConstructionBoundaryNative";
import type { ConstructionBoundaryVector } from "./ConstructionBoundaryVector";
import { constructionBoundaryCross } from "./constructionBoundaryCross";
import { constructionBoundaryDot } from "./constructionBoundaryDot";

/*
 * Native admission plus nonzero transverse speed certifies every phase of this
 * planar ring.
 */
export function constructionBoundaryRegular(
  field: ConstructionBoundaryNative,
  frame: ConstructionBoundaryFrameJets,
  displacement: readonly number[],
): IAutoMovieResult<null, IAutoMovieGeometryError> {
  const normal: ConstructionBoundaryVector = constructionBoundaryCross(
    frame[0].v,
    frame[0].u,
  );
  const normalFirst: ConstructionBoundaryVector = AutoMovieEngineSolidVector.add(
    constructionBoundaryCross(frame[1].v, frame[0].u),
    constructionBoundaryCross(frame[0].v, frame[1].u),
  );
  const size: number = constructionBoundaryDot(normal, normal);
  const speed: number =
    constructionBoundaryDot(normal, frame[1].origin) +
    displacement[1]! * size +
    displacement[0]! * constructionBoundaryDot(normal, normalFirst);
  if (size <= 0 || speed === 0)
    return refuseGeometry("construction", "The shared native end has a degenerate or nontransverse frame/lift jet.");
  if (constructionBoundaryDot(normal, frame[1].u) !== 0 || constructionBoundaryDot(normal, frame[1].v) !== 0)
    return refuseGeometry("construction", "Different section orders require a boundary plane without normal turning.");

  // The existing native owner admits the full positive curve; this is not a phase-sample equality proof.
  const read = AutoMovieEngineLoftSectionNative.jet(field.inputs);
  if (!read.success) return read;
  const witness = read.value(0);
  return witness.success ? { success: true, value: null } : witness;
}
