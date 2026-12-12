import type {
  IAutoMovieMotionFrameSample,
  IAutoMovieResult,
  IAutoMovieMotionTrajectory,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineKeyframeSearch } from "../../math/AutoMovieEngineKeyframeSearch";
import { AutoMovieEngineQuaternion as Q } from "../../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineVector3 as V } from "../../math/AutoMovieEngineVector3";
import { AutoMovieEngineEnvelope as Envelope } from "../../motion/AutoMovieEngineEnvelope";
import type { AutoMovieEngineMotionRotorcraft as Rotorcraft } from "../../motion/AutoMovieEngineMotionRotorcraft";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import type { IPreparedCubic as IBakeMotionPathPreparedCubic } from "../motion-path/bake-motion-path/IPreparedCubic";
import { prepareCubic as bakeMotionPathPrepareCubic } from "../motion-path/bake-motion-path/prepareCubic";
import type { IPathCubic as ICatmullRomSegmentPathCubic } from "../motion-path/catmull-rom-segment/IPathCubic";
import { refuseKernel } from "../motion-validation/refuseKernel";
import type { IRotorcraftAutorotationSpan } from "./IRotorcraftAutorotationSpan";
import { ROTORCRAFT_AUTOROTATION_LABELS } from "./ROTORCRAFT_AUTOROTATION_LABELS";

/** Prepare the displayed body and one unwrapped blade channel by cue time. */
export function prepareRotorcraftAutorotation(
  props: Rotorcraft.IAutorotation,
):
  | IAutoMovieResult.ISuccess<Rotorcraft.IPlan, never>
  | IKernelRefusal<Rotorcraft.RefusalKind> {
  const [flare, cushion, touchdown] = props.keys;
  const start: number = props.time;
  const end: number = touchdown.time;
  const flareHeight: number = props.ground + props.flare;
  if (props.flare <= 0 || flare.position.y !== flareHeight || props.position.y <= flareHeight)
    return refuseKernel(
      "height",
      "keys[0].position.y",
      flare.position.y,
      "Place the flare cue on the positive flare marker below entry.",
    );
  if (cushion.position.y <= props.ground || cushion.position.y >= flareHeight)
    return refuseKernel(
      "height",
      "keys[1].position.y",
      cushion.position.y,
      "Place the cushion cue between the flare marker and ground.",
    );
  if (touchdown.position.y !== props.ground)
    return refuseKernel(
      "height",
      "keys[2].position.y",
      touchdown.position.y,
      "Place touchdown at the shot's ground height.",
      { minimum: props.ground, maximum: props.ground, unit: "m" },
    );
  const sink: number = -touchdown.velocity.y;
  if (sink < 0 || sink > props.sink)
    return refuseKernel(
      "sink",
      "keys[2].velocity.y",
      touchdown.velocity.y,
      "Keep the touchdown velocity within the shot's downward arrival range.",
      { minimum: -props.sink, maximum: 0, unit: "m/s" },
    );

  const yaw: number = props.heading % 360;
  const heading: IAutoMovieQuaternion = Q.prepareAxisAngle({ x: 0, y: 1, z: 0 })(
    yaw,
  );
  const right: IAutoMovieVector3 = Q.rotateVector(heading, {
    x: 1,
    y: 0,
    z: 0,
  });
  const localPitch: (degrees: number) => IAutoMovieQuaternion =
    Q.prepareAxisAngle({ x: 1, y: 0, z: 0 });
  const rotationAt = (pitch: number): IAutoMovieQuaternion =>
    Q.multiply(heading, localPitch(pitch));
  const smooth: (u: number) => number = Envelope.prepareSmoother();
  const degrees: number = (props.spin === "clockwise" ? -180 : 180) / Math.PI;
  const keys: Rotorcraft.IAutorotationKey[] = [
    props,
    flare,
    cushion,
    touchdown,
  ].map((key: Rotorcraft.IAutorotationKey): Rotorcraft.IAutorotationKey => ({
    time: key.time,
    position: V.copy(key.position),
    velocity: V.copy(key.velocity),
    pitch: key.pitch,
    speed: key.speed,
  }));
  const instants: IAutoMovieMotionTrajectory.IPlanInstant[] = [];
  const spans: IRotorcraftAutorotationSpan[] = [];
  let total: number = 0;
  let tilt: number = 0;

  for (const [index, key] of keys.entries()) {
    const path: string = index === 0 ? "" : `keys[${index - 1}].`;
    instants.push({
      label: ROTORCRAFT_AUTOROTATION_LABELS[index]!,
      time: key.time,
    });
    if (key.speed < 0)
      return refuseKernel(
        "rotors",
        `${path}speed`,
        key.speed,
        "Give a nonnegative displayed rotor speed.",
        { minimum: 0, unit: "rad/s" },
      );
    if (!(Math.abs(key.pitch) <= 180))
      return refuseKernel(
        "tilt",
        `${path}pitch`,
        key.pitch,
        "Give a pitch in the shot's signed angle range.",
        { minimum: -180, maximum: 180, unit: "degrees" },
      );
    tilt = Math.max(tilt, Math.abs(key.pitch));

    const from: Rotorcraft.IAutorotationKey | undefined = keys[index - 1];
    if (from === undefined) continue;
    const duration: number = key.time - from.time;
    const inverse: number = 1 / duration;
    const inverseSquared: number = inverse * inverse;
    // The cue interval and its inverse square can overflow.
    if (duration <= 0 || duration === Infinity || inverseSquared === Infinity)
      return refuseKernel(
        "waypoints",
        `${path}time`,
        key.time,
        "Give an increasing cue time with a resolvable interval.",
      );
    // The velocity is quadratic. Its three Bernstein controls must all
    // point down or be zero, which certifies the whole vertical interval.
    const slope: number = (key.position.y - from.position.y) / duration;
    const middle: number = 3 * slope - from.velocity.y - key.velocity.y;
    const fastestRise: number = Math.max(
      from.velocity.y,
      middle,
      key.velocity.y,
    );
    if (fastestRise > 0)
      return refuseKernel(
        "waypoints",
        `${path}velocity.y`,
        key.velocity.y,
        "Keep the vertical rate controls nonpositive between these cues.",
      );

    const coefficients: ICatmullRomSegmentPathCubic = {
      x: axis("x"),
      y: axis("y"),
      z: axis("z"),
    };
    if (Object.values(coefficients).some((axis: readonly number[]): boolean => {
      const [a, b, c, d]: number[] = axis.map(Math.abs);
      // The coefficient magnitudes and their scaled derivatives can overflow.
      return (
        a! + b! + c! + d! === Infinity ||
        (b! + 2 * c! + 3 * d!) * inverse === Infinity ||
        (2 * c! + 6 * d!) * inverseSquared === Infinity
      );
    }))
      return refuseKernel(
        "waypoints",
        `${path}time`,
        key.time,
        "Use cue positions, velocities and times with bounded derivatives.",
      );
    const body: IBakeMotionPathPreparedCubic = bakeMotionPathPrepareCubic(
      coefficients,
    );
    const pitch: (u: number) => number = Envelope.prepareLerp(
      from.pitch,
      key.pitch,
    );
    const pitchRate: IAutoMovieVector3 = V.scale(
      right,
      (30 * (key.pitch - from.pitch) * Q.DEG2RAD) * inverse,
    );
    const interpolateSpeed: (u: number) => number =
      Envelope.prepareLerp(from.speed, key.speed);
    const offset: number = total;
    total += (duration * (from.speed / 2 + key.speed / 2)) * degrees;
    // The accumulated blade travel can overflow.
    if (total === Infinity)
      return refuseKernel(
        "rotors",
        `${path}speed`,
        key.speed,
        "Keep the accumulated blade travel representable.",
      );
    const share = (t: number): number => (t - from.time) / duration;
    spans.push({
      frame: (t: number): IAutoMovieMotionFrameSample => {
        const u: number = share(t);
        const endpoint: Rotorcraft.IAutorotationKey | undefined =
          t === from.time ? from : t === key.time ? key : undefined;
        const eased: number = smooth(u);
        return {
          transform: {
            position: endpoint === undefined ? body.point(u) : V.copy(endpoint.position),
            rotation: rotationAt(pitch(eased)),
          },
          velocity: endpoint === undefined ? V.scale(body.first(u), inverse) : V.copy(endpoint.velocity),
          angularVelocity: V.scale(pitchRate, (u * (1 - u)) ** 2),
          acceleration: V.scale(body.second(u), inverseSquared),
        };
      },
      speed: (t: number): number => interpolateSpeed(share(t)),
      turn: (t: number): number =>
        offset +
        ((t - from.time) * (from.speed / 2 + interpolateSpeed(share(t)) / 2)) *
          degrees,
    });

    function axis(name: keyof IAutoMovieVector3): readonly number[] {
      // The power basis of Godot's glTF Hermite segment (MIT).
      // godotengine/godot 7c97c297793c, modules/gltf/gltf_document.cpp:4721.
      const a: number = from!.position[name];
      const delta: number = key.position[name] - a;
      const m: number = from!.velocity[name] * duration;
      const n: number = key.velocity[name] * duration;
      return [a, m, 3 * delta - 2 * m - n, m + n - 2 * delta];
    }
  }

  const locate: (t: number) => number = AutoMovieEngineKeyframeSearch.prepareSegment(
    keys.length,
    (index: number): number => keys[index]!.time,
    "next",
  );
  const spanAt = (t: number): IRotorcraftAutorotationSpan => spans[locate(t)]!;
  const holdEntry: () => IAutoMovieMotionFrameSample = prepareHold(keys[0]!);
  const holdTouchdown: () => IAutoMovieMotionFrameSample = prepareHold(
    keys[3]!,
  );
  const finalTurn: number = total;
  return {
    success: true,
    value: {
      start,
      end,
      instants,
      tilt,
      at: (t: number): IAutoMovieMotionFrameSample => {
        if (t < start) return holdEntry();
        if (t > end) return holdTouchdown();
        return spanAt(t).frame(t);
      },
      rotors: (t: number): number[] => [
        t < start || t > end ? 0 : spanAt(t).speed(t),
      ],
      turns: (t: number): number[] => {
        if (t <= start) return [0];
        if (t >= end) return [finalTurn];
        return [spanAt(t).turn(t)];
      },
    },
  };

  function prepareHold(key: Rotorcraft.IAutorotationKey): () => IAutoMovieMotionFrameSample {
    const rotation: IAutoMovieQuaternion = rotationAt(key.pitch);
    return (): IAutoMovieMotionFrameSample => ({
      transform: { position: V.copy(key.position), rotation: Q.copy(rotation) },
      velocity: V.create(),
      angularVelocity: V.create(),
      acceleration: V.create(),
    });
  }
}
