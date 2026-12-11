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

import { HUMAN_F1_ARM } from "../../arm/f1-arm/HUMAN_F1_ARM";
import { humanConicLoftCreate } from "../../conic/conic-loft/humanConicLoftCreate";
import { humanConicLoftMirror } from "../../conic/conic-loft/humanConicLoftMirror";
import { HUMAN_F1_ROOT_RAILS_ARM } from "../../shape-curves/f1-root-rails/HUMAN_F1_ROOT_RAILS_ARM";
import { humanF1RootRailsForArm } from "../../shape-curves/f1-root-rails/humanF1RootRailsForArm";
import { HUMAN_F1_ARMPIT_DROP_MM } from "./HUMAN_F1_ARMPIT_DROP_MM";
import { HUMAN_F1_ARMPIT_ROUND_MM } from "./HUMAN_F1_ARMPIT_ROUND_MM";
import { HUMAN_F1_ARMPIT_SINK_MM } from "./HUMAN_F1_ARMPIT_SINK_MM";
import { HUMAN_F1_ARMSCYE_MARGIN_MM } from "./HUMAN_F1_ARMSCYE_MARGIN_MM";
import { HUMAN_F1_BODY } from "./HUMAN_F1_BODY";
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
export function humanF1LegacyArmscye(
  side: 1 | -1,
  placed: IAutoMovieHumanF1.IAssembly = humanF1Assemble(),
): IAutoMovieConstructionPortLoop {
  const family: IAutoMovieHumanConicLoft.IFamily =
    side > 0
      ? placed.body.arm
      : humanConicLoftMirror(placed.body.arm, placed.body.arm.name + ".mirror");
  // Stations past the arm's first knot as the stored arm dates them, carried to the pose: the first sections lie in the shoulder's turn.
  function past(mm: number): number {
    return placed.station(HUMAN_F1_BODY.arm.name, HUMAN_F1_ARM.knots[0]! + mm);
  }
  const chart: (p: readonly number[]) => IHumanF1Chart = humanF1TrunkChart(
    placed,
  );
  const armpit: IHumanF1Chart = chart(placed.point("armpit"));

  // The arm's ring at its rail curve (`AutoMovieHumanF1RootRails.forArm`), read from a loft of its first stations alone.
  const along: (psi: number) => number =
    AutoMovieEngineNaturalSpline.periodic(
      humanF1RootRailsForArm(side).map(past),
    );
  const loft: IAutoMovieViewLoft.IResult = humanConicLoftCreate(
    { ...family, tips: undefined, reliefs: undefined },
    [
      past(0),
      past(Math.min(...HUMAN_F1_ROOT_RAILS_ARM) / 2),
      past(HUMAN_F1_RAIL_MM.arm),
      past(2 * HUMAN_F1_RAIL_MM.arm),
      past(4 * HUMAN_F1_RAIL_MM.arm),
    ],
  );
  if (loft.chain === null)
    throw new Error("the arm's first stations do not loft");
  const chain: NonNullable<IAutoMovieViewLoft.IResult["chain"]> = loft.chain;
  const behind: (psi: number) => number =
    AutoMovieEngineNaturalSpline.periodic(
      humanF1RootRailsForArm(side).map(
        (mm: number): number =>
          (HUMAN_F1_RAIL_MM.arm - mm) /
          (HUMAN_F1_RAIL_MM.arm - Math.min(...HUMAN_F1_ROOT_RAILS_ARM)),
      ),
    );
  const outline: [number, number][] = Array.from(
    { length: 4 * HUMAN_F1_SHOULDER_COLUMNS },
    (_: unknown, j: number): [number, number] => {
      const psi: number = (2 * Math.PI * j) / (4 * HUMAN_F1_SHOULDER_COLUMNS);
      const p: IHumanF1Chart = chart(
        humanCalibratedValue(AutoMovieEngineLoftPoint.point(chain, along(psi), psi)),
      );
      // The floor under the crease, met by a smooth maximum: held by a plain one, the loop ran level along the floor and turned up at a
      // corner at each end, and the band stood a box-shaped notch at the back of the armpit. Behind the crease, where the rail comes up to
      // the arm's first section, the floor sinks by the same share, so the loop follows the ring there.
      const floor: number =
        armpit.station -
        HUMAN_F1_ARMPIT_DROP_MM -
        HUMAN_F1_ARMPIT_SINK_MM * Math.max(0, Math.min(1, behind(psi)));
      return [
        (p.station + floor + Math.hypot(p.station - floor, HUMAN_F1_ARMPIT_ROUND_MM)) /
          2,
        Math.atan2(p.v, p.u),
      ];
    },
  );
  // The margin's phase is taken at the armpit's side distance from the trunk's path.
  return humanF1Around(
    outline,
    HUMAN_F1_SHOULDER_COLUMNS,
    HUMAN_F1_ARMSCYE_MARGIN_MM,
    armpit.v,
    side,
  );
}
