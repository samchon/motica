import {
  AutoMovieEngineSolidVector,
  AutoMovieEngineViewAxis,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanToothPlacement,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { HUMAN_MOUTH_PRIOR_GINGIVA } from "../mouth-prior/HUMAN_MOUTH_PRIOR_GINGIVA";
import { HUMAN_CROWN_SAMPLES } from "./HUMAN_CROWN_SAMPLES";
import { HUMAN_MOUTH_ROUNDED_END } from "./HUMAN_MOUTH_ROUNDED_END";
import type { IHumanToothCrownSections } from "./IHumanToothCrownSections";
import { humanToothCrownRows } from "./humanToothCrownRows";

/**
 * One tooth's closed crown: a loft along its axis from a root's stub in the
 * gum, through the neck, to its edge or cusps.
 *
 * Gray 1918, XI.2a, describes the neck, crown and incisal edge or cusps
 * (docs/sources/birkholz-2013-vocal-tract.md).
 * The held sections use the Wheeler dimensions, with widths fitted to
 * the adjacent teeth and a cervical edge at the gum as in the CC0 MakeHuman
 * teeth (docs/sources/makehuman-oral-proxies.md). Past the law's
 * last share the edge closes to a point, and below the neck the root's stub
 * closes at the gingiva's centre (`HUMAN_MOUTH_PRIOR_GINGIVA`), each as a
 * rounded end (`HUMAN_MOUTH_ROUNDED_END`).
 *
 * @param tooth The tooth's placement.
 * @param crown The sections fitted to this tooth's neighbours.
 * @param step Largest station step of the loft, mm.
 * @returns The crown's view part, named `mouth.tooth.<tooth name>`.
 */
export function humanToothCrown(
  tooth: IAutoMovieHumanToothPlacement,
  crown: IHumanToothCrownSections,
  step: number,
): IAutoMovieViewPart {
  const stub: number = HUMAN_MOUTH_PRIOR_GINGIVA / 2;
  const height: number = tooth.crown.height;

  // Held sections `(station, half width, labial, lingual)` from the neck to
  // the rounded tip, the station from the stub's end.
  const held: [number, number, number, number][] = humanToothCrownRows(crown, height).map(
    ([above, half, labial, lingual]: [number, number, number, number]): [number, number, number, number] => [
      stub + above,
      half,
      labial,
      lingual,
    ],
  );
  const first: [number, number, number, number] = held[0]!;
  const edge: number = stub + height;
  const rows: [number, number, number, number][] = [
    [0, 0, 0, 0],
    ...HUMAN_MOUTH_ROUNDED_END.map(([share, reach]: readonly [number, number]): [number, number, number, number] =>
      scaled(first, share * stub, reach),
    ),
    ...held,
    [edge, 0, 0, 0],
  ];
  const name: string = `mouth.tooth.${tooth.name}`;
  function outline(read: (row: [number, number, number, number]) => number): IAutoMovieViewPart.IOutline {
    return {
      knots: rows.map(
        (row, i: number): IAutoMovieViewPart.IKnot => ({
          site: `${name}.${i}`,
          station: row[0],
          value: read(row),
        }),
      ),
    };
  }
  const count: number = Math.max(2, Math.ceil(edge / step));
  return {
    name,
    axis: AutoMovieEngineViewAxis.straight(
      AutoMovieEngineSolidVector.sub(
        [...tooth.neck] as AutoMovieVector3Tuple,
        AutoMovieEngineSolidVector.scale(crown.axis, stub),
      ),
      crown.u,
      crown.v,
    ),
    stations: Array.from(
      { length: count + 1 },
      (_: unknown, i: number): number => i === count ? edge : (edge * i) / count,
    ),
    front: {
      positive: outline((row) => row[1]),
      negative: outline((row) => -row[1]),
    },
    side: {
      positive: outline((row) => row[2]),
      negative: outline((row) => -row[3]),
    },
    fullness: { kind: "shoulder", shoulder: outline(() => crown.shoulder) },
    pole: "both",
    order: 16,
    samples: HUMAN_CROWN_SAMPLES,
  };
}

function scaled(
  row: readonly [number, number, number, number],
  station: number,
  share: number,
): [number, number, number, number] {
  return [station, row[1] * share, row[2] * share, row[3] * share];
}
