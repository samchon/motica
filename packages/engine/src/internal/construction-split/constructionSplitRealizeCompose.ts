import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  IAutoMovieConstructionSplit,
  IAutoMovieConstructionSplitCompose,
  IAutoMovieSolidSurface,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import type { IConstructionSplitRealizeFace } from "./IConstructionSplitRealizeFace";
import { deriveConstructionSplitCompose } from "./deriveConstructionSplitCompose";

/*
 * A composed end's derived members (`AutoMovieEngineConstructionSplitCompose.derive`)
 * from the admitted faces, or the refusal.
 */
export function constructionSplitRealizeCompose(
  node: IAutoMovieConstructionSplit,
  declared: IAutoMovieConstructionSplit.ICompose,
  host: IAutoMovieSolidSurface,
  hostStation: number,
  hostBasis: IAutoMovieConstructionSplitCompose.IBasis | null,
  faces: readonly IConstructionSplitRealizeFace[],
): IAutoMovieResult<IAutoMovieConstructionSplitCompose.IDerived, IAutoMovieGeometryError, null> {
  if (hostBasis === null)
    return refuseGeometry("construction", "the host's end section has no frame");
  const children: IAutoMovieConstructionSplitCompose.IChild[] = [];
  for (const [i, face] of faces.entries()) {
    if (face.read === null)
      return refuseGeometry("construction", `the child face ${node.children[i]!.partFace}'s facing end section has no frame`);
    children.push(face.read);
  }
  return deriveConstructionSplitCompose({
    compose: declared,
    host: { surface: host, station: hostStation, basis: hostBasis },
    children,
    count: node.count,
  });
}
