import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFloorStretch,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanPose } from "../../authoring/AutoMovieMotionHumanPose";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/** Keep the supine support while the partner raises the straight leg through two authored angles. */
export function preparePnfHamstring(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanFloorStretch.IPnf>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const lying: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["lying"]);
  if (!lying.success) return lying;
  if (!context.entry.supports.some(({ part }: (typeof context.entry.supports)[number]): boolean => part === "back"))
    return refuseHumanMotion({
      kind: "base", axis: "base", value: context.entry.base,
      reason: "the contract-relax stretch starts with the back supported",
      fix: "lie supine before raising the stretched leg",
    });
  const { side, initial, relaxed, raise, acquire, contract, deepen, hold, release }: typeof context.params = context.params;
  for (const [axis, value] of Object.entries({ initial, relaxed, raise, acquire, contract, deepen, hold, release })) {
    const amount: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(axis, value, {
      kind: "range", minimum: axis === "relaxed" ? initial : 0, maximum: null, open: "minimum",
      unit: axis === "initial" || axis === "relaxed" ? "deg" : "s",
    });
    if (!amount.success) return amount;
  }
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string>> = AutoMovieMotionHumanPhases.sequenceResult<string>(context, {
    phases: [
      { name: "raise", length: raise, fixed: true },
      { name: "reachEnd1", length: acquire, fixed: true },
      { name: "contract", length: contract, fixed: true },
      { name: "relax", length: deepen, fixed: true },
      { name: "reachEnd2", length: hold, fixed: true },
      { name: "release", length: release, fixed: true },
    ],
  });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<string> = clock.value;
  const { posture }: typeof context.entry = context.entry;
  function leg(angle: number): IAutoMovieMotionHumanPosture {
    return {
      ...posture,
      joints: { ...posture.joints, [`${side}UpperLeg`]: [angle, 0, 0], [`${side}LowerLeg`]: [0, 0, 0] },
    };
  }
  const isometric: IAutoMovieMotionHumanPosture = leg(initial);
  const final: IAutoMovieMotionHumanPosture = leg(relaxed);
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.lie(context, { phases }),
    parts: [AutoMovieMotionHumanPose.keysResult(context, {
      phases,
      channels: [`${side}Leg`],
      keys: [
        { time: "start", posture },
        { time: "reachEnd1", posture: isometric, stop: true },
        { time: "relax", posture: isometric, stop: true },
        { time: "reachEnd2", posture: final, stop: true },
        { time: "release", posture: final, stop: true },
        { time: "end", posture },
      ],
    })],
    decisive: "reachEnd2",
  }), clock);
}
