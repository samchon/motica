import type {
  IAutoMovieHumanConstructionPath,
  IAutoMovieHumanSurfaceContext,
} from "@automovie/interface";

import type { AutoMovieHumanBodySurfaceContact } from "../../../generation/AutoMovieHumanBodySurfaceContact";
import type { AutoMovieHumanBodySurfacePoles } from "../../../generation/AutoMovieHumanBodySurfacePoles";

/** Mesh and boundary data shared by measurement and shading. */
export interface IHumanBodySurfaceMesh {
  context: IAutoMovieHumanSurfaceContext;
  contacts: AutoMovieHumanBodySurfaceContact.IEmitted;
  domes: AutoMovieHumanBodySurfacePoles.DomeNormals;
  construction: IAutoMovieHumanConstructionPath[];
}
