import { humanCalibratedValue } from "../../result/humanCalibratedValue";
import {
  AutoMovieEngineLoftPoint,
  AutoMovieEngineNaturalSpline,
} from "@automovie/engine";
import type {
  IAutoMovieConstructionPortLoop,
  IAutoMovieHumanConicLoft,
  IAutoMovieHumanF1,
  IAutoMovieViewLoft,
} from "@automovie/interface";

import { humanConicLoftCreate } from "../../conic/conic-loft/humanConicLoftCreate";
import { HUMAN_F1_LAYER_MM } from "./HUMAN_F1_LAYER_MM";
import { HUMAN_F1_NOSE_COLUMNS } from "./HUMAN_F1_NOSE_COLUMNS";
import { HUMAN_F1_NOSE_MARGIN_MM } from "./HUMAN_F1_NOSE_MARGIN_MM";
import { HUMAN_F1_NOSE_RAILS_MM } from "./HUMAN_F1_NOSE_RAILS_MM";
import { HUMAN_F1_NOSE_SUBNASAL_MM } from "./HUMAN_F1_NOSE_SUBNASAL_MM";
import type { IHumanF1Chart } from "./IHumanF1Chart";
import { humanF1Around } from "./humanF1Around";
import { humanF1Assemble } from "./humanF1Assemble";
import { humanF1TrunkChart } from "./humanF1TrunkChart";

/**
 * Original non-native pose producer; no supplied native field falls back
 * through this path.
 */
export function humanF1LegacyNostril(
  placed: IAutoMovieHumanF1.IAssembly = humanF1Assemble(),
): IAutoMovieConstructionPortLoop {
  const family: IAutoMovieHumanConicLoft.IFamily = placed.body.nose;
  const first: number = family.knots[0]!;
  const along: (psi: number) => number =
    AutoMovieEngineNaturalSpline.periodic(
      HUMAN_F1_NOSE_RAILS_MM.map((rail: number): number => first + rail),
    );
  const far: number = first + Math.max(...HUMAN_F1_NOSE_RAILS_MM);
  const loft: IAutoMovieViewLoft.IResult = humanConicLoftCreate(
    { ...family, tips: undefined, reliefs: undefined },
    [first, (first + far) / 2, far, far + HUMAN_F1_LAYER_MM],
  );
  if (loft.chain === null)
    throw new Error("the nose's first stations do not loft");
  const chain: NonNullable<IAutoMovieViewLoft.IResult["chain"]> = loft.chain;
  const chart: (p: readonly number[]) => IHumanF1Chart = humanF1TrunkChart(
    placed,
  );
  const ring: IHumanF1Chart[] = Array.from(
    { length: 4 * HUMAN_F1_NOSE_COLUMNS },
    (_: unknown, j: number): IHumanF1Chart => {
      const psi: number = (2 * Math.PI * j) / (4 * HUMAN_F1_NOSE_COLUMNS);
      return chart(humanCalibratedValue(AutoMovieEngineLoftPoint.point(chain, along(psi), psi)));
    },
  );
  const radius: number =
    ring.reduce(
      (sum: number, p: IHumanF1Chart): number => sum + Math.hypot(p.u, p.v),
      0,
    ) / ring.length;
  return humanF1Around(
    ring.map((p: IHumanF1Chart): [number, number] => [
      p.station,
      Math.atan2(p.v, p.u),
    ]),
    HUMAN_F1_NOSE_COLUMNS,
    (clock: number): number =>
      HUMAN_F1_NOSE_MARGIN_MM + HUMAN_F1_NOSE_SUBNASAL_MM * Math.max(0, -Math.cos(clock)) ** 6,
    radius,
    1,
  );
}
