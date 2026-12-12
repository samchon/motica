import type {
  IAutoMovieHumanOralAnatomy,
  IAutoMovieHumanToothPlacement,
  IAutoMovieViewPart,
} from "@automovie/interface";

import type { IHumanToothCrownSections } from "./IHumanToothCrownSections";
import { fitHumanDentalArch } from "./fitHumanDentalArch";
import { humanGingiva } from "./humanGingiva";
import { humanTongue } from "./humanTongue";
import { humanToothCrown } from "./humanToothCrown";

/**
 * The mouth's separate parts behind the lining: every tooth's crown, each
 * jaw's gum and the tongue, as closed lofts.
 *
 * @param mouth The mouth.
 * @param step Largest station step of each loft, mm.
 * @returns The parts, crowns first.
 */
export function humanMouthParts(
  mouth: IAutoMovieHumanOralAnatomy,
  step: number,
): IAutoMovieViewPart[] {
  const teeth: Map<IAutoMovieHumanToothPlacement, IAutoMovieViewPart> = new Map();
  const gums: IAutoMovieViewPart[] = [];
  for (const jaw of ["upper", "lower"]) {
    const row: IAutoMovieHumanToothPlacement[] = mouth.teeth.filter(
      (tooth: IAutoMovieHumanToothPlacement): boolean => tooth.jaw === jaw,
    );
    const arch: IAutoMovieHumanToothPlacement[] = [
      ...row.filter((tooth: IAutoMovieHumanToothPlacement): boolean => tooth.neck[2] < 0).reverse(),
      ...row.filter((tooth: IAutoMovieHumanToothPlacement): boolean => tooth.neck[2] > 0),
    ];
    const crowns: IHumanToothCrownSections[] = fitHumanDentalArch(arch);
    arch.forEach((tooth: IAutoMovieHumanToothPlacement, i: number): void => {
      teeth.set(tooth, humanToothCrown(tooth, crowns[i]!, step));
    });
    gums.push(humanGingiva(arch, step));
  }
  return [
    ...mouth.teeth.map((tooth: IAutoMovieHumanToothPlacement): IAutoMovieViewPart => teeth.get(tooth)!),
    ...gums,
    humanTongue(mouth.tongue, step),
  ];
}
