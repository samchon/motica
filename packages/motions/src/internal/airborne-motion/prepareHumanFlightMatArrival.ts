import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineGravity,
  AutoMovieEngineMotionOscillator,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedCurve,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResolvedBone,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_CHANNEL_ORDER } from "../action-channels/HUMAN_CHANNEL_ORDER";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareAssembleHumanPosture } from "../body-kinematics/prepareAssembleHumanPosture";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { HUMAN_MATERIAL_CONTACT_NORMAL } from "../material-contact/geometry/HUMAN_MATERIAL_CONTACT_NORMAL";
import { prepareHumanMaterialContactPosture } from "../material-contact/posture/prepareHumanMaterialContactPosture";
import { prepareHumanMaterialContact } from "../material-contact/site/prepareHumanMaterialContact";
import { prepareHumanMaterialContactArrival } from "../material-contact/timing/prepareHumanMaterialContactArrival";
import { prepareReadPreparedVector } from "../prepared-track-sampling/prepareReadPreparedVector";
import { prepareHumanCurve } from "../prepared-tracks/prepareHumanCurve";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { readHumanFrameProp } from "../reference-frames/readHumanFrameProp";
import { FLIGHT_MAT_AXES } from "./FLIGHT_MAT_AXES";
import { FLIGHT_MAT_LAND_BONES } from "./FLIGHT_MAT_LAND_BONES";
import type { IFlightIncoming } from "./IFlightIncoming";
import type { IFlightMatArrival } from "./IFlightMatArrival";
import { flightMatArrivalRefusal } from "./flightMatArrivalRefusal";
import { prepareHumanFlightIncoming } from "./prepareHumanFlightIncoming";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/** Bind the first finite-face arrival to its movable receiving layer. */
export function prepareHumanFlightMatArrival(
  context: IAutoMovieMotionHumanActionContext,
  props: IFlightMatArrival,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const { body, offset }: IAutoMovieMotionHumanActionContext = context;
  const { start, through, end, clockEnd, mat, frequency, travel, land }: IFlightMatArrival = props;
  for (const [axis, value, minimum, maximum, unit, open] of [
    ["start", start, 0, clockEnd, "s", undefined],
    ["through", through, start, clockEnd, "s", "both"],
    ["end", end, through, clockEnd, "s", "minimum"],
    ["frequency", frequency, 0, null, "Hz", "minimum"],
    ["travel", travel, 0, null, "m", "minimum"],
  ] as const) {
    const admitted: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(axis, value, {
      kind: "range", minimum, maximum, unit, ...(open === undefined ? {} : { open }),
    });
    if (!admitted.success) return admitted;
  }
  if (mat.entity === undefined) return flightMatArrivalRefusal("mat", mat, "the finite face must be a named mat prop site");
  const reader: IAutoMovieMotionHumanPropReader | undefined = readHumanFrameProp(context, mat.entity);
  if (reader === undefined)
    return flightMatArrivalRefusal("mat", mat.entity, "the landing mat is absent from the scene", offset + start);
  const { prop }: IAutoMovieMotionHumanPropReader = reader;
  if (prop.fixed === true || prop.soft !== undefined || prop.motion !== undefined ||
      prop.mounted !== undefined || prop.held !== undefined || prop.worn !== undefined ||
      reader.restsThrough?.(offset + end) === false)
    return flightMatArrivalRefusal("mat", mat, "the receiving layer must be a separately movable rigid prop initially at rest", offset + start);
  const site: ReturnType<ReturnType<typeof prepareHumanMaterialContact>> =
    prepareHumanMaterialContact(reader, mat.site)(offset + start);
  if (site === undefined) return flightMatArrivalRefusal("mat", mat.site, "the mat site must provide a finite material outline", offset + start);
  const opening: ReturnType<typeof site.opening> = site.opening();
  if (!opening.success) return { ...opening, value: null };
  const face: IAutoMovieRigidTransform = opening.value.frame;
  const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    face.rotation,
    HUMAN_MATERIAL_CONTACT_NORMAL,
  );
  const upward: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("mat normal.y", normal.y, {
    kind: "range", minimum: 0, maximum: null, unit: "", open: "minimum",
  });
  if (!upward.success) return withContactWarnings(upward, opening);
  const approach: ReturnType<typeof prepareHumanBeneathObservation> = prepareHumanBeneathObservation(
    context,
  );
  const contact: ReturnType<typeof prepareHumanMaterialContactPosture> = prepareHumanMaterialContactPosture(
    body,
    site,
  );
  if (!contact.success) return withContactWarnings(contact, opening);
  const exterior: typeof contact.value = contact.value;
  const span: number = through - start;
  interface IMatContact {
    clearance: number;
    witness: IAutoMovieMotionHumanContactWindow.IMaterial;
    posture: IAutoMovieMotionHumanPosture;
    incoming?: IFlightIncoming;
  }
  function check(posture: IAutoMovieMotionHumanPosture, incoming?: IFlightIncoming): IMatContact | undefined {
    const witness: ReturnType<typeof exterior> = exterior(posture, face);
    if (witness === undefined) return undefined;
    return { clearance: witness.clearance, witness, posture, incoming };
  }
  const search: ReturnType<typeof prepareHumanMaterialContactArrival<IMatContact>> =
    prepareHumanMaterialContactArrival<IMatContact>(span);
  const measured: ReturnType<typeof search> = search(
    (elapsed: number): ReturnType<Parameters<typeof search>[0]> => {
      // Read the incoming side of the splice only if it lies in the search.
      if (elapsed === span) {
        const tail: ReturnType<typeof prepareHumanFlightIncoming> =
          prepareHumanFlightIncoming(context, through);
        return tail.success ? { ...tail, value: check(tail.value.posture, tail.value) } : tail;
      }
      const observed: ReturnType<typeof approach> = approach(start + elapsed);
      return observed.success ? { ...observed, value: check(observed.value) } : observed;
    },
  );
  if (!measured.success) return withContactWarnings(measured, opening, contact);
  const arrival: typeof measured.value = measured.value;
  if (arrival === undefined) return withContactWarnings(flightMatArrivalRefusal("mat", mat.site, "the displayed exterior has no downward arrival on the finite face", offset + through, face.position), opening, contact, measured);
  const { witness: material, incoming }: IMatContact = arrival.material;
  const time: number = arrival.time === span ? through : start + arrival.time;
  const worldPoint: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
    AutoMovieEngineVector3.add(
      face.position,
      AutoMovieEngineQuaternion.rotateVector(face.rotation, material.point),
    ),
    normal,
    material.clearance,
  );
  if (!FLIGHT_MAT_LAND_BONES[land].includes(material.bone))
    return withContactWarnings(flightMatArrivalRefusal("land", material.bone, "a different displayed body part reaches the mat first", offset + time, worldPoint), opening, contact, measured);
  const incomingRead: ReturnType<typeof prepareHumanFlightIncoming> = incoming === undefined
    ? prepareHumanFlightIncoming(context, time, arrival.material.posture)
    : { success: true, value: incoming };
  if (!incomingRead.success) return withContactWarnings(incomingRead, opening, contact, measured);
  const { motion, posture }: IFlightIncoming = incomingRead.value;
  if (motion === undefined) return withContactWarnings(flightMatArrivalRefusal("start", time, "the contact has no incoming motion interval", offset + time, worldPoint), opening, contact, measured, incomingRead);
  const bone: number = AutoMovieEngineBoneIndex[material.bone];
  const assemble: ReturnType<typeof prepareAssembleHumanPosture> = prepareAssembleHumanPosture(body);
  const resolve: ReturnType<typeof preparePoseBones> = preparePoseBones(body, [material.bone]);
  function world(shape: IAutoMovieMotionHumanPosture): IAutoMovieRigidTransform {
    const placed: IAutoMovieResolvedBone = resolve(assemble(shape).pose)[bone]!;
    return { position: placed.worldPosition, rotation: placed.worldRotation };
  }
  const local: IAutoMovieVector3 = AutoMovieEngineRigidTransform.prepareRelative(world(posture))(
    {
      position: worldPoint,
      rotation: face.rotation,
    },
  ).position;
  // Follow the same bone-local material point at each incoming key. A derivative
  // of the root alone omits the angular and articulated parts of arrival speed.
  const velocity: IAutoMovieVector3 = motion(
    (shape: IAutoMovieMotionHumanPosture): IAutoMovieVector3 => {
      const frame: IAutoMovieRigidTransform = world(shape);
      return AutoMovieEngineVector3.add(
        frame.position,
        AutoMovieEngineQuaternion.rotateVector(frame.rotation, local),
      );
    },
  );
  const speed: number = -AutoMovieEngineVector3.dot(velocity, normal);
  const descending: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("mat arrival speed", speed, {
    kind: "range", minimum: 0, maximum: null, unit: "m/s", open: "minimum",
  });
  if (!descending.success) return withContactWarnings({
    ...descending,
    errors: descending.errors.map((error: IAutoMovieMotionError): IAutoMovieMotionError => ({
      ...error, location: { ...error.location, filmTime: offset + time, point: worldPoint },
    })),
  }, opening, contact, measured, incomingRead);
  const response: ReturnType<typeof AutoMovieEngineMotionOscillator.prepareSupport> =
    AutoMovieEngineMotionOscillator.prepareSupport({
      frequency,
      speed,
      travel,
      acceleration: AutoMovieEngineGravity.STANDARD * normal.y,
    });
  function finding(source: AutoMovieEngineMotionOscillator.ISupportError): IAutoMovieMotionError {
    return toHumanMotionError({
      kind: "reach",
      axis: "mat response",
      value: source.value,
      reason: source.reason,
      fix: source.fix,
      source,
    }, offset + time, worldPoint, source.severity);
  }
  const notices: Pick<ReturnType<typeof prepareHumanFlightMatArrival>, "warnings"> =
    response.warnings === undefined ? {} : { warnings: response.warnings.map(finding) };
  if (!response.success) return withContactWarnings({
    success: false,
    value: null,
    errors: response.errors.map(finding),
    ...notices,
  }, opening, contact, measured, incomingRead);
  const { at }: AutoMovieEngineMotionOscillator.ISupportResponse = response.value;

  // Both actors use the same cubic Hermite fit of the oscillator's position
  // and velocity, as the displayed spring-bed command does for its response.
  const duration: number = end - time;
  const count: number = Math.max(
    1,
    Math.ceil(duration * Math.max(120, 16 * frequency)),
  );
  const seconds: number[] = [time];
  const coefficients: number[] = [];
  const propOrigin: IAutoMovieRigidTransform = reader.frame(offset + start);
  let left: AutoMovieEngineMotionOscillator.ISupportSample = at(0);
  for (let i: number = 1; i <= count; i++) {
    const elapsed: number = duration * i / count;
    const right: AutoMovieEngineMotionOscillator.ISupportSample = at(
      elapsed,
    );
    const current: number = i === count ? end : time + elapsed;
    const width: number = current - seconds[i - 1]!;
    const slope: number = (right.depth - left.depth) / width;
    const square: number = (3 * slope - 2 * left.speed - right.speed) / width;
    const cube: number = (left.speed + right.speed - 2 * slope) / (width * width);
    for (const axis of FLIGHT_MAT_AXES) coefficients.push(
      propOrigin.position[axis] - normal[axis] * left.depth,
      -normal[axis] * left.speed, -normal[axis] * square, -normal[axis] * cube,
    );
    seconds.push(current);
    left = right;
  }
  const position: IAutoMovieMotionHumanPreparedCurve = {
    times: seconds,
    width: 3,
    degree: 3,
    coefficients,
  };
  const compressed: (t: number) => IAutoMovieVector3 = prepareReadPreparedVector(
    position,
  );
  const worldOffset: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    posture.root,
    propOrigin.position,
  );
  const part: IAutoMovieMotionHumanContactWindow["part"] = land === "feet"
    ? material.bone.startsWith("left")
      ? "leftFoot"
      : "rightFoot"
    : land;
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: [
      {
        type: "posture",
        name: `flightMatArrival:${time}:${end}`,
        slot: 0,
        start: time,
        end,
        over: true,
        channels: HUMAN_CHANNEL_ORDER,
        driven: HUMAN_CHANNEL_ORDER,
        read: (t: number): IAutoMovieMotionHumanPosture => ({
          ...posture,
          root: AutoMovieEngineVector3.add(compressed(t), worldOffset),
        }),
      },
      {
        type: "prop",
        prop: mat.entity,
        start: time,
        end,
        position,
        rotation: prepareHumanCurve({
          type: "rotation",
          keys: [{ time, type: "stop", value: propOrigin.rotation }],
        }),
      },
    ],
    contacts: [
      {
        part,
        kind: land === "back" ? "lie" : "bear",
        start: time / clockEnd,
        end: end / clockEnd,
        support: site.support,
        material,
      },
    ],
    events: [{ name: "touchdown", time }],
    ...(land === "back" ? { ends: { kind: "lying" } } : {}),
  });
  return withContactWarnings({ success: true, value, ...notices }, opening, contact, measured, incomingRead);
}
