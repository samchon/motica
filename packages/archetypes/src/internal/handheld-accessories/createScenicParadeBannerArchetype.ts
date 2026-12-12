import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeScenicParadeBanner } from "../../props/AutoMovieArchetypeScenicParadeBanner";
import { SCENIC_PARADE_BANNER_BANDS } from "./SCENIC_PARADE_BANNER_BANDS";
import { SCENIC_PARADE_BANNER_UNITS } from "./SCENIC_PARADE_BANNER_UNITS";
import type { ScenicParadeBannerAffordance } from "./ScenicParadeBannerAffordance";
import type { ScenicParadeBannerDimension } from "./ScenicParadeBannerDimension";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** A wide parade banner carried as one rigid prop by two performers. */
export function createScenicParadeBannerArchetype(
  params: AutoMovieArchetypeScenicParadeBanner.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<ScenicParadeBannerAffordance, ScenicParadeBannerDimension> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<ScenicParadeBannerDimension> =
    new AutoMovieArchetypeDrawSession(
      "scenicParadeBanner",
      SCENIC_PARADE_BANNER_UNITS,
      seed,
      params,
      errors,
    );
  const {
    width,
    panelHeight,
    depth,
    poleHeight,
    poleDiameter,
    mass,
  }: Record<ScenicParadeBannerDimension, number> = draw.dimensions(
    SCENIC_PARADE_BANNER_BANDS,
  );
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<ScenicParadeBannerAffordance, ScenicParadeBannerDimension> =
    new AutoMovieArchetypeBuilder({
      material: "wood",
      id: params.id,
      name: "scenic parade banner",
      draw,
    });

  const panelBottom: number = poleHeight - panelHeight;
  const panelCenter: number = poleHeight - panelHeight / 2;
  builder.box(
    "panel",
    AutoMovieEngineVector3.create(width, panelHeight, depth),
    AutoMovieEngineVector3.create(0, panelCenter, 0),
    { color: "#885149" },
  );
  for (const [pole, grip, x] of [
    ["leftPole", "leftGrip", -width / 2],
    ["rightPole", "rightGrip", width / 2],
  ] as const) {
    builder.rod(
      pole,
      poleDiameter / 2,
      AutoMovieEngineVector3.create(x, 0, 0),
      AutoMovieEngineVector3.create(x, poleHeight, 0),
    );
    builder.affordance({
      id: grip,
      kind: "handle",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(x, panelBottom / 2, 0),
        AutoMovieEngineVector3.create(0, 0, -1),
        AutoMovieEngineVector3.create(0, 1, 0),
      ),
      extent: null,
      grip: "power",
      symmetry: "round",
      aperture: poleDiameter,
      length: panelBottom,
    });
  }

  builder.affordance({
    id: "face",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, panelCenter, depth / 2),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    width,
    depth: panelHeight,
  });
  return { success: true, value: builder.build(mass) };
}
