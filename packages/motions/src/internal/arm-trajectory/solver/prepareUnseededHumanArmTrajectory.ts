import type { IAutoMovieMotionError, IAutoMovieMotionHumanArmClearance, IAutoMovieResult } from "@automovie/interface";

import { prepareDecodeHumanArm } from "../../arm-placement/prepareDecodeHumanArm";
import type { IHolds } from "../clearance/human-arm-seed/IHolds";
import { prepareHolds } from "../clearance/human-arm-seed/prepareHolds";
import type { IAdmittedHumanArmTrajectory } from "./IAdmittedHumanArmTrajectory";
import { prepareLaidHumanArmTrajectory } from "./prepareLaidHumanArmTrajectory";

/** Fit the constrained stations and lay the free intervals between them. */
export function prepareUnseededHumanArmTrajectory(
  prepared: Parameters<typeof prepareLaidHumanArmTrajectory>[0],
  proposed: readonly (readonly (readonly number[])[])[] | undefined,
): IAutoMovieResult<IAdmittedHumanArmTrajectory, IAutoMovieMotionError, null> {
  const { problem, context }: typeof prepared = prepared;
  const solved: ReturnType<ReturnType<typeof prepareHolds>> = prepareHolds(problem, context)(proposed);
  if (!solved.success) return solved;
  const pinned: IHolds = solved.value;
  const held = context.setups.map((setup, a) => {
    const decode: ReturnType<typeof prepareDecodeHumanArm> =
      prepareDecodeHumanArm(setup);
    return context.times.map(
      (_time: number, k: number): IAutoMovieMotionHumanArmClearance.IArm | undefined => {
        const pose: number[][] | undefined = pinned[k];
        return pose === undefined ? undefined : decode(pose[a]!);
      },
    );
  });
  return { ...solved, value: prepareLaidHumanArmTrajectory(prepared, held, 1, undefined) };
}
