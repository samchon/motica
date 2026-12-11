import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { AutoMovieEngineRigidTransform } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanDefaults } from "../../../authoring/AutoMovieMotionHumanDefaults";
import { prepareHumanPart } from "../../action-preparation/prepareHumanPart";
import { prepareHumanBeneathObservation } from "../../reference-frames/prepareHumanBeneathObservation";
import type { IShareHolder } from "./IShareHolder";
import type { IShareReachKey } from "./IShareReachKey";
import type { IShareRecourse } from "./IShareRecourse";
import { handTimes } from "./handTimes";
import { prepareShareLean } from "./prepareShareLean";
import { prepareShareReach } from "./prepareShareReach";

/** Adjust one common base, then admit every grip against the adjusted body. */
export function prepareShareRecourse({
  context, props, setup, bindings, hands, prepareKeys, initial,
}: IShareRecourse): IAutoMovieResult<readonly IAutoMovieMotionHumanPreparedPart[], IAutoMovieMotionError, null> {
  const defaults: IAutoMovieMotionHumanDefault.IValued | undefined =
    props.recourse === undefined
      ? AutoMovieMotionHumanDefaults.value(context, { key: "reach.recourse" })
      : undefined;
  const ladder: readonly IAutoMovieMotionHumanDefault.Recourse[] =
    props.recourse ?? (Array.isArray(defaults?.value)
      ? defaults.value as readonly IAutoMovieMotionHumanDefault.Recourse[] : []);
  if (ladder.length === 0) return initial;
  const keys: readonly IShareReachKey[] = setup.local.flatMap(
    (holder: IShareHolder, index: number): IShareReachKey[] => {
      const times: readonly number[] = handTimes(setup, holder);
      return times.map((time: number, i: number): IShareReachKey => ({
        side: holder.side,
        time,
        before: times[i - 1] ?? 0,
        after: times[i + 1] ?? props.phases.end,
        goal: {
          effector: { type: "hand", side: holder.side, surface: "wrist" },
          target: {
            type: "world",
            transform: AutoMovieEngineRigidTransform.prepareCompose(setup.at(time).frame)(
              bindings[index]!.wrist,
            ),
          },
          align: "frame",
          track: "frozen",
        },
      }));
    },
  );
  const requested: number = Number(initial.errors[0]?.axis.match(/^holders\[(\d+)\]/)?.[1]);
  const side: AutoMovieHumanSide = setup.local.find(
    (holder: IShareHolder): boolean => holder.index === requested,
  )?.side ?? setup.local[0]!.side;
  const needs: readonly IShareReachKey[] = keys.filter(
    (key: IShareReachKey): boolean => key.side === side,
  );
  for (const rung of ladder) {
    const prepared: ReturnType<typeof prepareShareReach> = rung === "lean"
      ? prepareShareLean(context, keys)
      : prepareShareReach(context, props.phases.end, needs, side, rung);
    if (!prepared.success) {
      if (prepared.errors.every(({ kind }) => kind === "reach")) continue;
      return prepared;
    }
    const body: IAutoMovieMotionHumanPreparedPart = prepared.value;
    if (body.tracks.length === 0) continue;
    const adjusted: ReturnType<typeof prepareHumanBeneathObservation> =
      prepareHumanBeneathObservation(
        AutoMovieMotionHumanAuthoring.over(context, [body]),
        props.phases.end,
      );
    const poses: ReturnType<typeof prepareKeys> = prepareKeys(adjusted);
    if (!poses.success) return withContactWarnings(poses, prepared);
    const alternative: ReturnType<typeof hands> = hands(poses.value);
    const warnings: readonly IAutoMovieMotionError[] = [...(prepared.warnings ?? []), ...(poses.warnings ?? []), ...(alternative.warnings ?? [])];
    const metadata: Pick<typeof alternative, "warnings"> = warnings.length === 0 ? {} : { warnings };
    if (!alternative.success) {
      if (alternative.errors.every(({ kind }) => kind === "reach")) continue;
      return { ...alternative, ...metadata };
    }
    const value: readonly IAutoMovieMotionHumanPreparedPart[] = [
      body,
      ...alternative.value,
      ...(defaults === undefined ? [] : [prepareHumanPart({ defaults: [defaults.use] })]),
    ];
    return { ...alternative, value, ...metadata };
  }
  return initial;
}
