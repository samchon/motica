import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedCurve,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { prepareAssembleHumanPosture } from "../body-kinematics/prepareAssembleHumanPosture";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareHumanCurve } from "../prepared-tracks/prepareHumanCurve";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { readHumanFrameProp } from "../reference-frames/readHumanFrameProp";
import { flightBounceBedRefusal } from "./flightBounceBedRefusal";
import type { IHumanFlightBounceSpan as IPrepareHumanFlightBounceHumanFlightBounceSpan } from "./prepare-human-flight-bounce/IHumanFlightBounceSpan";
import { prepare as prepareHumanFlightBouncePrepare } from "./prepare-human-flight-bounce/prepare";
import { writeFlightBounceJoint } from "./writeFlightBounceJoint";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Prepare the root and its independently movable animation bed together. */
export function prepareHumanFlightBouncePart<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFlight.IBounce<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const { phases, bed }: IAutoMovieMotionHumanFlight.IBounce<Instant> = props;
  const start: number = phases.time(props.start);
  const end: number = phases.time(props.end);
  if ((bed.type !== "root" && bed.type !== "site") || bed.entity === undefined)
    return flightBounceBedRefusal("the bed must name an independent prop root or site", context.offset + start);
  const reader: IAutoMovieMotionHumanPropReader | undefined = readHumanFrameProp(context, bed.entity);
  if (reader === undefined)
    return flightBounceBedRefusal("the bed is absent from the scene", context.offset + start);
  if (
    reader.prop.fixed === true ||
    reader.prop.soft !== undefined ||
    reader.prop.motion !== undefined ||
    reader.prop.held !== undefined ||
    reader.prop.mounted !== undefined ||
    reader.prop.worn !== undefined
  ) return flightBounceBedRefusal("the bed must have a movable rigid frame", context.offset + start);
  const frame: IAutoMovieRigidTransform = reader.frame(context.offset + start);
  const site: IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> =
    bed.type === "root" ? { success: true, value: frame }
      : AutoMovieMotionHumanFrame.prepareAt(context, { target: bed })(start);
  if (!site.success) return site;
  const surface: IAutoMovieRigidTransform = site.value;
  const up: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    surface.rotation,
    { x: 0, y: 1, z: 0 },
  );
  if (up.y < Math.cos((AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE * Math.PI) / 180))
    return withContactWarnings(flightBounceBedRefusal("the bed must face upward and be level at rest", context.offset + start, surface.position), site);
  const entered: ReturnType<ReturnType<typeof prepareHumanBeneathObservation>> =
    prepareHumanBeneathObservation(context)(start);
  if (!entered.success) return withContactWarnings(entered, site);
  const entry: IAutoMovieMotionHumanPosture = entered.value;
  const { body }: IAutoMovieMotionHumanActionContext = context;
  const feet: readonly ["leftFoot", "rightFoot"] = ["leftFoot", "rightFoot"];
  const bones: IAutoMovieResolvedBones = preparePoseBones(body, feet)(
    prepareAssembleHumanPosture(body)(entry).pose,
  );
  for (const side of feet) {
    const index: number = AutoMovieEngineBoneIndex[side];
    const height: number = bones[index]!.worldPosition.y - body.rest[index]!.y;
    if (Math.abs(height - surface.position.y) > AutoMovieEngineFilmTolerance.SITE)
      return withContactWarnings(refuseHumanMotion({
        kind: "base",
        axis: "bed",
        value: height,
        reason: "both displayed feet must begin at the bed's rest height",
        fix: "stage the performer standing on the bed at start",
      }, context.offset + start, bones[index]!.worldPosition), site, entered);
  }

  const spans: IPrepareHumanFlightBounceHumanFlightBounceSpan[] = [];
  const prepared = prepareHumanFlightBouncePrepare(
    body.massModel.mass,
    props,
    (span): void => {
      spans.push(span);
    },
  );
  if (!prepared.success) return withContactWarnings(prepared, site, entered);
  const timing = prepared.value;
  const shortest: number = start + timing.duration;
  const window = end + 16 * Number.EPSILON * Math.max(1, end) < shortest
    ? refuseHumanMotion({
      kind: "parameter",
      axis: "end",
      value: end,
      feasible: { kind: "range", minimum: shortest, maximum: null, unit: "s" },
      reason: "the window ends before the final bed contact settles",
      fix: "end the window at or after the duration from bounced",
    }, context.offset + end, surface.position)
    : undefined;
  if (end <= start && window !== undefined) return withContactWarnings(window, site, entered, prepared);

  const times: number[] = [start];
  const root: number[] = [];
  const prop: number[] = [];
  let refusal = window;
  spans: for (const span of spans) {
    if (times.at(-1)! >= end) break;
    const duration: number = span.end - span.start;
    const step: number = duration / span.divisions;
    let value: number = span.at(0);
    let rate: number = span.rate(0);
    for (let i: number = 1; i <= span.divisions; ++i) {
      const relative: number = Math.min(end - start - span.start, i === span.divisions ? duration : i * step);
      const time: number = Math.min(end, start + span.start + relative);
      const width: number = time - times[times.length - 1]!;
      if (!(width > 0)) {
        refusal ??= refuseHumanMotion({
          kind: "parameter", axis: "bed contact span", value: width,
          feasible: { kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s" },
          reason: "the bed contact span has no representable positive duration",
          fix: "space the rebound cues on the film clock",
        }, context.offset + time, frame.position);
        break spans;
      }
      const next: number = span.at(relative);
      const speed: number = span.rate(relative);
      const slope: number = (next - value) / width;
      const quadratic: number = (3 * slope - 2 * rate - speed) / width;
      const cubic: number = (rate + speed - 2 * slope) / width ** 2;
      writeFlightBounceJoint(root, entry.root, value, rate, quadratic, cubic);
      if (span.contact)
        writeFlightBounceJoint(prop, frame.position, value, rate, quadratic, cubic);
      else writeFlightBounceJoint(prop, frame.position);
      times.push(time);
      value = next;
      rate = speed;
      if (time >= end) break spans;
    }
  }
  if (refusal === undefined && times[times.length - 1]! < end) {
    times.push(end);
    writeFlightBounceJoint(root, entry.root);
    writeFlightBounceJoint(prop, frame.position);
  }
  if (times.length < 2 && refusal !== undefined) return withContactWarnings(refusal, site, entered, prepared);
  const until = times.at(-1)!;
  function position(coefficients: readonly number[]): IAutoMovieMotionHumanPreparedCurve {
    return { times, width: 3, degree: 3, coefficients };
  }
  const contacts: IAutoMovieMotionHumanContactWindow[] = [];
  const support: IAutoMovieMotionHumanContactWindow.ISupport = {
    kind: "prop",
    subject: bed.entity,
    ...(bed.type === "site" ? { point: bed.site } : {}),
  };
  for (let i: number = 0; i <= timing.takeoffs.length; ++i) {
    const from = start + (i === 0 ? 0 : timing.touchdowns[i - 1]!);
    if (from > until) break;
    for (const part of feet) contacts.push({
      part,
      kind: "plant",
      support,
      start: from / phases.end,
      end: Math.min(until, i === timing.takeoffs.length ? end : start + timing.takeoffs[i]!) / phases.end,
    });
  }
  const value = prepareHumanPart({
    tracks: [
      {
        type: "root",
        start,
        end: until,
        position: position(root),
        rotation: prepareHumanCurve({
          type: "rotation",
          keys: [
            { time: start, type: "stop", value: humanPostureHeading(entry) },
          ],
        }),
      },
      {
        type: "prop",
        prop: bed.entity,
        start,
        end: until,
        position: position(prop),
        rotation: prepareHumanCurve({
          type: "rotation",
          keys: [{ time: start, type: "stop", value: frame.rotation }],
        }),
      },
    ],
    events: timing.heights.flatMap((_, i: number) => [
      { name: `takeoff${i}`, time: start + timing.takeoffs[i]! },
      { name: `apex${i}`, time: start + timing.apexes[i]! },
      { name: `touchdown${i}`, time: start + timing.touchdowns[i]! },
    ]).filter(({ time }) => time <= until),
    contacts,
    ...(refusal === undefined ? { ends: { kind: "standing" as const } } : {}),
    flights: timing.takeoffs.filter((time) => start + time < until).length,
  });
  return refusal === undefined
    ? withContactWarnings({ ...prepared, value }, site, entered)
    : withContactWarnings({ ...refusal, value }, site, entered, prepared);
}
