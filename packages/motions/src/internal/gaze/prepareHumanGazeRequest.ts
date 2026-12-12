import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanGaze,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import type { IHumanGazePreparation as IGaze } from "./IHumanGazePreparation";

/**
 * The gaze defaults a look with this recruit and cue uses, their uses
 * recorded: the eyes' share and the timing always; the head's shares when the
 * head may join; the trunk's yaw and its spine split when the trunk may join;
 * the lag of the head after the eyes for a cued look. A share no recruited
 * part uses is 0 and unreported.
 */
export function prepareHumanGazeRequest(
  context: IAutoMovieMotionHumanActionContext,
  recruit: IAutoMovieMotionHumanGaze.Recruit,
  cued: boolean,
): IGaze {
  function read(
    key: IAutoMovieMotionHumanDefault.INumericValue["key"],
    used: boolean,
  ): IAutoMovieMotionHumanDefault.INumbered | undefined {
    return used
      ? AutoMovieMotionHumanDefaults.number(context, { key })
      : undefined;
  }
  const head: boolean = recruit !== "eyes";
  const trunk: boolean = recruit === "auto" || recruit === "trunk";
  const eyeShare = read("gaze.eyeShare", true);
  const headShare = read("gaze.headShare", head);
  const headDown = read("gaze.headDown", head);
  const headUp = read("gaze.headUp", head);
  const trunkYaw = read("gaze.trunkYaw", trunk);
  const thoracic = read("trunk.twist.thoracic", trunk);
  const lumbar = read("trunk.twist.lumbar", trunk);
  const saccadeBase = read("gaze.saccadeBase", true);
  const saccadeRate = read("gaze.saccadeRate", true);
  const turnBase = read("gaze.turnBase", true);
  const turnRate = read("gaze.turnRate", true);
  const cuedLag = read("gaze.cuedLag", cued && head);
  return {
    shares: {
      eyes: eyeShare!.value,
      head: headShare?.value ?? 0,
      down: headDown?.value ?? 0,
      up: headUp?.value ?? 0,
      trunk: trunkYaw?.value ?? 0,
      thoracic: thoracic?.value ?? 0,
      lumbar: lumbar?.value ?? 0,
    },
    timing: {
      saccadeBase: saccadeBase!.value,
      saccadeRate: saccadeRate!.value,
      turnBase: turnBase!.value,
      turnRate: turnRate!.value,
    },
    lag: cuedLag?.value ?? 0,
    uses: [
      eyeShare,
      headShare,
      headDown,
      headUp,
      trunkYaw,
      thoracic,
      lumbar,
      saccadeBase,
      saccadeRate,
      turnBase,
      turnRate,
      cuedLag,
    ].flatMap(
      (
        numbered: IAutoMovieMotionHumanDefault.INumbered | undefined,
      ): IAutoMovieMotionHumanDefault.IUse[] =>
        numbered === undefined ? [] : [numbered.use],
    ),
  };
}
