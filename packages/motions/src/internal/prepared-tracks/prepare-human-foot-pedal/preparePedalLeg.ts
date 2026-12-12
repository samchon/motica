import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import type { IHumanLimbKey } from "../IHumanLimbKey";
import type { IFittedHumanLimbKey } from "../prepare-fit-human-limb-key/IFittedHumanLimbKey";
import { groupHumanKeyIndices } from "../groupHumanKeyIndices";
import { prepareFitHumanLimbKey } from "../prepareFitHumanLimbKey";
import { prepareHumanCurve } from "../prepareHumanCurve";
import { radiansHumanCurve } from "../radiansHumanCurve";
import type { IFittedKey } from "./IFittedKey";
import type { ITimePlacement } from "./ITimePlacement";
import { pedalReach } from "./pedalReach";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";

/** Fit each distinct rocker placement once, then give its curves action seconds. */
export function preparePedalLeg(
  context: IAutoMovieMotionHumanActionContext,
  side: IAutoMovieMotionHumanFoot.IPedal["side"],
  site: string,
  times: readonly ITimePlacement[],
): IAutoMovieResult<IAutoMovieMotionHumanPreparedLimb, IAutoMovieMotionError, null> {
  const { body, entry } = context;
  const limb = `${side}Leg` as const;
  const bendBone = `${side}LowerLeg` as const;
  const bend: IAutoMovieVector3 =
    preparePoseBones(body, [bendBone])(entry.pose)[
      AutoMovieEngineBoneIndex[bendBone]
    ]!.worldPosition;
  const fit: ReturnType<typeof prepareFitHumanLimbKey> = prepareFitHumanLimbKey(
    {
      body,
      limb,
      command: "AutoMovieMotionHumanFoot.pedal",
      ...(context.work === undefined ? {} : { work: context.work }),
    },
    [{}],
  );
  const placements: ReadonlyMap<IAutoMovieMotionHumanFoot.IPlacement, readonly number[]> =
    groupHumanKeyIndices(times.map(
      (key: ITimePlacement): IAutoMovieMotionHumanFoot.IPlacement => key.placement,
    ));
  const warnings: IAutoMovieMotionError[] = [];
  const keys: IFittedKey[] = [];
  for (const [placement, indices] of placements) {
    const index: number = indices[0]!;
    const { type, time }: ITimePlacement = times[index]!;
    const { ankle, rotation }: IAutoMovieMotionHumanFoot.IPlacement = placement;
    const key: IHumanLimbKey = {
      type, time, pose: entry.pose,
      goal: { point: ankle, rotation, bend, reach: "exact" },
    };
    const tried: ReturnType<typeof fit> = fit(key, index);
    warnings.push(...(tried.warnings ?? []));
    if (!tried.success)
      return {
        ...tried,
        errors: tried.errors.map((error: IAutoMovieMotionError): IAutoMovieMotionError =>
          error.kind === "reach" ? toHumanMotionError(
            { ...pedalReach(site, error.reason), source: error },
            context.offset + time,
            error.location?.point ?? ankle,
          ) : error,
        ),
        ...(warnings.length === 0 ? {} : { warnings }),
      };
    const seed: IFittedHumanLimbKey = tried.value;
    for (const i of indices)
      keys[i] = {
        type: times[i]!.type, time: times[i]!.time, ankle, rotation,
        swivel: seed.swivel, twist: seed.twist ?? 0,
      };
  }
  const value: IAutoMovieMotionHumanPreparedLimb = {
    type: "limb",
    limb,
    start: times[0]!.time,
    end: times.at(-1)!.time,
    position: prepareHumanCurve({
      type: "vector",
      keys: keys.map(({ type, time, ankle }: IFittedKey) => ({
        type,
        time,
        value: ankle,
      })),
    }),
    rotation: prepareHumanCurve({
      type: "rotation",
      keys: keys.map(({ type, time, rotation }: IFittedKey) => ({
        type,
        time,
        value: rotation,
      })),
    }),
    swivel: radiansHumanCurve(
      prepareHumanCurve({
        type: "scalar",
        angle: true,
        keys: keys.map(({ type, time, swivel }: IFittedKey) => ({
          type,
          time,
          value: swivel,
        })),
      }),
    ),
    twist: radiansHumanCurve(
      prepareHumanCurve({
        type: "scalar",
        keys: keys.map(({ type, time, twist }: IFittedKey) => ({
          type,
          time,
          value: twist,
        })),
      }),
    ),
  };
  return { success: true, value, ...(warnings.length === 0 ? {} : { warnings }) };
}
