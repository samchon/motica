import { AutoMovieEngineRomTolerance } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHeld,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanTarget,
  IAutoMovieMotionHumanTouchEffector,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../authoring/AutoMovieMotionHumanBend";
import { prepareHumanDrinkingArmRead } from "../touch-placement/drinking/prepareHumanDrinkingArmRead";
import { prepareHumanTouchLaidBend } from "../touch-placement/prepareHumanTouchLaidBend";
import { prepareHumanTouchUpright } from "../touch-placement/prepareHumanTouchUpright";
import { prepareHumanTouchUprightTilt } from "../touch-placement/prepareHumanTouchUprightTilt";
import { HUMAN_HELD_PROP_LEVEL } from "./HUMAN_HELD_PROP_LEVEL";
import { prepareHeldPropEffector } from "./prepareHeldPropEffector";
import { readHeldPropRimTurns } from "./readHeldPropRimTurns";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * The effector of a held prop on the side its arm holds best: for an upright
 * vessel, whose round rim meets a region on any side, the side of `SIDES` at
 * which the arm that brings the rim to the region leaves the vessel least
 * tilted, the act's own side on a tie; for any other prop, `effector` as it
 * is.
 * Parameter context: The action's context.
 * Parameter row: The act's use of the prop.
 * Parameter held: The prop and the entry grip already fitted for this action.
 * Parameter point: The prop's point; the row's own when absent.
 * Parameter posture: The posture the arm is solved on at the region.
 * Parameter place: The region there.
 * Parameter leans: Whether the act leans the vessel toward the region as it
 * arrives, as a drink does (`AutoMovieMotionHumanTouchDrink`, which admits
 * the lean or refuses it): the side is still the one held most nearly
 * upright, but a tilt there is no refusal, since the vessel is not brought
 * upright. False when absent.
 * Returns: The effector.
 * As `effector`; and, unless the act leans the vessel,
 * a `reach` refusal on `prop` when the arm leaves the vessel tilted more
 * than `LEVEL` on every side.
 */
export function selectSteadiestHeldEffector(
  context: Pick<IAutoMovieMotionHumanActionContext, SteadiestContext>,
  row: IAutoMovieMotionHumanHeld.IUse,
  held: IAutoMovieMotionHumanHeld.IHeld,
  point: string | undefined,
  posture: IAutoMovieMotionHumanPosture,
  place: Pick<IAutoMovieMotionHumanTarget.IPlace, SteadiestPlace>,
  leans: boolean = false,
): IAutoMovieResult<IAutoMovieMotionHumanTouchEffector.IEffector, IAutoMovieMotionError, null> {
  const { side, prop: subject }: IAutoMovieMotionHumanHeld.IHeld = held;
  const prepared: ReturnType<typeof prepareHeldPropEffector> = prepareHeldPropEffector(
    context,
    row,
    held,
    point,
  );
  if (!prepared.success) return prepared;
  const effect: NonNullable<typeof prepared.value> = prepared.value;
  let best: IAutoMovieMotionHumanTouchEffector.IEffector = effect();
  if (row.upright !== true) return { ...prepared, value: best };
  const bend: IAutoMovieVector3 = AutoMovieMotionHumanBend.prepareHang(
    context.body,
    side,
  )(posture);
  const read: ReturnType<typeof prepareHumanDrinkingArmRead> =
    prepareHumanDrinkingArmRead(context.body, side);
  let least: number = Infinity;
  for (const turn of readHeldPropRimTurns(side)) {
    const candidate: IAutoMovieMotionHumanTouchEffector.IEffector =
      effect(turn);
    const facing: IAutoMovieVector3 = prepareHumanTouchUpright(
      context.body,
      side,
      candidate,
    )(posture, place, bend).facing;

    // The tilt the stroke itself will show: the arm laid with the elbow
    // hint the stroke solves for this side and facing.
    const tilt: number = prepareHumanTouchUprightTilt(
      context.body,
      side,
      candidate,
      read,
    )(
      posture,
      place,
      prepareHumanTouchLaidBend(
        context.body,
        side,
        candidate,
        "up",
        "upright",
      )(posture, place, facing),
      facing,
    );

    // Two tilts within the joints' tolerance (the resolution a fit meets a
    // rotation to) are one, as the drink's facings read them
    // (`AutoMovieMotionHumanTouchDrink`), so a rounding-sized difference
    // between a hand's fit and its mirror's never chooses another side.
    if (tilt < least - AutoMovieEngineRomTolerance) {
      least = tilt;
      best = candidate;
    }

    // A tilt is an angle, never below 0, so once the best is within the
    // tolerance of 0 no later side can replace it.
    if (least <= AutoMovieEngineRomTolerance) break;
  }

  // A vessel the arm cannot hold level there is not brought tilted, unless
  // the act leans it there: a drinker tips the glass at the lips with the
  // elbow low (Murphy, Willen and Sunnerhagen 2011), and a drink over a
  // walk was refused at 13.5 degrees by the level a toast keeps.
  if (!leans && least > HUMAN_HELD_PROP_LEVEL)
    return {
      ...humanValidationFailure(context, [{
        kind: "reach",
        axis: "prop",
        value: least,
        feasible: {
          kind: "range",
          minimum: 0,
          maximum: HUMAN_HELD_PROP_LEVEL,
          unit: "degrees",
        },
        reason: `the ${side} hand cannot hold ${subject} upright there with the grip it took: at its best side the arm leaves it tilted ${least.toFixed(1)} degrees`,
        fix: `take ${subject} by a grip the arm can hold upright there (another handle, or from another side), or use the other hand`,
      }], 0, place.point),
      ...(prepared.warnings === undefined ? {} : { warnings: prepared.warnings }),
    };
  return { ...prepared, value: best };
}

/**
 * The alternatives of `SteadiestPlace`'s site.
 */
type SteadiestPlace = "point" | "normal";

/**
 * The alternatives of `SteadiestContext`'s site.
 */
type SteadiestContext = "body" | "entry" | "offset" | "prop" | "subject";
