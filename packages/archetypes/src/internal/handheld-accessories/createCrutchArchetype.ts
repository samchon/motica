import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import type { AutoMovieArchetypeCrutch } from "../../props/AutoMovieArchetypeCrutch";
import { CRUTCH_BANDS } from "./CRUTCH_BANDS";
import { CRUTCH_SHAPE } from "./CRUTCH_SHAPE";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A single digital forearm crutch with an open half cuff, a handle along `+Z`
 * and a base that stands at the origin.
 */
export function createCrutchArchetype(
  params: AutoMovieArchetypeCrutch.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeCrutch.Affordance,
  AutoMovieArchetypeCrutch.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeCrutch.Dimension> =
    new AutoMovieArchetypeDrawSession("crutch", { height: "m" }, seed, params, errors);
  const { height }: Record<AutoMovieArchetypeCrutch.Dimension, number> =
    draw.dimensions(CRUTCH_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeCrutch.Affordance,
    AutoMovieArchetypeCrutch.Dimension
  > = new AutoMovieArchetypeBuilder({
    name: "forearm crutch",
    id: params.id,
    material: "composite",
    acoustic: "metal",
    draw,
  });
  const base: IAutoMovieVector3 = AutoMovieEngineVector3.create(0, 0, 0);
  const heel: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    CRUTCH_SHAPE.baseHeight,
    0,
  );
  const junction: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    height,
    0,
  );
  const cuffHeight: number = height + 9 * AutoMovieArchetypeUnits.INCH;
  const attachment: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    cuffHeight,
    -CRUTCH_SHAPE.topSetback,
  );
  const barLength: number = 4.25 * AutoMovieArchetypeUnits.INCH;
  const diameter: number = 1.5 * AutoMovieArchetypeUnits.INCH;
  // The midpoints of the four chords carry the published inner radius.
  const cuffRadius: number =
    ((3.5 * AutoMovieArchetypeUnits.INCH) / 2 + CRUTCH_SHAPE.cuffSection) /
    Math.cos(Math.PI / 8);

  builder.rod("tip", CRUTCH_SHAPE.baseRadius, base, heel, { color: "#33363a" });
  builder.rod("shaft", CRUTCH_SHAPE.shaft, heel, junction, {
    color: "#a5b0b7",
  });
  builder.rod("cuffPost", CRUTCH_SHAPE.shaft, junction, attachment, {
    color: "#a5b0b7",
  });
  builder.rod(
    "handle",
    diameter / 2,
    junction,
    AutoMovieEngineVector3.create(0, height, barLength),
    {
      color: "#33363a",
    },
  );

  // Four outer chords leave the cuff open toward the handle and behind the hand.
  for (let i: number = 0; i < 4; i++) {
    const from: number = (i * Math.PI) / 4;
    const to: number = ((i + 1) * Math.PI) / 4;
    builder.rod(
      `cuff-${i + 1}`,
      CRUTCH_SHAPE.cuffSection,
      AutoMovieEngineVector3.create(
        cuffRadius * Math.cos(from),
        cuffHeight,
        attachment.z + cuffRadius * (1 - Math.sin(from)),
      ),
      AutoMovieEngineVector3.create(
        cuffRadius * Math.cos(to),
        cuffHeight,
        attachment.z + cuffRadius * (1 - Math.sin(to)),
      ),
      { color: "#33363a" },
    );
  }
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, height, barLength / 2),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
    grip: "power",
    aperture: diameter,
    length: barLength,
  });
  builder.affordance({
    id: "tip",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.facing(
      base,
      AutoMovieEngineVector3.create(0, -1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(0.5528) };
}
