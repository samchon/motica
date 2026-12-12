import type { IAutoMovieResult } from "@automovie/interface";

import { AutoMovieEngineMath } from "../../math/AutoMovieEngineMath";
import { AutoMovieEngineMotionProfile } from "../../motion/AutoMovieEngineMotionProfile";
import type { AutoMovieEngineMotionSail } from "../../motion/AutoMovieEngineMotionSail";
import type { IAutoMovieEngineKernelError } from "../../motion/IAutoMovieEngineKernelError";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { DEG2RAD as RAD } from "../rotation/quaternion/DEG2RAD";
import { refused } from "./refused";
import { sailSteady } from "./sailSteady";
import { wrap } from "./wrap";

/**
 * Plans a tack or a jibe from one heading to another.
 */
export function sailTurn(
  props: AutoMovieEngineMotionSail.ITurn,
):
  | IAutoMovieResult.ISuccess<AutoMovieEngineMotionSail.ITurnPlan, never>
  | IAutoMovieResult.IFailure<null, IAutoMovieEngineKernelError<AutoMovieEngineMotionProfile.ProfileRefusal>>
  | IKernelRefusal<AutoMovieEngineMotionSail.RefusalKind> {
  const { before, heading, start, rate, acceleration } = props;
  if (rate <= 0) return refused("size", "rate", rate);
  if (acceleration <= 0) return refused("size", "acceleration", acceleration);
  const first = sailSteady(before);
  if (!first.success) return first;
  const last = sailSteady({ ...before, heading });
  if (!last.success) return last;
  const from = before.heading;
  const travel = wrap(heading - from);
  if (before.wind.x === 0 && before.wind.z === 0)
    return refused("luff", "heading", heading);
  const downwind = Math.atan2(before.wind.x, before.wind.z) / RAD;
  const stern = wrap(downwind - from);
  const bow = wrap(downwind + 180 - from);
  const through = (delta: number): boolean =>
    travel !== 0 && delta / travel > 0 && delta / travel < 1;
  if (!through(stern) && !through(bow))
    return refused("luff", "heading", heading);
  const jibe = through(stern);
  const fraction = (jibe ? stern : bow) / travel;
  const prepared: ReturnType<typeof AutoMovieEngineMotionProfile.prepare> = AutoMovieEngineMotionProfile.prepare({
    type: "trapezoid",
    from: 0,
    to: 1,
    start,
    rate: rate / Math.abs(travel),
    acceleration: acceleration / Math.abs(travel),
  });
  if (!prepared.success) return prepared;
  const plan: typeof prepared.value = prepared.value;
  const crossing = AutoMovieEngineMath.bracketedRoot(
    (t) => plan.at(t).value - fraction,
    start,
    plan.end,
    1e-9,
  );
  const peakRate = Math.min(rate, Math.sqrt(acceleration * Math.abs(travel)));
  const addedHeel =
    Math.atan(
      (Math.max(first.value.speed, last.value.speed) *
        peakRate *
        RAD *
        before.hull.depth) /
        (9.81 * before.hull.metacentre),
    ) / RAD;
  if (
    addedHeel +
      Math.max(Math.abs(first.value.heel), Math.abs(last.value.heel)) >
    before.hull.vanishing
  )
    return refused("capsize", "rate", rate);
  const speedChange = last.value.speed - first.value.speed;
  const { x: windX, y: windY, z: windZ } = before.wind;
  const forceChange = {
    x: last.value.force.x - first.value.force.x,
    z: last.value.force.z - first.value.force.z,
  };
  return {
    success: true,
    value: {
      type: jibe ? "jibe" : "tack",
      crossing,
      end: plan.end,
      at(t) {
        const progress = plan.at(t).value;
        const entering = t < crossing;
        const side = entering ? first.value : last.value;
        const weight = entering
          ? 1 - progress / fraction
          : (progress - fraction) / (1 - fraction);
        const heading = from + travel * progress;
        const speed = first.value.speed + speedChange * progress;
        const leeway = side.leeway * weight;
        const drift = speed * Math.tan(leeway * RAD);
        const sin = Math.sin(heading * RAD);
        const cos = Math.cos(heading * RAD);
        return {
          heading,
          speed,
          heel: side.heel * weight,
          boom: side.boom * weight,
          leeway,
          tack: side.tack,
          force: jibe
            ? {
                x: first.value.force.x + forceChange.x * progress,
                y: 0,
                z: first.value.force.z + forceChange.z * progress,
              }
            : { x: side.force.x * weight, y: 0, z: side.force.z * weight },
          apparent: {
            x: windX - speed * sin - drift * cos,
            y: windY,
            z: windZ - speed * cos + drift * sin,
          },
        };
      },
    },
  };
}
