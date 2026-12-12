import {
  AutoMovieEngineSolidVector,
  AutoMovieEngineViewAxis,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanToothPlacement,
  IAutoMovieViewAxis,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { HUMAN_MOUTH_PRIOR_GINGIVA } from "../mouth-prior/HUMAN_MOUTH_PRIOR_GINGIVA";
import { HUMAN_MOUTH_PRIOR_MUCOSA } from "../mouth-prior/HUMAN_MOUTH_PRIOR_MUCOSA";
import { HUMAN_MOUTH_ROUNDED_END } from "./HUMAN_MOUTH_ROUNDED_END";

/**
 * One jaw's gum: a closed tube along the arch over the teeth's necks, from
 * behind one last molar to behind the other.
 *
 * Gray 1918, XI.2a, describes the gum surrounding the necks of the teeth
 * (docs/sources/birkholz-2013-vocal-tract.md). One shell per arch receives
 * the cervical edges as in MakeHuman (docs/sources/makehuman-oral-proxies.md).
 *
 * Its axis is the spline through the necks moved half the gingiva's height
 * (`HUMAN_MOUTH_PRIOR_GINGIVA`) toward the jaw, its chart `u` upward and `v`
 * outward by minimal rotation. Each tooth's section spans the gingiva's height
 * and the crown's depth with half a mucosa (`HUMAN_MOUTH_PRIOR_MUCOSA`) on
 * each face, inside the lining, which stands a whole mucosa off the teeth
 * (Own). The crowns' stubs end inside it, so its margin runs where each
 * crown leaves it. Each end closes over half its last molar's width as a
 * rounded end (`HUMAN_MOUTH_ROUNDED_END`).
 *
 * @param arch One jaw's teeth from one last molar to the other.
 * @param step Largest station step of the loft, mm.
 * @returns The gum's view part, named `mouth.gum.<jaw>`.
 */
export function humanGingiva(
  arch: readonly IAutoMovieHumanToothPlacement[],
  step: number,
): IAutoMovieViewPart {
  const jaw: "upper" | "lower" = arch[0]!.jaw;
  const up: number = jaw === "upper" ? 1 : -1;
  const height: number = HUMAN_MOUTH_PRIOR_GINGIVA;
  const cover: number = HUMAN_MOUTH_PRIOR_MUCOSA / 2;
  function centre(t: IAutoMovieHumanToothPlacement): AutoMovieVector3Tuple {
    return [t.neck[0], t.neck[1] + (up * height) / 2, t.neck[2]];
  }

  // The axis's points, each end carried past its last molar by half its width.
  const points: AutoMovieVector3Tuple[] = arch.map(centre);
  function past(end: AutoMovieVector3Tuple, inner: AutoMovieVector3Tuple, reach: number): AutoMovieVector3Tuple {
    const d: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.unit(
      AutoMovieEngineSolidVector.sub(end, inner),
    )!;
    return AutoMovieEngineSolidVector.add(
      end,
      AutoMovieEngineSolidVector.scale(d, reach),
    );
  }
  const firstReach: number = arch[0]!.crown.width / 2;
  const lastReach: number = arch.at(-1)!.crown.width / 2;
  const path: AutoMovieVector3Tuple[] = [
    past(points[0]!, points[1]!, firstReach),
    ...points,
    past(points.at(-1)!, points.at(-2)!, lastReach),
  ];
  const stations: number[] = [0];
  for (let i: number = 1; i < path.length; ++i)
    stations.push(
      stations[i - 1]! +
        AutoMovieEngineSolidVector.distance(path[i]!, path[i - 1]!),
    );
  const knots: IAutoMovieViewAxis.IAxisKnot[] = path.map(
    (point: AutoMovieVector3Tuple, i: number): IAutoMovieViewAxis.IAxisKnot => ({
      station: stations[i]!,
      point,
    }),
  );

  // Sections `(station, reach up, reach down, outward, inward)`.
  const held: [number, number, number, number, number][] = arch.map(
    (t: IAutoMovieHumanToothPlacement, i: number): [number, number, number, number, number] => [
      stations[i + 1]!,
      height / 2,
      height / 2,
      t.crown.depth / 2 + cover,
      t.crown.depth / 2 + cover,
    ],
  );
  const end: number = stations.at(-1)!;
  const rows: [number, number, number, number, number][] = [
    [0, 0, 0, 0, 0],
    ...HUMAN_MOUTH_ROUNDED_END.map(([share, reach]) => scaled(held[0]!, share * firstReach, reach)),
    ...held,
    ...[...HUMAN_MOUTH_ROUNDED_END].reverse().map(([share, reach]) => scaled(held.at(-1)!, end - share * lastReach, reach)),
    [end, 0, 0, 0, 0],
  ];
  const name: string = `mouth.gum.${jaw}`;
  function outline(read: (row: [number, number, number, number, number]) => number): IAutoMovieViewPart.IOutline {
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
  const count: number = Math.max(2, Math.ceil(end / step));
  return {
    name,
    axis: AutoMovieEngineViewAxis.minimal(knots, [0, 1, 0], step / 4),
    stations: Array.from(
      { length: count + 1 },
      (_: unknown, i: number): number => i === count ? end : (end * i) / count,
    ),
    front: {
      positive: outline((row) => row[1]),
      negative: outline((row) => -row[2]),
    },
    side: {
      positive: outline((row) => row[3]),
      negative: outline((row) => -row[4]),
    },
    fullness: { kind: "shoulder", shoulder: outline(() => SHOULDER) },
    pole: "both",
    order: 16,
    samples: 64,
  };
}

/** Conic shoulder of the gum's sections: a ridge squarer than an ellipse (Own). */
const SHOULDER: number = 0.6;

function scaled(
  row: readonly [number, number, number, number, number],
  station: number,
  share: number,
): [number, number, number, number, number] {
  return [
    station,
    row[1] * share,
    row[2] * share,
    row[3] * share,
    row[4] * share,
  ];
}
