import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeThrowingCircle } from "../../sport/AutoMovieArchetypeThrowingCircle";
import { THROWING_CIRCLE_BANDS } from "./THROWING_CIRCLE_BANDS";
import { THROWING_CIRCLE_LINE } from "./THROWING_CIRCLE_LINE";
import { THROWING_CIRCLE_SIDES } from "./THROWING_CIRCLE_SIDES";
import { THROWING_CIRCLE_UNITS } from "./THROWING_CIRCLE_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/**
 * A field event's throwing place: a throwing circle for the shot, the discus or
 * the hammer, or the end of the javelin's runway with its arc.
 */
export function createThrowingCircleArchetype(
  params: AutoMovieArchetypeThrowingCircle.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeThrowingCircle.Affordance,
  AutoMovieArchetypeThrowingCircle.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeThrowingCircle.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeThrowingCircle.Dimension>(
      "throwingCircle",
      THROWING_CIRCLE_UNITS,
      seed,
      params,
      errors,
    );
  const event: AutoMovieArchetypeThrowingCircle.Event = params.event;
  if (!Object.hasOwn(THROWING_CIRCLE_BANDS, event))
    return refuseArchetypeVariant(draw.archetype, "event", event, THROWING_CIRCLE_BANDS);
  const d: Partial<
    Record<AutoMovieArchetypeThrowingCircle.Dimension, number>
  > = draw.dimensions(THROWING_CIRCLE_BANDS[event], THROWING_CIRCLE_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeThrowingCircle.Affordance,
    AutoMovieArchetypeThrowingCircle.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "stone",
    id: params.id,
    name: `${event} throwing ${event === "javelin" ? "runway" : "circle"}`,
    draw,
  });
  if (event === "javelin") {
    const width: number = d.width!;
    const radius: number = d.radius!;
    builder.box(
      "runway",
      AutoMovieEngineVector3.create(width, THROWING_CIRCLE_LINE, 4 * width),
      AutoMovieEngineVector3.create(0, THROWING_CIRCLE_LINE / 2, -2 * width),
      { color: "#b5553a" },
    );
    builder.affordance({
      id: "arc",
      kind: "surface",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(0, 0, 0),
      ),
      extent: null,
      width,
      depth: radius,
    });
    return { success: true, value: builder.build(d.mass!) };
  }
  const diameter: number = d.diameter!;
  const disc: IAutoMovieVector3[] = [];
  for (let k: number = 0; k < THROWING_CIRCLE_SIDES; ++k) {
    const angle: number = (2 * Math.PI * k) / THROWING_CIRCLE_SIDES;
    const x: number = (diameter / 2) * Math.cos(angle);
    const z: number = (diameter / 2) * Math.sin(angle);
    disc.push(
      AutoMovieEngineVector3.create(x, 0, z),
      AutoMovieEngineVector3.create(x, THROWING_CIRCLE_LINE, z),
    );
  }
  builder.convex("circle", disc, undefined, { color: "#9a9ea3" });
  builder.affordance({
    id: "circle",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, 0),
    ),
    extent: null,
    width: diameter,
    depth: diameter,
  });
  return { success: true, value: builder.build(d.mass!) };
}
