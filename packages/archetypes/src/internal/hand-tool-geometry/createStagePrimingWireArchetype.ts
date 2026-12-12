import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeStagePrimingWire } from "../../props/AutoMovieArchetypeStagePrimingWire";
import type { IHandToolDrawParams } from "./IHandToolDrawParams";

import { PRIMING_WIRE } from "./PRIMING_WIRE";
import { prepareHandToolDraw } from "./prepareHandToolDraw";

/** Inert priming-wire display prop with a ring pinch and a tip locator. */
export function createStagePrimingWireArchetype(
  params: Pick<IHandToolDrawParams, "id" | "length" | "mass"> = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStagePrimingWire.Affordance,
  AutoMovieArchetypeStagePrimingWire.Dimension
> {
  const admitted = prepareHandToolDraw<"primingWire", AutoMovieArchetypeStagePrimingWire.Affordance>(
    "primingWire",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const length: number = d.length;

  // The ring a finger and thumb pinch, then the stem to its point.
  const wire: number = PRIMING_WIRE.wire;
  const ring: number = PRIMING_WIRE.ring;
  builder.rod(
    "ring",
    ring / 2,
    AutoMovieEngineVector3.create(-wire / 2, ring / 2, 0),
    AutoMovieEngineVector3.create(wire / 2, ring / 2, 0),
    {
      color: "#4a4d52",
      surface: "steel",
    },
  );
  builder.rod(
    "stem",
    wire / 2,
    AutoMovieEngineVector3.create(0, ring, 0),
    AutoMovieEngineVector3.create(0, length, 0),
    {
      color: "#4a4d52",
      surface: "steel",
    },
  );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "half",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, ring / 2, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: "precision",
    aperture: wire,
    length: ring,
  });
  builder.affordance({
    id: "face",
    kind: "surface",
    direction: "along",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, length, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass, { rests: "steel" }) };
}
