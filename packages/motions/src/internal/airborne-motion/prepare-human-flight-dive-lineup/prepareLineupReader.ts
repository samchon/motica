import {
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_CHANNEL_ORDER } from "../../action-channels/HUMAN_CHANNEL_ORDER";
import { prepareHumanPart } from "../../action-preparation/prepareHumanPart";
import { humanPostureHeading } from "../../body-kinematics/humanPostureHeading";
import { humanPostureHeadingAngles } from "../../body-kinematics/humanPostureHeadingAngles";
import { prepareHumanShapeBlend } from "../../pose-shape-blend/prepareHumanShapeBlend";
import { ZERO } from "../../reference-frames/ZERO";
import type { IHipOffset as IPrepareHumanFlightDiveLineupHipOffset } from "./IHipOffset";
import type { ILineupFlight as IPrepareHumanFlightDiveLineupLineupFlight } from "./ILineupFlight";
import type { IShapeKey as IPrepareHumanFlightDiveLineupShapeKey } from "./IShapeKey";
import type { ISpan as IPrepareHumanFlightDiveLineupSpan } from "./ISpan";
import type { PlaceLineup as PrepareHumanFlightDiveLineupPlaceLineup } from "./PlaceLineup";
import { direct as prepareHumanFlightDiveLineupDirect } from "./direct";
import { jointTravel as prepareHumanFlightDiveLineupJointTravel } from "./jointTravel";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";

/** Bind a measured flight to a preparer of dry line-up parts. */
export function prepareLineupReader(
  flight: IPrepareHumanFlightDiveLineupLineupFlight,
  hipOffset: IPrepareHumanFlightDiveLineupHipOffset["pose"],
  clear?: (span: IPrepareHumanFlightDiveLineupSpan, start: number, angular: number) => IAutoMovieResult.IFailure<null, IAutoMovieMotionError> | undefined,
  certify?: (hips: IAutoMovieVector3, time: number) => IAutoMovieResult.IFailure<null, IAutoMovieMotionError> | undefined,
): PrepareHumanFlightDiveLineupPlaceLineup {
  const { offset, release, takeoff, shape, hipsAt, entryTime, finalOffset }: IPrepareHumanFlightDiveLineupLineupFlight = flight;
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk = AutoMovieEngineMotionSampling.prepareMinimumJerk();
  return prepareLineup;

  function prepareLineup(
    end: number, keys: readonly IPrepareHumanFlightDiveLineupShapeKey[] = [], placedHips?: IAutoMovieVector3,
  ): ReturnType<PrepareHumanFlightDiveLineupPlaceLineup> {
    const ending = admitHumanNumericRange("line-up", end, {
      kind: "range", minimum: release, maximum: entryTime, unit: "s", open: "both",
    });
    if (!ending.success) return ending;
    const hips: IAutoMovieVector3 = placedHips ?? hipsAt(end);
    const certification = certify?.(hips, end);
    if (certification !== undefined) return certification;
    const lined: IAutoMovieMotionHumanPosture = {
      ...shape,
      root: AutoMovieEngineVector3.add(hips, finalOffset),
    };
    const stops: readonly IPrepareHumanFlightDiveLineupShapeKey[] = [
      { time: release, posture: takeoff },
      ...keys,
      { time: end, posture: lined },
    ];
    const spans: IPrepareHumanFlightDiveLineupSpan[] = [];
    let a: IAutoMovieMotionHumanPosture | undefined;
    let aTurn: IAutoMovieQuaternion | undefined;
    for (let i: number = 1; i < stops.length; ++i) {
      const first: IPrepareHumanFlightDiveLineupShapeKey = stops[i - 1]!;
      const next: IPrepareHumanFlightDiveLineupShapeKey = stops[i]!;
      const width = admitHumanNumericRange("shape key interval", next.time - first.time, {
        kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
      });
      if (!width.success) return decline(width, next.time);
      if (a === undefined) {
        const entered = prepareHumanFlightDiveLineupDirect(first.posture);
        if (!entered.success) return decline(entered, first.time);
        a = entered.value;
      }
      const following = prepareHumanFlightDiveLineupDirect(next.posture);
      if (!following.success) return decline(following, next.time);
      const b = following.value;
      aTurn ??= humanPostureHeading(a);
      const bTurn: IAutoMovieQuaternion = humanPostureHeading(b);
      const turn: ReturnType<typeof AutoMovieEngineQuaternion.prepareSlerp> = AutoMovieEngineQuaternion.prepareSlerp(
        aTurn,
        bTurn,
      );
      const joints: ReturnType<typeof prepareHumanShapeBlend> = prepareHumanShapeBlend(
        a.joints,
        b.joints,
      );
      const rate: number = 1 / width.value;
      const span: IPrepareHumanFlightDiveLineupSpan = {
        end: next.time,
        at: (t: number): IAutoMovieMotionHumanPosture => {
          if (t === release) return takeoff;
          if (t === end) return lined;
          const weight: number = share((t - first.time) * rate);
          const direction: IAutoMovieQuaternion = turn(weight);
          const pose: IAutoMovieMotionHumanPosture = {
            root: ZERO,
            ...humanPostureHeadingAngles(direction),
            joints: joints(weight),
            limbs: {},
          };
          return {
            ...pose,
            root: AutoMovieEngineVector3.subtract(
              hipsAt(t),
              hipOffset(pose, direction),
            ),
          };
        },
      };
      // Minimum jerk has maximum normalized slope 15/8. A marker's speed
      // combines the ballistic hip translation and angular travel times its lever.
      if (clear !== undefined) {
        const angular: number = (AutoMovieEngineQuaternion.angle(aTurn, bTurn) + prepareHumanFlightDiveLineupJointTravel(a, b)) * (15 / 8) * rate;
        const collision = clear(span, first.time, angular);
        if (collision !== undefined) return decline(collision, first.time);
      }
      spans.push(span);
      a = b;
      aTurn = bTurn;
    }
    return { success: true, value: part(end, true) };

    function decline(
      refusal: IAutoMovieResult.IFailure<null, IAutoMovieMotionError>,
      time: number,
    ): IAutoMovieResult.IFailure<IAutoMovieMotionHumanPreparedPart | null, IAutoMovieMotionError> {
      const prior = spans.at(-1);
      return {
        ...refusal,
        value: prior === undefined ? null : part(prior.end, false),
        errors: refusal.errors.map((error) => ({
          ...error, location: { filmTime: offset + time, ...error.location },
        })),
      };
    }

    function part(through: number, complete: boolean): IAutoMovieMotionHumanPreparedPart {
      const firstAfter = AutoMovieEngineKeyframeSearch.prepareFirstAfter(
        spans.length, (i: number): number => spans[i]!.end,
      );
      return prepareHumanPart({
        tracks: [{
          type: "posture",
          name: `flightDiveLineup:${release}:${through}`,
          slot: 0,
          start: release,
          end: through,
          over: true,
          channels: HUMAN_CHANNEL_ORDER,
          driven: HUMAN_CHANNEL_ORDER,
          read: (t: number): IAutoMovieMotionHumanPosture =>
            spans[Math.min(firstAfter(t), spans.length - 1)]!.at(t),
        }],
        events: complete
          ? [{ name: "takeoff", time: release }, { name: "lineup", time: through }]
          : [{ name: "takeoff", time: release }],
      });
    }
  }
}
