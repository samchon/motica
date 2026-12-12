import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import type { AutoMovieEngineMotionKeyCurve } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanForce,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareHumanPathError } from "../action-preparation/prepareHumanPathError";
import type { IHumanForceExchangeAnswer } from "../force-exchange/IHumanForceExchangeAnswer";
import type { IHumanForceExchangeThrow } from "../force-exchange/IHumanForceExchangeThrow";
import { prepareHumanForceExchangeAnswer } from "../force-exchange/prepareHumanForceExchangeAnswer";
import { prepareHumanForceExchangeThrown } from "../force-exchange/prepareHumanForceExchangeThrown";
import type { IHumanPathKey } from "../prepared-tracks/IHumanPathKey";
import { placeHumanKeys } from "../prepared-tracks/placeHumanKeys";
import { prepareHumanJointTrack } from "../prepared-tracks/prepareHumanJointTrack";
import { prepareHumanRootTrack } from "../prepared-tracks/prepareHumanRootTrack";
import { prepareKeyHumanPath } from "../prepared-tracks/prepareKeyHumanPath";
import { prepareAuthoredHumanForcePath } from "./prepareAuthoredHumanForcePath";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A drawn body turned over the thrower's fulcrum and thrown: from the break
 * of the answer that began at `from`, the body, rigid in the pose it was
 * drawn to, turns about the thrower's region placed at the break from the
 * momentum the pull left, leaves it where its centre comes level with it,
 * and flies, its centre on the parabola from the release and its orientation
 * from the kept angular momentum, until its lowest joint reaches the floor.
 */
export function prepareAuthoredHumanForcePivot<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanForce.IPivot<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const start: number = props.phases.time(props.start);
  const end: number = props.phases.end;
  const answer: ReturnType<typeof prepareHumanForceExchangeAnswer> =
    prepareHumanForceExchangeAnswer(
    context,
    start,
    "drawn",
    );
  if (!answer.success) return answer;
  const answered: IHumanForceExchangeAnswer = answer.value;
  const flight: ReturnType<typeof prepareHumanForceExchangeThrown> = prepareHumanForceExchangeThrown(
    context,
    answered,
    props,
    start,
  );
  const flightWarnings: readonly IAutoMovieMotionError[] = [...(answer.warnings ?? []), ...(flight.warnings ?? [])];
  if (flight.value === null) return { ...noHumanMotionValue(flight), ...(flightWarnings.length === 0 ? {} : { warnings: flightWarnings }) };
  const thrown: IHumanForceExchangeThrow = flight.value;
  const broken: number = start + answered.broken;
  const land: number = broken + thrown.end;
  // Phases sized on `response` sum the same seconds in another order, so a
  // landing within rounding of their end is in them.
  if (flight.success && land > end + 1e-9 * Math.max(1, end))
    return refuseHumanMotion({
      kind: "parameter",
      axis: "phases",
      value: end,
      feasible: {
        kind: "range",
        minimum: land,
        maximum: null,
        unit: "s",
      },
      reason: `the thrown body lands at ${land.toFixed(3)} s, after the phases end at ${end.toFixed(3)} s`,
      fix: "size the phases on `AutoMovieMotionHumanForce.response` with the fulcrum",
    }, context.offset + end);
  // The rigid body is the throw's alone: its joints hold the shape it was
  // drawn to, and its root follows the turn and the flight, keyed at the
  // break, the release, the landing and the end and as closely between as
  // the film's refinement needs.
  const path: (t: number) => IAutoMovieRigidTransform = prepareAuthoredHumanForcePath(
    thrown,
    broken,
  );
  const through: number = flight.success ? end : Math.min(land, end);
  const fitted: ReturnType<typeof placeHumanKeys> = placeHumanKeys({
      times: [broken, Math.min(through, broken + thrown.release), Math.min(through, land), through].filter(
        (time: number, i: number, times: readonly number[]): boolean =>
          i === 0 || time > times[i - 1]!,
      ),
      error: prepareHumanPathError(path),
  });
  const errors: IAutoMovieMotionError[] = [
    ...(flight.success ? [] : flight.errors),
    ...(fitted.success ? [] : fitted.errors),
  ];
  const warnings: IAutoMovieMotionError[] = [...flightWarnings, ...(fitted.warnings ?? [])];
  const notices: Pick<typeof fitted, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (fitted.value === null) return { success: false, value: null, errors, ...notices };
  const keys: readonly IHumanPathKey[] = prepareKeyHumanPath(path)(fitted.value);
  const preparedEnd: number = keys.at(-1)!.time;
  const release: number = broken + thrown.release;
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: [
      prepareHumanRootTrack({
        start: broken,
        end: preparedEnd,
        position: keys.map(
          (key: IHumanPathKey): AutoMovieEngineMotionKeyCurve.IVectorKey => ({
            type: key.type,
            time: key.time,
            value: key.point,
          }),
        ),
        rotation: keys.map(
          (key: IHumanPathKey): AutoMovieEngineMotionKeyCurve.IRotationKey => ({
            type: key.type,
            time: key.time,
            value: key.rotation,
          }),
        ),
      }),
      ...(
        Object.entries(thrown.posture(0).joints) as [
          AutoMovieHumanoidBone,
          readonly [number, number, number],
        ][]
      ).map(
        ([bone, angles]: [
          AutoMovieHumanoidBone,
          readonly [number, number, number],
        ]): IAutoMovieMotionHumanPreparedJoint =>
          prepareHumanJointTrack({
            start: broken,
            end: preparedEnd,
            bone,
            blend: "replace",
            angles: [
              {
                type: "stop",
                time: broken,
                value: { x: angles[0], y: angles[1], z: angles[2] },
              },
            ],
          }),
      ),
    ],
    contacts: [
      {
        part: "back",
        kind: "bear",
        region: props.on ?? "abdomen",
        start: broken / end,
        end: Math.min(release, preparedEnd) / end,
        support: { kind: "person", subject: props.by, region: props.fulcrum },
      },
    ],
    events: [
      ...(release <= preparedEnd ? [{ name: "release", time: release }] : []),
      ...(flight.success && fitted.success ? [{ name: "land", time: land }] : []),
    ],
  });
  return flight.success && fitted.success
    ? { success: true, value, ...notices }
    : { success: false, value, errors, ...notices };
}
