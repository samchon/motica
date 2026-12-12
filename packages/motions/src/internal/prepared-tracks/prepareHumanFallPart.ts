import { AutoMovieEngineMotionKeyCurve } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionInterval,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import type { IHumanFallPath as IPrepareHumanFallHumanFallPath } from "../human-reaction/fall/prepare-human-fall/IHumanFallPath";
import type { IShape } from "./prepare-human-fall-part/IShape";
import { matchInstant } from "./prepare-human-fall-part/matchInstant";
import { preparePosition } from "./prepare-human-fall-part/preparePosition";
import { sameInstant } from "./prepare-human-fall-part/sameInstant";
import { prepareHumanCurve } from "./prepareHumanCurve";
import { prepareHumanJointTrack } from "./prepareHumanJointTrack";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { admitHumanKeyCurve } from "./admitHumanKeyCurve";
import { prepareHumanKeyReader } from "./prepareHumanKeyReader";
import type { IRotationKeyTrack } from "./i-human-key-track/IRotationKeyTrack";
import type { IVectorKeyTrack } from "./i-human-key-track/IVectorKeyTrack";

/** Place the fall and its airborne shape keys on the action clock. */
export function prepareHumanFallPart<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFlight.IFallWindow<Instant>,
  clock: IAutoMovieMotionInterval,
  entry: IAutoMovieMotionHumanPosture,
  path: IPrepareHumanFallHumanFallPath,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const { phases }: IAutoMovieMotionHumanFlight.IFallWindow<Instant> = props;
  const { start, end }: IAutoMovieMotionInterval = clock;
  const inflated: number | undefined = path.inflated === undefined
    ? undefined
    : start + path.inflated;
  const opening: ReturnType<typeof readHumanValidation<number | undefined>> = readHumanValidation(context, (): number | undefined =>
    props.open === undefined ? undefined : phases.time(props.open));
  if (!opening.success) return opening;
  const open: number | undefined = opening.value;
  const canopyOpened: number | undefined = path.landed !== false ? open
    : path.opened === undefined ? (inflated === undefined ? undefined : start + path.measure.open)
      : start + path.opened;
  if (path.landed !== false && (inflated !== undefined || open !== undefined)) {
    const matched: ReturnType<typeof matchInstant> = matchInstant(
      "open",
      open,
      inflated === undefined ? undefined : start + path.measure.open,
    );
    if (!matched.success) return matched;
  }
  const touchdown: ReturnType<typeof matchInstant> = matchInstant("end", end, start + path.measure.land);
  if (!touchdown.success) return touchdown;

  let previous: number = -Infinity;
  const shapes: IShape[] = [];
  for (const [index, key] of (props.keys ?? []).entries()) {
    const reading: ReturnType<typeof readHumanValidation<number>> = readHumanValidation(context, (): number => phases.time(key.time));
    if (!reading.success) return reading;
    const time: number = reading.value;
    if (path.landed === false && time > end) continue;
    if (time < start || time > end || time <= previous)
      return refuseHumanMotion({
        kind: "parameter",
        axis: `keys[${index}].time`,
        value: time,
        reason: "posture keys must increase strictly inside the fall window, including its endpoints",
        fix: "place the keys in order from exit to touchdown",
      });
    previous = time;
    const { lift, yaw, pitch, roll, joints }: typeof key.posture = key.posture;
    shapes.push({
      time,
      type: key.stop === true ? "stop" : "pass",
      lift: lift * context.body.measure.stature,
      heading: humanPostureHeading({ yaw: entry.yaw + yaw, pitch, roll }),
      joints: { ...entry.joints, ...joints },
    });
  }
  if (shapes[0]?.time !== start)
    shapes.unshift({ time: start, type: "stop", lift: 0, heading: humanPostureHeading(entry), joints: entry.joints });

  const curve: ReturnType<typeof admitHumanKeyCurve<AutoMovieEngineMotionKeyCurve.IPrepared>> | undefined =
    shapes.some((shape: IShape): boolean => shape.lift !== 0)
      ? admitHumanKeyCurve(
          AutoMovieEngineMotionKeyCurve.prepare(
            shapes.map(
              ({ time, type, lift }: IShape): AutoMovieEngineMotionKeyCurve.IKey => ({
                time,
                type,
                value: lift,
              }),
            ),
          ),
          context,
        )
      : undefined;
  if (curve?.success === false) return withContactWarnings(curve, opening, touchdown);
  const lift: AutoMovieEngineMotionKeyCurve.IPrepared | undefined = curve?.value;
  const times: number[] = [...new Set([
    ...shapes.map(({ time }: IShape): number => time),
    ...(canopyOpened === undefined ? [] : [canopyOpened]),
    end,
  ])];
  if (inflated !== undefined && !times.some((time: number): boolean => sameInstant(time, inflated)))
    times.push(inflated);
  times.sort((a: number, b: number): number => a - b);
  const placed: ReturnType<typeof preparePosition> = preparePosition(
    path,
    start,
    end,
    times,
    lift,
  );
  if (!placed.success && placed.value === null)
    return withContactWarnings({ ...placed, value: null }, opening, touchdown, curve);
  const position: NonNullable<typeof placed.value> = placed.value!;
  const until: number = placed.success ? end : position.times.at(-1)!;
  const bones: Set<AutoMovieHumanoidBone> = new Set();
  for (const { joints } of shapes)
    for (const bone of Object.keys(joints) as AutoMovieHumanoidBone[]) bones.add(bone);
  const rotation: IRotationKeyTrack = {
    type: "rotation",
    keys: shapes.map(({ time, type, heading }: IShape): AutoMovieEngineMotionKeyCurve.IRotationKey => ({ time, type, value: heading })),
  };
  const heading: ReturnType<typeof prepareHumanKeyReader> = prepareHumanKeyReader(rotation, context);
  const errors: IAutoMovieMotionError[] = [
    ...(placed.success ? [] : placed.errors),
    ...(heading.success ? [] : heading.errors),
  ];
  const warnings: IAutoMovieMotionError[] = [];
  const joints: ReturnType<typeof prepareHumanJointTrack>[] = [];
  for (const bone of bones) {
    const angles: IVectorKeyTrack = {
      type: "vector",
      keys: shapes.map(({ time, type, joints }: IShape): AutoMovieEngineMotionKeyCurve.IVectorKey => {
        const [x, y, z]: readonly [number, number, number] = joints[bone] ?? [0, 0, 0];
        return { time, type, value: { x, y, z } };
      }),
    };
    const read: ReturnType<typeof prepareHumanKeyReader> = prepareHumanKeyReader(angles, context);
    warnings.push(...(read.warnings ?? []));
    if (!read.success) errors.push(...read.errors);
    else joints.push(prepareHumanJointTrack({
      bone, start, end: until, blend: "replace", angles: angles.keys,
    }, read.value));
  }
  if (!heading.success || joints.length !== bones.size)
    return withContactWarnings({ success: false, value: null, errors, warnings }, opening, touchdown, curve, placed, heading);
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: [
      {
        type: "root",
        start,
        end: until,
        position,
        rotation: prepareHumanCurve(rotation, false, heading.value),
      },
      ...joints,
    ],
    events: [
      ...(canopyOpened === undefined ? [] : [{ name: "opened", time: canopyOpened }]),
      ...(inflated === undefined ? [] : [{ name: "inflated", time: inflated }]),
      ...(!placed.success || path.landed === false ? [] : [{ name: "touchdown", time: end }]),
    ].filter(({ time }: IAutoMovieMotionEvent): boolean => time <= until),
    ...(placed.success && path.landed !== false ? { ends: { kind: "airborne" } } : {}),
    flights: 1,
  });
  return withContactWarnings({ ...placed, value, warnings }, opening, touchdown, curve, placed, heading);
}
