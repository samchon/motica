import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedWeapon,
  IAutoMovieMotionHumanWeapon,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { humanWeaponSegments } from "../weapon-contact/humanWeaponSegments";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * Offer a striking limb to the joint contact resolution over a window, and
 * ride the stopped limb on the body it meets.
 */
export function weaponOffer<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanWeapon.IOffer<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const opened: number = props.phases.time(props.start);
  const closed: number = props.phases.time(props.end);
  if (closed <= opened)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "end",
      value: props.end,
      feasible: {
        kind: "range",
        minimum: opened,
        maximum: null,
        unit: "s",
        open: "minimum",
      },
      reason: `the weapon's window closes at ${closed.toFixed(3)} s, not after it opens at ${opened.toFixed(3)} s`,
      fix: "name a closing instant after the opening one",
    }], closed);
  const tail: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "weapon.tail" });
  const ride: string = `weapon.${props.weapon.limb}`;
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    weapons: humanWeaponSegments(
      context.body,
      props.weapon.limb,
      opened,
      closed + tail.value,
    ).map(
      (
        weapon: IAutoMovieMotionHumanPreparedWeapon,
        i: number,
      ): IAutoMovieMotionHumanPreparedWeapon => ({
        ...weapon,
        rides: [ride],
        // The limb is one weapon of three capsules: its first carries the
        // strike's record, so a limb offers one record at most.
        ...(i === 0 && props.record !== undefined
          ? { record: props.record }
          : {}),
      }),
    ),
    modifiers: [ride],
    defaults: [tail.use],
  });
  return { success: true, value };
}
