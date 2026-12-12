import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanWeapon,
} from "@automovie/interface";

import { humanWeaponDefenceDecide } from "../weapon-defence/humanWeaponDefenceDecide";

/**
 * Whether a defence is in time, late or fails against one strike, decided
 * from the two performers' timing before any geometry.
 */
export function weaponDefend(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanWeapon.IDefend,
): ReturnType<typeof humanWeaponDefenceDecide> {
  return humanWeaponDefenceDecide(
    {
      launch: props.attack.launch,
      hit: props.attack.hit,
      telegraph: props.attack.telegraph,
      movement: props.movement,
      skill: context.skill,
      ...(props.attack.stretch === undefined
        ? {}
        : { stretch: props.attack.stretch }),
      ...(props.earliest === undefined ? {} : { earliest: props.earliest }),
    },
    context.random("defence"),
    props.forced,
    context.subject,
  );
}
