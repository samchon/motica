import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeCraftTool } from "../../props/AutoMovieArchetypeCraftTool";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { CRAFT_TOOL_SIZES } from "./CRAFT_TOOL_SIZES";

/**
 * A slender hand tool worked by its tip: an artist's paintbrush, a conductor's
 * baton, a sewing needle or a knitting needle.
 *
 * The tool runs along `+Z` from its butt at the origin to its tip at its
 * length. `grip` is where the hand holds it, a power grip round a baton's bulb
 * at the butt, a precision grip elsewhere; `tip` is its working point, a
 * brush's bristles, a baton's point, a needle's point, touching over the rod's
 * end of the shaft's radius (`radius`); `stitch` is the flat just behind a
 * knitting needle's tip where a stitch sits, the surface the other needle's tip
 * enters, facing `+Y`.
 *
 * @param params The kind and the optional scene id.
 * @returns The tool and its contacts in metres, or a finding for an unknown kind.
 */
export function createCraftTool(
  params: AutoMovieArchetypeCraftTool.IParams,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeCraftTool.Affordance,
  AutoMovieArchetypeCraftTool.Dimension
> {
  const kind: AutoMovieArchetypeCraftTool.Kind = params.kind;
  if (!Object.hasOwn(CRAFT_TOOL_SIZES, kind))
    return refuseArchetypeVariant("craftTool", "kind", kind, CRAFT_TOOL_SIZES);
  const size: AutoMovieArchetypeCraftTool.ISize = CRAFT_TOOL_SIZES[kind];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeCraftTool.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "craftTool",
      { length: "m", radius: "m", mass: "kg" },
      undefined,
    );
  draw.derive("length", size.length);
  draw.derive("radius", size.radius);
  draw.derive("mass", size.mass);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeCraftTool.Affordance,
    AutoMovieArchetypeCraftTool.Dimension
  > = new AutoMovieArchetypeBuilder({
    id: params.id ?? kind,
    name: kind,
    material: kind === "needle" ? "steel" : "wood",
    draw,
  });
  builder.rod(
    "shaft",
    size.radius,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, 0, size.length),
  );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, size.grip / 2),
      AutoMovieEngineVector3.create(0, -1, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
    grip: kind === "baton" ? "power" : "precision",
    aperture: 2 * size.radius,
    length: size.grip,
  });
  // The rod ends square at its tip, so the working point touches over the
  // rod's own end: a disc of the shaft's radius.
  builder.affordance({
    id: "tip",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, size.length),
    ),
    extent: null,
    radius: size.radius,
  });
  if (kind === "knittingNeedle")
    builder.affordance({
      id: "stitch",
      kind: "surface",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(0, size.radius, size.length - 0.02),
      ),
      extent: null,
      width: 0.01,
      depth: 0.03,
    });
  return { success: true, value: builder.build(size.mass) };
}
