import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError, IAutoMovieGeometryError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeRacket } from "../../sport/AutoMovieArchetypeRacket";
import type { IRacketMaterial } from "./IRacketMaterial";
import { RACKET_BANDS } from "./RACKET_BANDS";
import { RACKET_HEAD_COLORS } from "./RACKET_HEAD_COLORS";
import { RACKET_NAMES } from "./RACKET_NAMES";
import { RACKET_PADEL_RIM_SEGMENTS } from "./RACKET_PADEL_RIM_SEGMENTS";
import { RACKET_THICKNESS } from "./RACKET_THICKNESS";
import { RACKET_UNITS } from "./RACKET_UNITS";
import { buildTennisRacketHead } from "./buildTennisRacketHead";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** A tennis, badminton, squash or padel racket, or a table tennis bat. */
export function createRacketArchetype(
  params: AutoMovieArchetypeRacket.IParams,
  seed?: number,
): AutoMovieArchetypeRacket.IResult {
  const errors: IAutoMovieArchetypeError[] = [];
  const warnings: IAutoMovieGeometryError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeRacket.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeRacket.Dimension>(
      "racket",
      RACKET_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeRacket.Kind = params.kind;
  if (!Object.hasOwn(RACKET_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, RACKET_BANDS);
  const d: Record<AutoMovieArchetypeRacket.Dimension, number> =
    draw.dimensions(RACKET_BANDS[kind]);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeRacket.Affordance,
    AutoMovieArchetypeRacket.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: kind === "tableTennis" ? "wood" : "plastic",
    id: params.id,
    name: RACKET_NAMES[kind],
    draw,
  });
  const thick: number = RACKET_THICKNESS[kind];
  const base: number = d.length - d.headLength;
  builder.rod(
    "handle",
    d.gripDiameter / 2,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, d.handleLength, 0),
    {
      color: "#2c2f33",
    },
  );
  if (base > d.handleLength)
    builder.rod(
      "throat",
      thick / 2,
      AutoMovieEngineVector3.create(0, d.handleLength, 0),
      AutoMovieEngineVector3.create(0, base, 0),
      {
        color: "#8a8d91",
        opacity: kind === "tennis" ? 0 : undefined,
      },
    );
  const head: ReturnType<typeof AutoMovieEngineVector3.create> =
    AutoMovieEngineVector3.create(0, base + d.headLength / 2, 0);
  const material: IRacketMaterial = {
    color: RACKET_HEAD_COLORS[kind],
    density: 0.3,
  };
  if (kind === "padel") {
    const contour: ReturnType<typeof AutoMovieEngineVector3.create>[] = [];
    for (let i: number = 0; i < RACKET_PADEL_RIM_SEGMENTS; ++i) {
      const angle: number = (2 * Math.PI * i) / RACKET_PADEL_RIM_SEGMENTS;
      const x: number = (Math.cos(angle) * d.headWidth) / 2;
      const y: number = (Math.sin(angle) * d.headLength) / 2;
      contour.push(
        AutoMovieEngineVector3.create(x, y, -thick / 2),
        AutoMovieEngineVector3.create(x, y, thick / 2),
      );
    }
    builder.convex("head", contour, head, material);
  } else if (kind === "tennis") {
    builder.box(
      "head",
      AutoMovieEngineVector3.create(d.headWidth, d.headLength, thick),
      head,
      {
        ...material,
        opacity: 0,
      },
    );
    const shaped = buildTennisRacketHead(
        d.headWidth,
        d.headLength,
        thick,
        d.handleLength - head.y,
        d.gripDiameter / 2,
      );
    if (!shaped.success) return shaped;
    if (shaped.warnings !== undefined) warnings.push(...shaped.warnings);
    const { rim, strings, support } = shaped.value;
    builder.visualMesh("head-rim", rim, head, { color: "#364451" });
    builder.visualMesh("head-strings", strings, head, {
      color: material.color,
    });
    if (support !== undefined) {
      const { from, to, width } = support;
      builder.affordance({
        id: "throat",
        kind: "handle",
        symmetry: "none",
        frame: AutoMovieArchetypeFrame.facing(
          { x: (from.x + to.x) / 2, y: head.y + (from.y + to.y) / 2, z: 0 },
          { x: 0, y: 0, z: -1 },
          { x: to.x - from.x, y: to.y - from.y, z: 0 },
        ),
        extent: null,
        grip: "power",
        aperture: Math.hypot(width, thick),
        length: Math.hypot(to.x - from.x, to.y - from.y),
      });
    }
  } else
    builder.box(
      "head",
      AutoMovieEngineVector3.create(d.headWidth, d.headLength, thick),
      head,
      material,
    );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "none",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, d.handleLength / 2, 0),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: "power",
    aperture: d.gripDiameter,
    length: d.handleLength,
  });
  builder.affordance({
    id: "face",
    kind: "surface",
    direction: "normal",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, base + d.headLength / 2, thick / 2),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    width: d.headWidth,
    depth: d.headLength,
  });
  builder.affordance({
    id: "sweetSpot",
    kind: "surface",
    direction: "along",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, base + d.headLength / 2, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass), warnings };
}
