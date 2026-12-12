import { AutoMovieEngineViewJointedPath } from "@automovie/engine";
import type {
  IAutoMovieHumanConicLoft,
  IAutoMovieViewAxis,
  IAutoMovieViewJointedPath,
} from "@automovie/interface";

import type { AutoMovieHumanF1Centres } from "../../../generation/AutoMovieHumanF1Centres";
import { humanConicLoftAxis } from "../../conic/conic-loft/humanConicLoftAxis";
import { humanConicLoftReader } from "../../conic/conic-loft/humanConicLoftReader";
import { HUMAN_F1_PLACING_PATHS } from "../f1-placing/HUMAN_F1_PLACING_PATHS";
import { humanF1CentresSection } from "./humanF1CentresSection";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * A family's turns, measured: each interior centre's stored half length beside the turn's angle, set-back, distance from its centre and
 * the section's mean guide reach at the turn's middle.
 *
 * @evidence contracts/development/implementation.md#principled-implementation The angle, set-back and station are the engine's own path preparation; the gap is the path point's distance to the centre at the turn's middle.
 * @evidence contracts/development/implementation.md#clear-and-simple-structure One path preparation and one section read per turn.
 * @evidence contracts/development/implementation.md#prohibited-implementation-shortcuts An inadmissible path is refused with the engine's reason; a turn outside the family's knots reports a null section radius.
 * @evidence contracts/development/implementation.md#efficient-algorithms Linear in the turns.
 * @evidenceExclude contracts/development/implementation.md#reuse-equivalent-work A pure measurement coordinates no shared work.
 * @evidence contracts/development/implementation.md#bound-retention-and-release-resources Returns plain records.
 */
export function humanF1CentresTurns(family: IAutoMovieHumanConicLoft.IFamily): ITurn[] {
  const preparedResult = AutoMovieEngineViewJointedPath.prepare(
    family.centres,
    family.halves,
  );
  if (!preparedResult.success) throw new Error("path of " + family.name + ": " + humanResultReason(preparedResult));
  const prepared = preparedResult.value;
  const names: readonly string[] = HUMAN_F1_PLACING_PATHS[family.name] ?? [];
  const axis: IAutoMovieViewAxis.IAxis = humanConicLoftAxis(family);
  const read: (s: number) => number[] = humanConicLoftReader(family);
  return prepared.turns.map((turn: IAutoMovieViewJointedPath.ITurn): ITurn => {
    const station: number = turn.start + turn.half;
    const centre: readonly number[] = family.centres[turn.centre]!;
    const at: readonly number[] = axis.at(station).origin;
    const inside: boolean = station >= family.knots[0]! && station <= family.knots.at(-1)!;
    return {
      centre: names[turn.centre] ?? String(turn.centre),
      half: turn.half,
      angle: turn.angle,
      setback: turn.setback,
      gap: Math.hypot(
        at[0]! - centre[0]!,
        at[1]! - centre[1]!,
        at[2]! - centre[2]!,
      ),
      station,
      radius: inside
        ? humanF1CentresSection(family, read, station).radius
        : null,
    };
  });
}

type ITurn = AutoMovieHumanF1Centres.ITurn;
