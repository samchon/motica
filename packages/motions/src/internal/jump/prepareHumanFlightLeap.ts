import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedPosture,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import {
  humanPostureHeadingAngles,
} from "../body-kinematics/humanPostureHeadingAngles";
import {
  prepareResolveHumanPosture,
} from "../body-kinematics/prepareResolveHumanPosture";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { prepareHumanLegGoal } from "../limb-chain-placement/prepareHumanLegGoal";
import { prepareHumanShapeBlend } from "../pose-shape-blend/prepareHumanShapeBlend";
import type { ISeatedLeap } from "./ISeatedLeap";
import { prepareFlightLandingPart } from "./prepareFlightLandingPart";
import { prepareSeatedLeap } from "./prepareSeatedLeap";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/** Prepare the carried release, ballistic flight and two-foot landing. */
export function prepareHumanFlightLeap<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFlight.ILeap<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const { phases, seat, push }: IAutoMovieMotionHumanFlight.ILeap<Instant> = props;
  const start: number = phases.time(props.start);
  const time: number = phases.time(props.time);
  const end: number = phases.time(props.end);
  for (const [axis, value, minimum, open] of [
    ["start", start, 0, undefined],
    ["time", time, start, "minimum"],
    ["end", end, time, "minimum"],
  ] as const) {
    const admitted = admitHumanNumericRange(axis, value, {
      kind: "range", minimum, maximum: phases.end, unit: "s",
      ...(open === undefined ? {} : { open }),
    });
    if (!admitted.success) return admitted;
  }
  const measured = prepareSeatedLeap(context, {
    seat,
    time: start,
    ...(push === undefined ? {} : { push }),
  });
  if (!measured.success) return measured;
  const leap: ISeatedLeap = measured.value;
  const expected: number = start + leap.measure.duration;
  if (Math.abs(time - expected) > 16 * Number.EPSILON * Math.max(1, time, expected))
    return withContactWarnings(refuseHumanMotion({
      kind: "parameter", axis: "time", value: time,
      feasible: { kind: "range", minimum: expected, maximum: expected, unit: "s" },
      reason: "the touchdown cue does not match the measured floor crossing",
      fix: "add the seconds from measureLeap to the release cue",
    }, context.offset + time), measured);
  const { body }: IAutoMovieMotionHumanActionContext = context;
  const { entry, geometry, approach }: ISeatedLeap = leap;
  const arrived: ReturnType<ISeatedLeap["flight"]> = leap.flight(
    leap.measure.duration,
  );
  const feet: Parameters<typeof prepareFlightLandingPart>[1]["feet"] = {
    left: {
      ...geometry.feet.left,
      ankle: AutoMovieEngineVector3.add(
        geometry.feet.left.ankle,
        leap.measure.landing,
      ),
      height: 0,
    },
    right: {
      ...geometry.feet.right,
      ankle: AutoMovieEngineVector3.add(
        geometry.feet.right.ankle,
        leap.measure.landing,
      ),
      height: 0,
    },
  };
  const posture: IAutoMovieMotionHumanPosture = {
    ...approach,
    root: arrived.position,
  };
  const left: ReturnType<typeof prepareHumanLegGoal> = prepareHumanLegGoal(
    body,
    "left",
    feet.left,
    true,
  );
  const right: ReturnType<typeof prepareHumanLegGoal> = prepareHumanLegGoal(
    body,
    "right",
    feet.right,
    true,
  );
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(body);
  const fitted: IAutoMovieResult<IAutoMoviePose, IAutoMovieMotionError, null> =
    readHumanValidation(context, (): IAutoMoviePose =>
      resolve({
        ...posture,
        limbs: { leftLeg: left(posture), rightLeg: right(posture) },
      }).pose,
      time,
    );
  if (!fitted.success) return withContactWarnings(fitted, measured);
  const joints: IAutoMovieMotionHumanPosture["joints"] = {
    ...posture.joints,
  };
  for (const joint of fitted.value.joints)
    joints[joint.bone] = [joint.flexion ?? 0, joint.abduction ?? 0, joint.twist ?? 0];
  const landing = prepareFlightLandingPart(
    context,
    {
      start: time,
      end,
      clockEnd: phases.end,
      posture: { ...posture, joints },
      speed: -arrived.velocity.y,
      feet,
    },
  );
  const into = landing.value;
  const rotation: (weight: number) => IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareSlerp(
    humanPostureHeading(entry),
    humanPostureHeading(posture),
  );
  const blend: ReturnType<typeof prepareHumanShapeBlend> = prepareHumanShapeBlend(
    entry.joints,
    joints,
  );
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk = AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const rate: number = 1 / leap.measure.duration;
  const channels: IAutoMovieMotionHumanPreparedPosture["channels"] = [
    "root",
    "trunk",
    "leftLeg",
    "rightLeg",
  ];
  const held: IAutoMovieMotionHumanPreparedPosture[] = [];
  const contacts: IAutoMovieMotionHumanContactWindow[] = [];
  if (leap.carry !== undefined && leap.carry.start < start) {
    held.push({
      type: "posture",
      name: `leapSeat:${leap.carry.start}:${start}`,
      slot: 0,
      start: leap.carry.start,
      end: start,
      over: false,
      channels: ["root"],
      driven: ["root"],
      read: leap.carry.read,
    });
    contacts.push({
      part: "seat",
      kind: "seat",
      start: leap.carry.start / phases.end,
      end: start / phases.end,
      support: leap.carry.support,
    });
  }
  const value = prepareHumanPart({
    tracks: [
      ...held,
      {
        type: "posture",
        name: `flightLeap:${start}:${time}`,
        slot: 0,
        start,
        end: time,
        over: true,
        channels,
        driven: channels,
        read: (t: number): IAutoMovieMotionHumanPosture => {
          const elapsed: number = t - start;
          const weight: number = share(elapsed * rate);
          return {
            ...humanPostureHeadingAngles(rotation(weight)),
            root: leap.flight(elapsed).position,
            joints: blend(weight),
            limbs: {},
          };
        },
      },
      ...(into?.tracks ?? []),
    ],
    contacts: [...contacts, ...(into?.contacts ?? [])],
    events: [{ name: "left", time: start }, ...(into?.events ?? [])],
    ends: { kind: landing.success ? "standing" : "airborne" },
    flights: 1,
  });
  return withContactWarnings({ ...landing, value }, measured, fitted);
}
