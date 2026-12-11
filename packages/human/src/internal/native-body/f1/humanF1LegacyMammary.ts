import { humanCalibratedSection } from "../../result/humanCalibratedSection";
import {
  AutoMovieEngineLoftPoint,
  AutoMovieEngineNaturalSpline,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionPortLoop,
  IAutoMovieHumanConicLoft,
  IAutoMovieHumanF1,
  IAutoMovieLoftSectionFrame,
  IAutoMovieViewLoft,
} from "@automovie/interface";

import { humanConicLoftAxis } from "../../conic/conic-loft/humanConicLoftAxis";
import { humanConicLoftCreate } from "../../conic/conic-loft/humanConicLoftCreate";
import { humanF1PlacementFrame } from "../f1-placement/humanF1PlacementFrame";
import { HUMAN_F1_BREAST_CHEST_MM } from "./HUMAN_F1_BREAST_CHEST_MM";
import { HUMAN_F1_LAYER_MM } from "./HUMAN_F1_LAYER_MM";
import { HUMAN_F1_RAIL_MM } from "./HUMAN_F1_RAIL_MM";
import { HUMAN_F1_SHOULDER_COLUMNS } from "./HUMAN_F1_SHOULDER_COLUMNS";
import type { IHumanF1Chart } from "./IHumanF1Chart";
import { humanF1Around } from "./humanF1Around";
import { humanF1Assemble } from "./humanF1Assemble";
import { humanF1TrunkChart } from "./humanF1TrunkChart";

/**
 * Original non-native pose producer; no supplied native field falls back
 * through this path.
 */
export function humanF1LegacyMammary(
  side: 1 | -1,
  placed: IAutoMovieHumanF1.IAssembly = humanF1Assemble(),
): IAutoMovieConstructionPortLoop {
  const family: IAutoMovieHumanConicLoft.IFamily = placed.body.breast;
  const first: number = family.knots[0]!;
  const rail: number = first + HUMAN_F1_RAIL_MM.breast;
  const loft: IAutoMovieViewLoft.IResult = humanConicLoftCreate(
    { ...family, tips: undefined, reliefs: undefined },
    [first, rail, first + 2 * HUMAN_F1_LAYER_MM, first + 4 * HUMAN_F1_LAYER_MM],
  );
  if (loft.chain === null)
    throw new Error("the breast's first stations do not loft");
  const chain: NonNullable<IAutoMovieViewLoft.IResult["chain"]> = loft.chain;

  // The path's point and directions at the rail: along it, up squared to it, and to +Z square to both.
  const frame: IAutoMovieLoftSectionFrame =
    humanConicLoftAxis(family).at(rail);
  const w: number[] = [0, 1, 2].map(
    (k: number): number => family.centres[1]![k]! - family.centres[0]![k]!,
  );
  const length: number = Math.hypot(w[0]!, w[1]!, w[2]!);
  const t: number[] = w.map((x: number): number => x / length);
  const y: AutoMovieVector3Tuple = humanF1PlacementFrame(
    "thorax",
    placed.frames,
  ).axes[1];
  const rise: number = t[0]! * y[0] + t[1]! * y[1] + t[2]! * y[2];
  const up: number[] = [
    y[0] - rise * t[0]!,
    y[1] - rise * t[1]!,
    y[2] - rise * t[2]!,
  ];
  const lateral: number[] = [
    t[1]! * up[2]! - t[2]! * up[1]!,
    t[2]! * up[0]! - t[0]! * up[2]!,
    t[0]! * up[1]! - t[1]! * up[0]!,
  ];
  const chest: (clock: number) => number =
    AutoMovieEngineNaturalSpline.periodic(HUMAN_F1_BREAST_CHEST_MM);
  const railAt: (t: number) => number[] = humanCalibratedSection(AutoMovieEngineLoftPoint.sampler(
    chain,
    rail,
  ));
  const ring: number[][] = Array.from(
    { length: 4 * HUMAN_F1_SHOULDER_COLUMNS },
    (_: unknown, j: number): number[] => {
      const p: number[] = railAt(
        (2 * Math.PI * j) / (4 * HUMAN_F1_SHOULDER_COLUMNS),
      );
      const off: number[] = [0, 1, 2].map(
        (k: number): number => p[k]! - frame.origin[k]!,
      );
      const r: number = Math.hypot(off[0]!, off[1]!, off[2]!);
      const clock: number = Math.atan2(
        off[0]! * lateral[0]! + off[1]! * lateral[1]! + off[2]! * lateral[2]!,
        off[0]! * up[0]! + off[1]! * up[1]! + off[2]! * up[2]!,
      );
      const out: number = chest(clock < 0 ? clock + 2 * Math.PI : clock) / r;
      return [0, 1, 2].map(
        (k: number): number => frame.origin[k]! + off[k]! * out,
      );
    },
  );
  const chart: (p: readonly number[]) => IHumanF1Chart = humanF1TrunkChart(
    placed,
  );
  const seen: IHumanF1Chart[] = ring.map(chart);
  const radius: number =
    seen.reduce(
      (sum: number, p: IHumanF1Chart): number => sum + Math.hypot(p.u, p.v),
      0,
    ) / seen.length;
  return humanF1Around(
    seen.map((p: IHumanF1Chart): [number, number] => [
      p.station,
      side * Math.atan2(p.v, p.u),
    ]),
    HUMAN_F1_SHOULDER_COLUMNS,
    0,
    radius,
    side,
  );
}
