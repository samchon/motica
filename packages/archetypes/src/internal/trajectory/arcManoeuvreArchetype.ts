import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeManoeuvre } from "../../core/AutoMovieArchetypeManoeuvre";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { admitSpeedManoeuvre } from "./admitSpeedManoeuvre";
import { rateManoeuvre } from "./rateManoeuvre";
import { sampledManoeuvre } from "./sampledManoeuvre";

/**
 * An arc's samples, every `step` seconds and at its end, admitted against a
 * gait's speeds.
 */
export function arcManoeuvreArchetype(
  archetype: string,
  arc: AutoMovieArchetypeManoeuvre.IArc,
  range: AutoMovieArchetypeManoeuvre.ISpeedRange,
  step: number,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeTrajectory.ISample[]> {
  const rate = rateManoeuvre(archetype, arc);
  if (!rate.success) return rate;
  const speed = admitSpeedManoeuvre(
    archetype,
    "radius",
    arc.radius,
    rate.value,
    range,
    0,
  );
  if (!speed.success) return speed;
  return sampledManoeuvre(
    arc.start,
    arc.end,
    step,
    (u: number): IAutoMovieVector3 =>
      around(arc.centre, arc.radius, arc.bearing + arc.sweep * u),
    archetype,
  );
}

/**
 * A floor point at a bearing and distance from a centre.
 */
function around(
  centre: IAutoMovieVector3,
  radius: number,
  bearing: number,
): IAutoMovieVector3 {
  const b: number = bearing * AutoMovieArchetypeUnits.DEGREE;
  return {
    x: centre.x + radius * Math.sin(b),
    y: centre.y,
    z: centre.z + radius * Math.cos(b),
  };
}
