import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { AutoMovieEngineMotionKeyCurve } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareCloseHumanGrip } from "../grasp-target/prepareCloseHumanGrip";
import { defaulted } from "../grip/defaulted";
import { HumanHandShape } from "../hand-kinematics/presets/HumanHandShape";
import { humanInfluenceKeys } from "../motion-influence/humanInfluenceKeys";
import { prepareHumanJointTrack } from "../prepared-tracks/prepareHumanJointTrack";
import type { DigitAngles } from "./DigitAngles";
import type { ISolids } from "./ISolids";
import { aperturePeak } from "./aperturePeak";
import { digitBones } from "./digitBones";
import { prepareSolidsAt } from "./prepareSolidsAt";
import { prepareWristAt } from "./prepareWristAt";
import { vector } from "./vector";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Closes the hand's digits on a site at an instant, holds them, and opens
 * them again: on a prop, on another performer, or on the performer's own
 * body.
 */
export function handClose<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanHand.IClose<Instant>,
  approach: (IAutoMovieMotionHumanHand.IAperture) | undefined,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const closure: IAutoMovieMotionHumanDefault.INumbered = defaulted(
    context,
    "grip.closure",
  );
  const opening: IAutoMovieMotionHumanDefault.INumbered = defaulted(
    context,
    "grip.open",
  );
  const closed: number = props.phases.time(props.start);
  const opened: number =
    props.end === undefined ? props.phases.end : props.phases.time(props.end);
  const start: number = Math.max(0, closed - closure.value);
  // A declared aperture opens the hand from its instant to its shape before
  // the closure, the path a grip's own approach takes.
  if (approach === undefined && props.open !== undefined) {
    const opensAt: number = props.phases.time(props.open.start);
    if (!(opensAt < closed))
      return refuseHumanMotion({
        kind: "parameter",
        axis: "open.from",
        value: opensAt,
        feasible: { kind: "range", minimum: 0, maximum: closed, unit: "s", open: "maximum" },
        reason: `the hand would start opening at ${opensAt.toFixed(3)} s, not before it closes at ${closed.toFixed(3)} s`,
        fix: "open the hand at an instant before the one it closes at",
      }, context.offset + closed);
  }
  const preshape: IAutoMovieMotionHumanDefault.INumbered | undefined =
    approach === undefined && props.open !== undefined
      ? defaulted(context, "grip.preshapePeak")
      : undefined;
  const aperture: IAutoMovieMotionHumanHand.IAperture | undefined =
    approach ??
    (props.open === undefined
      ? undefined
      : {
          start: props.phases.time(props.open.start),
          peakRatio: preshape!.value,
          joints: HumanHandShape(props.side, props.open.shape ?? "flat"),
        });
  const end: number =
    props.end === undefined
      ? props.phases.end
      : Math.min(props.phases.end, opened + opening.value);
  const fitted: ReturnType<typeof prepareSolidsAt> = prepareSolidsAt(
    context,
    props.target,
    props.side,
    closed,
  );
  if (!fitted.success) return fitted;
  const solids: ISolids = fitted.value;
  const entry: IAutoMovieMotionHumanPosture["joints"] =
    context.entry.posture.joints;
  const bones: readonly AutoMovieHumanoidBone[] = digitBones(props.side);
  const entered: IAutoMovieMotionHumanPosture["joints"] = {};
  for (const bone of bones)
    if (entry[bone] !== undefined) entered[bone] = entry[bone]!;
  const wrist: ReturnType<ReturnType<typeof prepareWristAt>> = solids.wrist === undefined
    ? prepareWristAt(context, props.side)(closed)
    : { success: true, value: solids.wrist };
  if (!wrist.success) return withContactWarnings(wrist, fitted);
  context.work?.({
    kind: "fit",
    operation: "closeHumanGrip",
    command: "AutoMovieMotionHumanHand.close",
  });
  const solved: IAutoMovieMotionHumanPosture["joints"] =
    prepareCloseHumanGrip(
      context.body,
      props.side,
      props.grip ?? solids.grip,
    )(
      wrist.value,
      solids.colliders,
      entered,
    ).joints;
  const target: IAutoMovieMotionHumanPosture["joints"] = {};
  for (const bone of bones)
    if (solved[bone] !== undefined) target[bone] = solved[bone]!;
  const timed: ReturnType<typeof aperturePeak> | undefined =
    aperture === undefined
      ? undefined
      : aperturePeak(aperture, entry, target, closed, closure.value, context.offset + closed);
  const warnings: readonly IAutoMovieMotionError[] = [...(fitted.warnings ?? []), ...(wrist.warnings ?? []), ...(timed?.warnings ?? [])];
  const metadata: Pick<typeof fitted, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (timed?.success === false) return { ...timed, ...metadata };
  const peak: number | undefined = timed?.value;
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: (Object.keys(target) as AutoMovieHumanoidBone[]).map(
      (bone: AutoMovieHumanoidBone): IAutoMovieMotionHumanPreparedJoint => {
        const held: DigitAngles = target[bone]!;
        const keys: AutoMovieEngineMotionKeyCurve.IVectorKey[] =
          aperture === undefined || peak === undefined
            ? [{ type: "stop", time: start, value: vector(held) }]
            : [
                {
                  type: "stop",
                  time: aperture.start,
                  value: vector(entry[bone] ?? [0, 0, 0]),
                },
                {
                  type: "stop",
                  time: peak,
                  value: vector(
                    aperture.joints[bone] ?? entry[bone] ?? [0, 0, 0],
                  ),
                },
                { type: "stop", time: closed, value: vector(held) },
                ...(end > closed
                  ? [
                      {
                        type: "stop" as const,
                        time: end,
                        value: vector(held),
                      },
                    ]
                  : []),
              ];
        return prepareHumanJointTrack({
          ...humanInfluenceKeys(
            aperture === undefined
              ? {
                  start: start,
                  end: end,
                  rise: closed - start,
                  fall: end - Math.min(opened, end),
                  peak: 1,
                }
              : {
                  start: aperture.start,
                  end: end,
                  rise: 0,
                  fall: end - Math.min(opened, end),
                  peak: 1,
                },
          ),
          bone,
          blend: "replace",
          angles: keys,
        });
      },
    ),
    events: [
      { name: "gripClosed", time: closed },
      ...(props.end === undefined
        ? []
        : [{ name: "gripOpen", time: opened }]),
    ],
    defaults: [
      closure.use,
      opening.use,
      ...(preshape === undefined ? [] : [preshape.use]),
    ],
  });
  return { success: true, value, ...metadata };
}
