import {
  AutoMovieEngineVector3,
  type AutoMovieEngineMotionKeyCurve,
} from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanForce,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieVector3,
} from "@automovie/interface";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { prepareHumanForceExchangeEntry } from "../force-exchange/prepareHumanForceExchangeEntry";
import { prepareHumanRootTrack } from "../prepared-tracks/prepareHumanRootTrack";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A throw's entry (tsukuri): the thrower's body moves so its fulcrum region
 * stands under the partner's region the throw turns over.
 */
export function prepareAuthoredHumanForceEntry<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanForce.IEnter<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const start: number = props.phases.time(props.start);
  const end: number = props.phases.time(props.end);
  if (end <= start)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "to",
      value: props.end,
      feasible: {
        kind: "range",
        minimum: start,
        maximum: null,
        unit: "s",
        open: "minimum",
      },
      reason: `the entry ends at ${end.toFixed(3)} s, not after it starts at ${start.toFixed(3)} s`,
      fix: "name an end instant after the start",
    }, context.offset + end);
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  const shifted: ReturnType<typeof readHumanValidation<IAutoMovieVector3>> = readHumanValidation(context, (): IAutoMovieVector3 => AutoMovieEngineVector3.add(
    entry.root,
    prepareHumanForceExchangeEntry(context, {
      partner: props.partner,
      fulcrum: props.fulcrum,
      on: props.on,
    })(entry, context.offset + start),
  ), start);
  if (!shifted.success) return shifted;
  const entered: IAutoMovieVector3 = shifted.value;
  const keys: AutoMovieEngineMotionKeyCurve.IVectorKey[] = [
    { type: "stop", time: start, value: entry.root },
    { type: "stop", time: end, value: entered },
  ];
  if (props.phases.end > end)
    keys.push({ type: "stop", time: props.phases.end, value: entered });
  const heading: ReturnType<typeof humanPostureHeading> = humanPostureHeading(entry);
  return { ...shifted, value: prepareHumanPart({
    tracks: [
      prepareHumanRootTrack({
        start,
        end: props.phases.end,
        position: keys,
        rotation: keys.map(
          ({ time }: AutoMovieEngineMotionKeyCurve.IVectorKey): AutoMovieEngineMotionKeyCurve.IRotationKey => ({
            type: "stop",
            time,
            value: heading,
          }),
        ),
      }),
    ],
  }) };
}
