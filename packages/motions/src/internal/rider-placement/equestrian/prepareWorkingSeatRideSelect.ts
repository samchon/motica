import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanResolveHumanPosture,
} from "@automovie/interface";

import type { IEvaluation as IHumanArmTrajectoryModelEvaluation } from "../../arm-trajectory/human-arm-trajectory-model/IEvaluation";
import { HUMAN_ARM_TRAJECTORY_SKIN } from "../../body-kinematics/HUMAN_ARM_TRAJECTORY_SKIN";
import { HUMAN_ARM_TRAJECTORY_TOLERANCE } from "../../body-kinematics/HUMAN_ARM_TRAJECTORY_TOLERANCE";
import { prepareAssembleHumanPosture } from "../../body-kinematics/prepareAssembleHumanPosture";
import { prepareFitHumanPosture } from "../../body-kinematics/prepareFitHumanPosture";
import type { IFixedSeatWorkingPosturesFeedback } from "./IFixedSeatWorkingPosturesFeedback";
import type { IWorkingSeatRidePlanWritten } from "./IWorkingSeatRidePlanWritten";
import type { WorkingSeatRideDesign } from "./WorkingSeatRideDesign";
import { prepareFixedSeatGrounded } from "./prepareFixedSeatGrounded";

/** Select the working-seat variant for one set of raw, live goals. */
export function prepareWorkingSeatRideSelect(
  body: IAutoMovieMotionHumanBody,
  design: WorkingSeatRideDesign,
): (written: IWorkingSeatRidePlanWritten) => IWorkingSeatRidePlanWritten {
  const assemble: ReturnType<typeof prepareAssembleHumanPosture> =
    prepareAssembleHumanPosture(body);
  const fit: ReturnType<typeof prepareFitHumanPosture> =
    prepareFitHumanPosture(body, undefined, { assembled: true });
  const grounded: ReturnType<typeof prepareFixedSeatGrounded> =
    prepareFixedSeatGrounded(body);
  return (written: IWorkingSeatRidePlanWritten): IWorkingSeatRidePlanWritten => {
    const raw: IAutoMovieMotionHumanPosture = written.posture;
    const choices: ReturnType<WorkingSeatRideDesign> = design(
      raw,
      written.frame,
    );
    let feedback: IFixedSeatWorkingPosturesFeedback = { neck: false };
    let best: IAutoMovieMotionHumanPosture.IAssembled | undefined;
    let least: number = Infinity;
    for (;;) {
      const next: ReturnType<typeof choices.next> = choices.next(feedback);
      if (next.done && best === undefined) return written;
      const assembled: IAutoMovieMotionHumanPosture.IAssembled = next.done
        ? best!
        : assemble(next.value);
      const candidate: IAutoMovieMotionHumanPosture = assembled.posture;
      let violation: number = Infinity;
      let neck: boolean = false;
      const result: IAutoMovieMotionHumanResolveHumanPosture.ISeeded =
        fit(assembled, {}, {
          assess: {
            analytic: !next.done,
            inspect: (
              reading: Readonly<IHumanArmTrajectoryModelEvaluation>,
            ): void => {
              violation = reading.worst.value;
              if (reading.worst.term !== "embedded") return;
              for (const arm of reading.pairs)
                for (const pairs of arm)
                  if (pairs !== undefined)
                    for (const pair of pairs.embedded.values())
                      if (
                        (pair.bone === "head" || pair.bone === "neck") &&
                        pair.short >
                          HUMAN_ARM_TRAJECTORY_SKIN +
                            HUMAN_ARM_TRAJECTORY_TOLERANCE
                      )
                        neck = true;
            },
          },
        });
      if (
        violation <= HUMAN_ARM_TRAJECTORY_TOLERANCE &&
        grounded(candidate.limbs, result.pose)
      ) {
        return {
          posture: candidate,
          frame: written.frame,
        };
      }
      if (next.done) return written;
      if (violation < least) {
        least = violation;
        best = assembled;
      }
      feedback = { neck };
    }
  };
}
