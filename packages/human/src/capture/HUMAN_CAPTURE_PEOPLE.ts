import type { IAutoMovieHumanF1 } from "@automovie/interface";

import { AutoMovieHumanEmptyProbes } from "../generation/AutoMovieHumanEmptyProbes";
import { AutoMovieHumanF1 } from "../generation/AutoMovieHumanF1";
import { HUMAN_F1_EMPTY_PROBES } from "../internal/native-body/HUMAN_F1_EMPTY_PROBES";

/**
 * Every person the package defines, as the capture subjects offer them: the
 * person's authored families, how its surface is generated, and the poses it
 * can be drawn in.
 *
 * The first pose is the canonical reference. The remaining names select
 * the capture matrices the draw module builds from the same neutral skin.
 */
export const HUMAN_CAPTURE_PEOPLE: Readonly<
  Record<
    string,
    IHumanCapturePeopleEntry
  >
> = {
  f1: {
    members: AutoMovieHumanF1.FAMILIES,
    create: (): IAutoMovieHumanF1.IPiece[] => AutoMovieHumanF1.create(),
    poses: [
      "reference",
      "pose-matrix",
      "pose-matrix-lbs",
      "pose-matrix-nocorrective",
      "pose-closeups",
      "body-matrix",
      "body-closeups",
      "expression-matrix",
      "viseme-matrix",
      "tongue-matrix",
      "contact-matrix-before",
      "contact-matrix",
    ],
    probes: (): AutoMovieHumanEmptyProbes.IProbe[] =>
      AutoMovieHumanEmptyProbes.list(HUMAN_F1_EMPTY_PROBES),
  },
};

interface IHumanCapturePeopleEntry {
  /*
   * The authored families the surface is lofted from, with their mirroring.
   */
  readonly members: readonly IAutoMovieHumanF1.IMember[];

  /*
   * Generate the surface pieces, metres in the figure's frame (forward +X,
   * up +Y, left +Z).
   */
  readonly create: () => IAutoMovieHumanF1.IPiece[];

  /*
   * The poses the person can be drawn in, the canonical one first.
   */
  readonly poses: readonly string[];

  /*
   * List the points the person's skin must leave empty, millimetres in the
   * figure's frame, each placed or with its reason.
   */
  readonly probes: () => AutoMovieHumanEmptyProbes.IProbe[];
}
