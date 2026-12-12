import type {
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionInterval,
  IAutoMovieResult,
  IAutoMovieMotionTrajectory,
  IAutoMovieProjectileState,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineKeyframeSearch } from "../../math/AutoMovieEngineKeyframeSearch";
import { AutoMovieEngineQuaternion } from "../../math/AutoMovieEngineQuaternion";
import type { AutoMovieEngineMotionHop } from "../../motion/AutoMovieEngineMotionHop";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { AutoMovieEngineAir } from "../../physics/AutoMovieEngineAir";
import type { IVerticalHopStance as IPrepareVerticalHopStanceVerticalHopStance } from "../motion-stance/prepare-vertical-hop-stance/IVerticalHopStance";
import { prepareVerticalHopStance } from "../motion-stance/prepareVerticalHopStance";
import { refuseKernel } from "../motion-validation/refuseKernel";
import { GRAVITY_DOWN } from "../physical-gravity/GRAVITY_DOWN";
import { STANDARD_GRAVITY } from "../physical-gravity/STANDARD_GRAVITY";
import type { IStance } from "./IStance";

/**
 * Prepare vertical spring-mass hops from an incoming touchdown at zero.
 */
export function hopPrepare(
  props: AutoMovieEngineMotionHop.IProps,
):
  | IAutoMovieResult.ISuccess<AutoMovieEngineMotionHop.IPlan, never>
  | IKernelRefusal<AutoMovieEngineMotionHop.RefusalKind> {
  const { mass, stiffness, leg, apex, count, distance, origin, ground }: AutoMovieEngineMotionHop.IProps =
    props;
  if (mass <= 0)
    return refuseKernel("mass", "mass", mass, "give a positive mass");
  if (stiffness <= 0)
    return refuseKernel(
      "stiffness",
      "stiffness",
      stiffness,
      "give a positive stiffness",
    );
  if (leg <= 0)
    return refuseKernel(
      "leg",
      "leg",
      leg,
      "give a positive rest length",
    );
  if (apex <= 0)
    return refuseKernel("apex", "apex", apex, "give a positive rise");
  if (!Number.isSafeInteger(count) || count < 1)
    return refuseKernel(
      "count",
      "count",
      count,
      "give a positive safe integer hop count",
      { minimum: 1, maximum: Number.MAX_SAFE_INTEGER, unit: "" },
    );
  if (distance !== 0)
    return refuseKernel(
      "distance",
      "distance",
      distance,
      "set distance to zero for a vertical hop",
      { minimum: 0, maximum: 0, unit: "m" },
    );

  const g: number = STANDARD_GRAVITY;
  // Spring energy at zero length must exceed the touchdown mechanical energy.
  const collapse: number = (2 * mass * g * (leg + apex)) / (leg * leg);
  if (stiffness <= collapse)
    return refuseKernel(
      "collapse",
      "stiffness",
      stiffness,
      "raise stiffness above " + collapse + " N/m",
    );

  const stiffnessPerMass: number = stiffness / mass;
  // The quotient can overflow or underflow.
  if (stiffnessPerMass === Infinity || stiffnessPerMass <= 0)
    return refuseKernel(
      "range",
      "stiffness / mass",
      stiffnessPerMass,
      "choose a finite positive spring stiffness per unit mass",
    );
  const speed: number = Math.sqrt(2 * g * apex);
  // The takeoff speed can overflow.
  if (speed === Infinity)
    return refuseKernel("range", "apex", apex, "reduce the takeoff rise");
  const stance: IPrepareVerticalHopStanceVerticalHopStance = prepareVerticalHopStance(
    stiffnessPerMass,
    speed,
    g,
  );
  const compression: number = stance.compression;
  if (compression >= leg)
    return refuseKernel(
      "collapse",
      "compression",
      compression,
      "choose a longer leg or a stiffer spring",
    );
  const force: number = stiffness * compression;
  // The peak spring force can overflow.
  if (force === Infinity)
    return refuseKernel(
      "range",
      "force",
      force,
      "reduce the peak spring force",
    );
  const rise: number = speed / g;
  const period: number = stance.end + 2 * rise;
  const end: number = count * period;
  const groundY: number =
    ground === undefined ? origin.y : ground(origin.x, origin.z);
  const foot: IAutoMovieVector3 = { ...origin, y: groundY };
  const height: number = foot.y + leg;
  const peakHeight: number = height + apex;
  // The apex height can overflow.
  if (Math.abs(peakHeight) === Infinity)
    return refuseKernel(
      "range",
      "height",
      peakHeight,
      "give a finite apex height",
    );
  const rotation: IAutoMovieQuaternion = AutoMovieEngineQuaternion.identity();
  function frame(
    position: IAutoMovieVector3,
    velocity: IAutoMovieVector3,
    acceleration: IAutoMovieVector3,
  ): IAutoMovieMotionFrameSample {
    return {
      transform: { position, rotation: { ...rotation } },
      velocity,
      angularVelocity: { x: 0, y: 0, z: 0 },
      acceleration,
    };
  }
  function verticalFrame(
    y: number,
    vy: number,
    ay: number,
  ): IAutoMovieMotionFrameSample {
    return frame(
      { x: foot.x, y, z: foot.z },
      { x: 0, y: vy, z: 0 },
      { x: 0, y: ay, z: 0 },
    );
  }
  const inAir: (t: number) => IAutoMovieProjectileState =
    AutoMovieEngineAir.prepareProjectile({
      origin: { x: foot.x, y: height, z: foot.z },
      velocity: { x: 0, y: speed, z: 0 },
      gravity: GRAVITY_DOWN,
    });

  const spans: IStance[] = [];
  const hops: AutoMovieEngineMotionHop.IHop[] = [];
  const instants: IAutoMovieMotionTrajectory.IPlanInstant[] = [];
  for (let index: number = 0; index < count; ++index) {
    const start: number = index * period;
    const span: IAutoMovieMotionInterval = { start, end: start + stance.end };
    const peak: IAutoMovieMotionTrajectory.IPlanInstant = {
      time: span.end + rise,
      label: "apex" + (index + 1),
    };
    spans.push({ ...span, apexTime: peak.time });
    hops.push({
      stance: { ...span },
      apex: peak,
      foot: { ...foot },
      compression,
      force,
    });
    instants.push(
      { time: start, label: "touchdown" + (index + 1) },
      { time: span.end, label: "takeoff" + (index + 1) },
      peak,
    );
  }
  instants.push({ time: end, label: "touchdown" + (count + 1) });
  const firstAfter: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      count,
      (index: number): number => spans[index]!.start,
    );
  function readFrame<T>(
    t: number,
    read: (body: IAutoMovieMotionFrameSample, compressed: number) => T,
  ): T {
    if (t < 0 || t > end) return read(verticalFrame(height, 0, 0), 0);
    if (t === end) return read(verticalFrame(height, -speed, -g), 0);
    const span: IStance = spans[firstAfter(t) - 1]!;
    if (t === span.start) return read(verticalFrame(height, -speed, -g), 0);
    if (t < span.end) {
      const sinceTouchdown: number = t - span.start;
      const untilTakeoff: number = span.end - t;
      const compressed: number = stance.compressionAt(
        sinceTouchdown,
        untilTakeoff,
      );
      return read(
        verticalFrame(
          height - compressed,
          stance.velocityAt(sinceTouchdown, untilTakeoff),
          stiffnessPerMass * compressed - g,
        ),
        compressed,
      );
    }
    if (t === span.apexTime) return read(verticalFrame(peakHeight, 0, -g), 0);
    const state: IAutoMovieProjectileState = inAir(t - span.end);
    return read(
      frame(state.position, state.velocity, {
        ...GRAVITY_DOWN,
      }),
      0,
    );
  }
  function bodyOnly(
    body: IAutoMovieMotionFrameSample,
  ): IAutoMovieMotionFrameSample {
    return body;
  }
  function bodyAndLeg(
    body: IAutoMovieMotionFrameSample,
    compressed: number,
  ): AutoMovieEngineMotionHop.ISample {
    return { frame: body, leg: leg - compressed };
  }
  return {
    success: true,
    value: {
      start: 0,
      end,
      hops,
      instants,
      at: (t: number): IAutoMovieMotionFrameSample => readFrame(t, bodyOnly),
      leg: (t: number): number => {
        const span: IStance | undefined = spans[firstAfter(t) - 1];
        return span !== undefined && span.start < t && t < span.end
          ? leg - stance.compressionAt(t - span.start, span.end - t)
          : leg;
      },
      sample: (t: number): AutoMovieEngineMotionHop.ISample =>
        readFrame(t, bodyAndLeg),
    },
  };
}
