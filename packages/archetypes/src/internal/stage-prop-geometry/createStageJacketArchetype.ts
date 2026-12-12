import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeStageJacket } from "../../props/AutoMovieArchetypeStageJacket";
import { STAGE_JACKET_BANDS } from "./STAGE_JACKET_BANDS";
import { STAGE_JACKET_WALL } from "./STAGE_JACKET_WALL";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** An open-front short-sleeve stage jacket with two hollow sleeve passages. */
export function createStageJacketArchetype(
  params: AutoMovieArchetypeStageJacket.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStageJacket.Affordance,
  AutoMovieArchetypeStageJacket.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeStageJacket.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "stageJacket",
      {
        width: "m",
        depth: "m",
        length: "m",
        sleeveWidth: "m",
        sleeveLength: "m",
        zipTravel: "m",
      },
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeStageJacket.Dimension, number> =
    draw.dimensions(STAGE_JACKET_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeStageJacket.Affordance,
    AutoMovieArchetypeStageJacket.Dimension
  > = new AutoMovieArchetypeBuilder({
    id: params.id,
    name: "short-sleeve stage jacket",
    material: "composite",
    acoustic: "soft",
    draw,
  });
  const cloth: AutoMovieArchetypeBuilder.IOptions = { color: "#437b89" };
  const seam: AutoMovieArchetypeBuilder.IOptions = { color: "#30616e" };

  // Separate back and front panels leave space for the body and a front opening.
  const half: number = d.width / 2;
  const front: number = d.depth / 2 + STAGE_JACKET_WALL;
  const back: number = front + 0.11;
  const panelWidth: number = d.width * 0.42;
  const bottom: number = -d.length;
  const panelTop: number = -d.sleeveLength;
  const panelLength: number = panelTop - bottom;
  const panelCenter: number = (bottom + panelTop) / 2;
  builder.box(
    "back",
    AutoMovieEngineVector3.create(d.width, panelLength, STAGE_JACKET_WALL),
    AutoMovieEngineVector3.create(0, panelCenter, -back),
    cloth,
  );
  for (const [side, sign] of [
    ["left", 1],
    ["right", -1],
  ] as const) {
    builder.box(
      side + "-front",
      AutoMovieEngineVector3.create(panelWidth, panelLength, STAGE_JACKET_WALL),
      AutoMovieEngineVector3.create(
        sign * (half - panelWidth / 2),
        panelCenter,
        front,
      ),
      cloth,
    );
    builder.box(
      side + "-side",
      AutoMovieEngineVector3.create(
        STAGE_JACKET_WALL,
        panelLength,
        front + back,
      ),
      AutoMovieEngineVector3.create(
        sign * (half + STAGE_JACKET_WALL / 2),
        panelCenter,
        (front - back) / 2,
      ),
      seam,
    );
    const at: number = sign * half;
    const ring: number = (d.sleeveWidth + STAGE_JACKET_WALL) / 2;
    const outside: number = d.sleeveWidth + STAGE_JACKET_WALL * 2;
    const sleeveY: number = -d.sleeveLength / 2;
    const sleeveFront: number = STAGE_JACKET_WALL * 3;
    for (const [edge, cross] of [
      ["inner", -1],
      ["outer", 1],
    ] as const)
      builder.box(
        side + "-sleeve-" + edge,
        AutoMovieEngineVector3.create(STAGE_JACKET_WALL, d.sleeveLength, outside),
        AutoMovieEngineVector3.create(
          at + cross * ring,
          sleeveY,
          sleeveFront,
        ),
        seam,
      );
    for (const [edge, cross] of [
      ["back", -1],
      ["front", 1],
    ] as const)
      builder.box(
        side + "-sleeve-" + edge,
        AutoMovieEngineVector3.create(d.sleeveWidth, d.sleeveLength, STAGE_JACKET_WALL),
        AutoMovieEngineVector3.create(
          at,
          sleeveY,
          sleeveFront + cross * ring,
        ),
        cloth,
      );
    builder.affordance({
      id: side === "left" ? "leftSleeveOpening" : "rightSleeveOpening",
      kind: "aperture",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(at, 0, sleeveFront + d.sleeveWidth / 2),
        AutoMovieEngineVector3.create(0, 0, -1),
        AutoMovieEngineVector3.create(1, 0, 0),
      ),
      width: d.sleeveWidth,
      height: d.sleeveWidth,
      extent: null,
    });
    builder.affordance({
      id: side === "left" ? "leftSleeveExit" : "rightSleeveExit",
      kind: "socket",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(at, -d.sleeveLength, sleeveFront),
      ),
      extent: null,
    });
  }

  // A visible centered pull rides the zipper's upward travel in model space.
  const zipY: number = -d.length * 0.58;
  const zipZ: number = front + STAGE_JACKET_WALL;
  builder.box(
    "closurePath",
    AutoMovieEngineVector3.create(0.024, d.zipTravel + 0.02, STAGE_JACKET_WALL),
    AutoMovieEngineVector3.create(0, zipY + d.zipTravel / 2, zipZ),
    { color: "#b6c2b7" },
  );
  builder.box(
    "zipPull",
    AutoMovieEngineVector3.create(0.027, 0.021, STAGE_JACKET_WALL * 1.8),
    AutoMovieEngineVector3.create(0, zipY, zipZ + STAGE_JACKET_WALL),
    {
      color: "#f2b644",
    },
  );
  builder.affordance({
    id: "zip",
    kind: "slider",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, zipY, zipZ + STAGE_JACKET_WALL),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    travel: d.zipTravel,
    parts: ["zipPull"],
  });
  builder.rod(
    "hold-stripe",
    0.018,
    AutoMovieEngineVector3.create(-0.035, panelTop, front + 0.035),
    AutoMovieEngineVector3.create(0.035, panelTop, front + 0.035),
    { color: "#e4a344" },
  );
  builder.affordance({
    id: "hold",
    kind: "handle",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, panelTop, front + 0.035),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    aperture: 0.036,
    length: 0.07,
    grip: "power",
    symmetry: "round",
    extent: null,
  });

  // The same handle on the back panel's collar edge, for a dresser standing behind the wearer.
  builder.rod(
    "back-collar-stripe",
    0.018,
    AutoMovieEngineVector3.create(-0.035, panelTop, -(back + 0.035)),
    AutoMovieEngineVector3.create(0.035, panelTop, -(back + 0.035)),
    { color: "#e4a344" },
  );
  builder.affordance({
    id: "backCollar",
    kind: "handle",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, panelTop, -(back + 0.035)),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    aperture: 0.036,
    length: 0.07,
    grip: "power",
    symmetry: "round",
    extent: null,
  });
  builder.affordance({
    id: "wear",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(0.46) };
}
