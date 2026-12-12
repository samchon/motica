import type { IAutoMovieHumanToothPlacement } from "@automovie/interface";

import type { IHumanToothCrownSections } from "./IHumanToothCrownSections";
import { humanToothCrownSections } from "./humanToothCrownSections";

/**
 * A crown's labial face as built: the labial extreme of each of its held
 * sections (`humanToothCrownSections`), forward place and height, from the
 * neck to the last section before the edge.
 *
 * The crown narrows toward its edge and leans labially by its kind's
 * inclination, so its face stands neither at the crown's centre plus half its
 * depth nor along its axis.
 *
 * @param tooth The tooth's placement.
 * @returns `[x, y]` per held section, the neck's first, mm.
 */
export function humanToothLabialProfile(
  tooth: IAutoMovieHumanToothPlacement,
): [number, number][] {
  const crown: IHumanToothCrownSections = humanToothCrownSections(tooth);
  return crown.held.map(
    ([above, , labial]: readonly [number, number, number, number]): [
      number,
      number,
    ] => [
      tooth.neck[0] + crown.axis[0] * above + crown.v[0] * labial,
      tooth.neck[1] + crown.axis[1] * above + crown.v[1] * labial,
    ],
  );
}
