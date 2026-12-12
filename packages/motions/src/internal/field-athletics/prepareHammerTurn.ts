import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanHammerTurn,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";
import { AutoMovieMotionHumanGrip } from "../../authoring/AutoMovieMotionHumanGrip";
import { AutoMovieMotionHumanHand } from "../../authoring/AutoMovieMotionHumanHand";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { prepareReleaseHand } from "../throwing/prepareReleaseHand";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { SIDES } from "../reference-frames/SIDES";
import type { IHammerTurnPlan } from "./IHammerTurnPlan";
import { planHammerTurn } from "./planHammerTurn";
import { planHammerTurnHeld } from "./planHammerTurnHeld";

/** Place the heel-ball transfer, returning foot and the optional release. */
export function prepareHammerTurn(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanHammerTurn>,
): ReturnType<typeof prepareHumanSupportedAction> {
  const p: IAutoMovieMotionHumanHammerTurn = context.params;
  const planned: ReturnType<typeof planHammerTurn> = planHammerTurn(context);
  if (!planned.success) return planned;
  const { phases, support, decisive }: IHammerTurnPlan = planned.value;
  const prepared: ReturnType<typeof prepareHumanSupportedAction> = prepareHumanSupportedAction(
    context,
    phases,
    AutoMovieMotionHumanBase.support(context, support),
    (base: IAutoMovieMotionHumanPreparedPart): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> => {
      const turning: IAutoMovieMotionHumanActionContext = AutoMovieMotionHumanAuthoring.over(context, [base]);
      const hands: IAutoMovieMotionHumanAuthoring.IPartOutcome[] = p.implement === undefined
        ? SIDES.flatMap((side: AutoMovieHumanSide): IAutoMovieMotionHumanAuthoring.IPartOutcome[] => [
            AutoMovieMotionHumanHand.shape(turning, {
              phases, side, shape: "fist", start: "start", ...(p.release === true ? { end: "release" } : {}),
            }),
            ...(p.release === true ? [AutoMovieMotionHumanHand.shape(turning, {
              phases, side, shape: "flat", start: "release",
            })] : []),
          ])
        : prepareHammerCustody(turning, phases, p.implement, p.release === true);
      return AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base,
        parts: hands,
        family: "hammerTurn",
        decisive,
      });
    },
  );
  return planned.warnings === undefined ? prepared : {
    ...prepared, warnings: [...planned.warnings, ...(prepared.warnings ?? [])],
  };
}

function prepareHammerCustody(
  context: IAutoMovieMotionHumanActionContext,
  phases: IAutoMovieMotionHumanPhases<string>,
  implement: IAutoMovieMotionHumanHammerTurn.IImplement,
  release: boolean,
): IAutoMovieMotionHumanAuthoring.IPartOutcome[] {
  const held: ReturnType<typeof planHammerTurnHeld> = planHammerTurnHeld(context, phases, implement, release);
  if (!held.success) return [held];
  const { lead, grip, launch }: typeof held.value = held.value;
  const second: ReturnType<typeof AutoMovieMotionHumanGrip.on> = withContactWarnings(AutoMovieMotionHumanGrip.on(context, grip), held);
  if (!second.success) return [second];
  if (launch === undefined)
    return [second, AutoMovieMotionHumanCustody.prepareCarry(context, {
      phases, prop: implement.prop, sides: [lead], start: "start", end: "end",
    })];
  const thrown: ReturnType<typeof AutoMovieMotionHumanCustody.prepareLaunch> = AutoMovieMotionHumanCustody.prepareLaunch(
    AutoMovieMotionHumanAuthoring.over(context, [second.value]),
    launch,
  );
  if (!thrown.success) return [second, thrown];
  const speed: number = AutoMovieEngineVector3.length(thrown.value.launches[0]!.velocity);
  const admitted: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("release.speed", speed, {
    kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "m/s",
  });
  if (!admitted.success) return [second, {
    ...admitted,
    ...(thrown.warnings === undefined ? {} : { warnings: thrown.warnings }),
  }];
  return [second, ...prepareReleaseHand(context, {
    phases, side: lead, shape: "flat", start: "release",
  }, thrown)];
}
