import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import type { AutoMovieMotionHumanWeapon } from "../../authoring/AutoMovieMotionHumanWeapon";
import { humanSwordCut } from "../staged-motion/partner-sequences/humanSwordCut";
import { humanSwordGuardGuard } from "../staged-motion/partner-sequences/humanSwordGuardGuard";
import { humanSwordParryParry } from "../staged-motion/partner-sequences/humanSwordParryParry";
import { humanSwordTakenTaken } from "../staged-motion/partner-sequences/humanSwordTakenTaken";
import { humanSwordThrustThrust } from "../staged-motion/partner-sequences/humanSwordThrustThrust";
import { HUMAN_BLADE_BIND } from "../staged-motion/partner-sequences/presets/HUMAN_BLADE_BIND";
import { stageBladeFootwork } from "../staged-motion/partner-sequences/stageBladeFootwork";
import { prepareBlade } from "./prepareBlade";

/**
 * Prepare a staged blade beat with its original clock, held prop and cues.
 * The selected beat's preparation supplies the posture and contact windows.
 */
export function weaponStageBlade(
  context: IAutoMovieMotionHumanActionContext,
  staging: AutoMovieMotionHumanWeapon.StagedBlade,
): ReturnType<typeof prepareBlade> {
  switch (staging.type) {
    case "stageBladeFootwork":
      return prepareBlade(context, stageBladeFootwork, staging.params);
    case "enGarde":
      return prepareBlade(context, humanSwordGuardGuard, {
        ...staging.params,
        guard: "middle",
      });
    case "guard":
      return prepareBlade(context, humanSwordGuardGuard, staging.params);
    case "cut":
      return prepareBlade(context, humanSwordCut, {
        ...staging.params,
        from: staging.params.from ?? "above",
      });
    case "lunge":
      return prepareBlade(context, humanSwordThrustThrust, {
        ...staging.params,
        advance: "lunge",
      });
    case "parry":
      return prepareBlade(context, humanSwordParryParry, staging.params);
    case "bind":
      return prepareBlade(context, humanSwordParryParry, {
        ...staging.params,
        ...HUMAN_BLADE_BIND,
      });
    case "riposte":
      return prepareBlade(context, humanSwordThrustThrust, staging.params);
    case "taken":
      return prepareBlade(context, humanSwordTakenTaken, staging.params);
  }
}
