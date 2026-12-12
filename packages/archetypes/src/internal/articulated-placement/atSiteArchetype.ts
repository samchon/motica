import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieArchetypeError,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** Resolves a normalized contact position within the current affordance. */
export function atSiteArchetype(
  archetype: string,
  affordance: IAutoMovieAffordance,
  u: number = 0.5,
  v: number = 0.5,
): AutoMovieArchetype.IAdmission<IAutoMovieTransform> {
  const errors: IAutoMovieArchetypeError[] = [];
  for (const [name, value] of Object.entries({ u, v }))
    if (value < 0 || value > 1)
      errors.push(createArchetypeError({
        kind: "site",
        archetype,
        axis: `${affordance.id}.${name}`,
        value,
        feasible: { kind: "range", minimum: 0, maximum: 1, unit: "" },
        reason: `site coordinate ${name} of "${affordance.id}" is ${value}`,
        fix: "give a site coordinate from 0 to 1",
      }));
  if (errors.length !== 0) return refusedArchetypeConstruction(errors);
  return { success: true, value: frameAtSite(affordance, u, v) };
}

/** Projects admitted coordinates into the current contact's frame. */
function frameAtSite(
  affordance: IAutoMovieAffordance,
  u: number,
  v: number,
): IAutoMovieTransform {
  const frame: IAutoMovieTransform = affordance.frame;
  function offset(local: IAutoMovieVector3): IAutoMovieTransform {
    return {
      translation: AutoMovieArchetypeFrame.point(frame, local),
      rotation: { ...frame.rotation },
      scale: { ...frame.scale },
    };
  }
  const length: number = affordance.length ?? 0;
  const width: number = affordance.width ?? 0;
  const depth: number = affordance.depth ?? 0;
  const kind: IAutoMovieAffordance["kind"] = affordance.kind;
  if (
    kind === "handle" ||
    kind === "bar" ||
    kind === "ledge" ||
    kind === "rein"
  )
    return offset({ x: (u - 0.5) * length, y: 0, z: 0 });
  if (kind === "seat")
    return offset({ x: (u - 0.5) * width, y: 0, z: -v * depth });
  if (kind === "surface" || kind === "pedal" || kind === "stirrup")
    return offset({ x: (u - 0.5) * width, y: 0, z: (v - 0.5) * depth });
  if (kind === "aperture")
    return offset({
      x: (u - 0.5) * width,
      y: v * (affordance.height ?? 0),
      z: 0,
    });
  if (kind === "crank")
    return offset({ x: affordance.radius ?? 0, y: 0, z: 0 });
  if (kind !== "wheel") return offset({ x: 0, y: 0, z: 0 });

  // A rim site: turn the frame to the rim point, then lay a bar frame there, +X the tangent in the turning sense (the turned -Z) and +Y the turned +X out from the centre.
  const turned: IAutoMovieTransform = {
    translation: frame.translation,
    rotation: AutoMovieEngineQuaternion.multiply(
      frame.rotation,
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(360 * u),
    ),
    scale: frame.scale,
  };
  return AutoMovieArchetypeFrame.facing(
    AutoMovieArchetypeFrame.point(turned, {
      x: affordance.radius ?? 0,
      y: 0,
      z: 0,
    }),
    AutoMovieArchetypeFrame.axis(turned, "x"),
    AutoMovieEngineVector3.scale(AutoMovieArchetypeFrame.axis(turned, "z"), -1),
  );
}
