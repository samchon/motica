import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanScene,
  IAutoMovieMotionHumanSit,
  IAutoMovieMotionError,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanEveryday } from "../../../everyday/AutoMovieMotionHumanEveryday";
import { span } from "./span";
import { readBoardSite } from "./readBoardSite";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { readHumanValidation } from "../../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A seated ride on a runner sled: the sit follows the sled's authored trajectory
 * as its carrier. The deck must hold the seated hips, and each gripping hand
 * must be free and rests on the sled's `leftRail` or `rightRail`.
 */
export function sledRide(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanScene.ISledRide>,
): ReturnType<typeof AutoMovieMotionHumanEveryday.sit> {
  const { deck, grip, ...seated }: IAutoMovieMotionHumanScene.ISledRide =
    context.params;
  const carrier: string | undefined = seated.seat.carrier;
  if (carrier === undefined)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "seat",
      value: null,
      reason:
        "a sled ride sits on the moving sled, so its seat names the sled as its carrier",
      fix: "build the seat with the sled's subject as its carrier",
    }, context.offset);
  const source: ReturnType<typeof readHumanValidation<IAutoMovieMotionHumanPropReader>> =
    readHumanValidation(context, (): IAutoMovieMotionHumanPropReader => context.prop(carrier));
  if (!source.success) return source;
  const sled: IAutoMovieMotionHumanPropReader = source.value;
  const surface: IAutoMovieAffordance | undefined =
    sled.prop.affordances?.find(
      (site: IAutoMovieAffordance): boolean => site.id === deck,
    );
  const hips: number =
    2 *
    (context.body.measure.hipHalfWidth +
      context.body.measure.thighRadius);
  const across: number = surface === undefined ? 0 : span(surface);
  if (surface === undefined || across < hips)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "deck",
      value: deck,
      feasible: {
        kind: "range",
        minimum: hips,
        maximum: null,
        unit: "m",
      },
      reason:
        surface === undefined
          ? `${carrier} has no surface ${deck} to sit on`
          : `the ${across.toFixed(3)} m deck is narrower than the ${hips.toFixed(3)} m seated hips`,
      fix: "seat the rider on a sled deck at least as wide as the seated hips",
    }, context.offset);
  const armrests: Partial<Record<AutoMovieHumanSide, IAutoMovieVector3>> =
    {};
  const warnings: IAutoMovieMotionError[] = [];
  for (const side of grip ?? []) {
    if (context.entry.holds[side] !== undefined)
      return withContactWarnings(refuseHumanMotion({
        kind: "affordance",
        axis: "grip",
        value: side,
        reason: `the ${side} hand holds ${context.entry.holds[side]}, so it cannot hold the sled`,
        fix: "grip with the free hand, or set the held prop down first",
      }, context.offset), { warnings });
    const rail: ReturnType<typeof readBoardSite> = readBoardSite(context, sled, `${side}Rail`, 0);
    if (!rail.success) return withContactWarnings({ ...rail, value: null }, { warnings });
    warnings.push(...(rail.warnings ?? []));
    if (rail.value === undefined)
      return withContactWarnings(refuseHumanMotion({
        kind: "affordance",
        axis: "grip",
        value: `${side}Rail`,
        reason: `${carrier} has no ${side}Rail for the ${side} hand`,
        fix: "give the sled side rail affordances, or ride without gripping",
      }, context.offset), { warnings });
    armrests[side] = rail.value.position;
  }
  const params: IAutoMovieMotionHumanSit.IParams =
    Object.keys(armrests).length === 0
      ? seated
      : { ...seated, seat: { ...seated.seat, armrests } };
  return withContactWarnings(AutoMovieMotionHumanEveryday.sit({ ...context, params }), { warnings });
}
