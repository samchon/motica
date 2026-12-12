import type { IAutoMovieHumanTongueRest } from "@automovie/interface";

import { smoothstep5 } from "../../skin-rig/smoothstep5";
import { HUMAN_MOUTH_PRIOR_TONGUE } from "../mouth-prior/HUMAN_MOUTH_PRIOR_TONGUE";
import type { IHumanMouthTongueLaw } from "../mouth-prior/IHumanMouthTongueLaw";
import { HUMAN_MOUTH_ROUNDED_END } from "./HUMAN_MOUTH_ROUNDED_END";
import type { IHumanTongueSection } from "./IHumanTongueSection";
import { humanMouthTaperedEnd } from "./humanMouthTaperedEnd";
import { humanTongueOutline } from "./humanTongueOutline";

/**
 * The resting tongue's sections from its root to its tip, the ones its loft
 * (`humanTongue`) passes through and its helpers (`deriveHumanTongueRig`) sit
 * in.
 *
 * The law's sections (`HUMAN_MOUTH_PRIOR_TONGUE`) on the rest's length and
 * floor-to-dorsum height, each top on the law's dorsum (`humanTongueOutline`)
 * and each half width the law's on one scale: the least-squares one that rests
 * the margins of the law's sections beside the lower arch the law's clearance
 * inside the arch's lingual faces (`IAutoMovieHumanTongueRest.margin`). Each
 * end closes to a point over the length share before its nearest section: the
 * root as a rounded end (`HUMAN_MOUTH_ROUNDED_END`), the tip on the dorsum,
 * with half widths and depths below the centre that continue the last two
 * sections' taper (`humanMouthTaperedEnd`).
 *
 * Fit the free blade to the tip placed by the lower incisors. The shift
 * starts at the first molar and ends at the tip, with zero first and second
 * derivatives there. The floor bounds the underside of the shifted blade
 * (docs/sources/birkholz-2013-vocal-tract.md).
 *
 * @param tongue The tongue's rest.
 * @param law The tongue's sections as shares.
 * @returns The sections by increasing share: the root's point, its rounded
 *   end, the law's sections, the tip's closing and the tip's point.
 */
export function humanTongueSections(
  tongue: IAutoMovieHumanTongueRest,
  law: IHumanMouthTongueLaw = HUMAN_MOUTH_PRIOR_TONGUE,
): IHumanTongueSection[] {
  const length: number = tongue.tip - tongue.back;
  const height: number = tongue.dorsum - tongue.floor;
  const margin: [number, number][] = tongue.margin;
  if (!(length > 0 && height > 0))
    throw new Error("tongue requires a positive length and height");
  if (
    margin.length < 2 ||
    margin.some(
      ([x, half]: [number, number], k: number): boolean =>
        !(half > 0) || (k > 0 && !(x > margin[k - 1]![0])),
    )
  )
    throw new Error(
      "tongue requires a margin of positive half widths by increasing place",
    );

  // The scale minimising the squared gaps between the law's half widths and
  // the margin less the clearance, linear between its points, at the sections
  // beside it.
  let along: number = 0;
  let square: number = 0;
  law.shares.forEach((share: number, i: number): void => {
    const x: number = tongue.back + share * length;
    if (x < margin[0]![0] || x > margin.at(-1)![0]) return;
    let k: number = 0;
    while (k + 2 < margin.length && margin[k + 1]![0] < x) ++k;
    const [x0, z0]: [number, number] = margin[k]!;
    const [x1, z1]: [number, number] = margin[k + 1]!;
    along +=
      law.width[i]! *
      (z0 + ((z1 - z0) * (x - x0)) / (x1 - x0) - law.clearance);
    square += law.width[i]! * law.width[i]!;
  });
  if (!(square > 0))
    throw new Error("tongue requires the lower arch beside its sections");
  const width: number = along / square;

  const top: (along: number) => number = humanTongueOutline(
    law.outline,
    law.tip,
    length / height,
  );
  const held: IHumanTongueSection[] = law.shares.map(
    (share: number, i: number): IHumanTongueSection => {
      const centre: number = tongue.floor + law.centre[i]! * height;
      return {
        share,
        centre,
        up: tongue.floor + top(share) * height - centre,
        down: centre - (tongue.floor + law.bottom[i]! * height),
        half: law.width[i]! * width,
        shoulderUp: law.shoulderUp[i]!,
        shoulderDown: law.shoulderDown[i]!,
      };
    },
  );
  const first: IHumanTongueSection = held[0]!;
  const last: IHumanTongueSection = held.at(-1)!;
  const before: IHumanTongueSection = held.at(-2)!;
  const tip: number = tongue.floor + law.tip * height;
  const taper = (
    read: (section: IHumanTongueSection) => number,
  ): ((share: number) => number) =>
    humanMouthTaperedEnd(
      [before.share, read(before)],
      [last.share, read(last)],
      1,
    );
  const down: (share: number) => number = taper(
    (section: IHumanTongueSection): number => section.down,
  );
  const half: (share: number) => number = taper(
    (section: IHumanTongueSection): number => section.half,
  );
  const point = (share: number, centre: number): IHumanTongueSection => ({
    share,
    centre,
    up: 0,
    down: 0,
    half: 0,
    shoulderUp: share === 0 ? first.shoulderUp : last.shoulderUp,
    shoulderDown: share === 0 ? first.shoulderDown : last.shoulderDown,
  });
  const sections: IHumanTongueSection[] = [
    point(0, first.centre),
    ...HUMAN_MOUTH_ROUNDED_END.map(
      ([s, reach]): IHumanTongueSection => ({
        ...first,
        share: s * first.share,
        up: first.up * reach,
        down: first.down * reach,
        half: first.half * reach,
      }),
    ),
    ...held,
    ...[...HUMAN_MOUTH_ROUNDED_END].reverse().map(
      ([s]): IHumanTongueSection => {
        const share: number = 1 - s * (1 - last.share);
        const centre: number = tip + s * (last.centre - tip);
        return {
          share,
          centre,
          up: tongue.floor + top(share) * height - centre,
          down: down(share),
          half: half(share),
          shoulderUp: last.shoulderUp,
          shoulderDown: last.shoulderDown,
        };
      },
    ),
    point(1, tip),
  ];
  const blade: number = tongue.tip - tongue.molars;
  const rise: number = tongue.tipTop - tip;
  for (const section of sections) {
    const x: number = tongue.back + section.share * length;
    section.centre += rise * smoothstep5((x - tongue.molars) / blade);
    section.down = Math.min(section.down, section.centre - tongue.floor);
  }
  return sections;
}
