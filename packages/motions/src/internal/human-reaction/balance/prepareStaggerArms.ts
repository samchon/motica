import { AutoMovieEngineMotionSampling } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanArmAngles,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
} from "@automovie/interface";

import {
  prepareHumanArmAnglesAngles,
} from "../../arm-placement/prepareHumanArmAnglesAngles";
import { prepareHumanArmJointCarry } from "../../arm-trajectory/prepareHumanArmJointCarry";
import { STAGGER_ARM_ABDUCTION } from "./stagger-bounds/STAGGER_ARM_ABDUCTION";
import { STAGGER_ARM_ONSET } from "./stagger-bounds/STAGGER_ARM_ONSET";
import type { IStaggerRecovery } from "./stagger-recover/IStaggerRecovery";

/**
 * Prepare a stagger's arms over the whole stagger.
 *
 * Both arms abduct from the entry's angles by `staggerBounds.ABDUCTION`, from
 * `staggerBounds.ONSET` after the push to the first step's landing
 * (Weerdesteyn, Laing and Robinovitch 2008, Exp Brain Res 186:571). They come
 * down on a minimum-jerk share from the last landing to the stagger's end.
 * Each arm is let out further where it would pass into the body.
 *
 * @param body The body.
 * @param entry The entry state the arms abduct from.
 * @param recovery The recovery whose first and last landings time the arms.
 * @param duration The stagger's seconds.
 * @param carried The plan's let-out reader, degrees by side; none before the
 *   plan has read it.
 * @returns The arms' primitive over the whole stagger.
 */
export function prepareStaggerArms(
  body: IAutoMovieMotionHumanBody,
  entry: IAutoMovieMotionHumanEntryState,
  recovery: IStaggerRecovery,
  duration: number,
): (
  carried: ((t: number) => readonly number[]) | undefined,
) => IAutoMovieMotionHumanPrimitive {
  const swing: number = recovery.steps[0]!.land;
  const held: Record<
    AutoMovieHumanSide,
    IAutoMovieMotionHumanArmAngles.IAngles
  > = {
    left: prepareHumanArmAnglesAngles("left")(entry.pose),
    right: prepareHumanArmAnglesAngles("right")(entry.pose),
  };
  const onset: number = STAGGER_ARM_ONSET.seconds;
  const end: number = recovery.steps.at(-1)!.land;
  const rising: number = swing - onset;
  const lowering: number = duration - end;
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const carry: ReturnType<typeof prepareHumanArmJointCarry> =
    prepareHumanArmJointCarry(body);
  function raised(t: number): number {
    const rise: number = share(Math.min(1, Math.max(0, (t - onset) / rising)));
    const fall: number = share(Math.min(1, Math.max(0, (t - end) / lowering)));
    return STAGGER_ARM_ABDUCTION * Math.max(0, rise - fall);
  }
  return (
    carried: ((t: number) => readonly number[]) | undefined,
  ): IAutoMovieMotionHumanPrimitive => {
    function prepareCarriage(): (t: number) => readonly number[] {
      if (carried !== undefined) return carried;
      const none: readonly number[] = [0, 0];
      return (): readonly number[] => none;
    }
    const carriage: (t: number) => readonly number[] = prepareCarriage();
    return {
      channels: ["leftArm", "rightArm"],
      start: 0,
      end: duration,
      write: (
        posture: IAutoMovieMotionHumanPosture,
        t: number,
      ): IAutoMovieMotionHumanPosture => {
        const more: number = raised(t);
        const letOut: readonly number[] = carriage(t);
        function abducted(
          arm: IAutoMovieMotionHumanArmAngles.IAngles,
          added: number,
        ): IAutoMovieMotionHumanArmAngles.IAngles {
          return {
            ...arm,
            upper: [
              arm.upper[0],
              arm.upper[1] + more + added,
              arm.upper[2],
            ],
          };
        }
        return carry(
          posture,
          {
            left: abducted(held.left, letOut[0]!),
            right: abducted(held.right, letOut[1]!),
          },
          0,
        );
      },
    };
  };
}
