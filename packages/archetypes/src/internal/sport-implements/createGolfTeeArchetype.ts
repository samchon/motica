import { AutoMovieEngineGeometry } from "@automovie/engine";
import type {
  IAutoMovieMesh,
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBand } from "../../core/AutoMovieArchetypeBand";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeGolfTee } from "../../sport/AutoMovieArchetypeGolfTee";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

const HEIGHT = AutoMovieArchetypeBand.metres(
  0.015,
  0.04,
  "Provisional exposed seat height for the planted practice tee",
  true,
);
const ORIGIN: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
const STEM: number = 0.0018;
const HEAD: number = 0.0055;
const SEAT: number = 0.003;
const FLARE: number = 0.003;
const LIP: number = 0.00045;
const WOOD_DENSITY: number = 600;

/** Revolve the tee's stem and shallow bearing cup from one meridian. */
export function createGolfTeeArchetype(
  params: AutoMovieArchetypeGolfTee.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<"seat", AutoMovieArchetypeGolfTee.Dimension> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw = new AutoMovieArchetypeDrawSession<AutoMovieArchetypeGolfTee.Dimension>(
    "golfTee", { height: "m", mass: "kg" }, seed, params,
    errors,
  );
  const { height } = draw.dimensions({ height: HEIGHT });
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const neck: number = height - FLARE;
  const builder = new AutoMovieArchetypeBuilder<"seat", AutoMovieArchetypeGolfTee.Dimension>({
    id: params.id, name: "golf tee", material: "wood", draw,
  });
  const body: IAutoMovieMesh = AutoMovieEngineGeometry.revolveProfile({
    segments: 16,
    profile: [
      { x: 0, y: 0 },
      { x: STEM, y: 0 },
      { x: STEM, y: neck },
      { x: HEAD, y: height + LIP },
      { x: SEAT, y: height },
      { x: 0, y: height },
    ],
  });
  // The shared revolution emits the collapsed half of each quad at a pole.
  const collapsed = new Set(AutoMovieEngineGeometry.weldedDegenerateTriangles(body));
  body.indices = body.indices!.filter((_, index) => !collapsed.has(Math.floor(index / 3)));
  builder.visualMesh("tee", body, ORIGIN, { color: "#dca96c" });
  // The two internal cylinders give the fixed prop physical bearings at the
  // turf and the centre of the cup, clear of the lip and the incoming club.
  const shoulder: number = neck + 0.0012;
  builder.rod("stem", STEM, ORIGIN, { ...ORIGIN, y: shoulder }, { opacity: 0 });
  builder.rod("cup", SEAT, { ...ORIGIN, y: shoulder }, { ...ORIGIN, y: height }, { opacity: 0 });
  builder.affordance({
    id: "seat",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright({ ...ORIGIN, y: height }),
    extent: null,
    width: 2 * SEAT,
    depth: 2 * SEAT,
  });
  const coreVolume: number = Math.PI * (STEM ** 2 * shoulder + SEAT ** 2 * (height - shoulder));
  return { success: true, value: builder.build(draw.derive("mass", WOOD_DENSITY * coreVolume)) };
}
