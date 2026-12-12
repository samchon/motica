import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import type { AutoMovieArchetypeCar } from "../../vehicles/AutoMovieArchetypeCar";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { CAR_BANDS } from "./CAR_BANDS";
import { CAR_MODELS } from "./CAR_MODELS";
import { CAR_RECIPE_UNITS } from "./CAR_RECIPE_UNITS";
import type { ICarBodyLayout } from "./ICarBodyLayout";
import type { ICreateCarFitted } from "./ICreateCarFitted";
import type { ICreateCarModel } from "./ICreateCarModel";
import { buildCarRear } from "./buildCarRear";
import { controlsCarCabin } from "./controlsCarCabin";
import { doorsCarCabin } from "./doorsCarCabin";
import { layoutCarBody } from "./layoutCarBody";
import { seatsCarCabin } from "./seatsCarCabin";
import { shellCarBody } from "./shellCarBody";
import { wheelsCarBody } from "./wheelsCarBody";

/**
 * Builds a car: a sedan, hatchback, panel van or crew-cab pickup, with doors,
 * windows, a bonnet and a boot, tailgate or sliding door that open, reclining
 * seats, the driver's controls, and road wheels that steer and spin.
 */
export function createCarArchetype(
  params: AutoMovieArchetypeCar.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeCar.Affordance,
  AutoMovieArchetypeCar.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeCar.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeCar.Dimension>(
      "car",
      CAR_RECIPE_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeCar.Kind | undefined = draw.model(
    "kind", params.kind, { sedan: {}, hatchback: {}, van: {}, pickup: {} },
  ).name;
  const drive: "left" | "right" = params.drive ?? "left";
  draw.model("drive", drive, { left: {}, right: {} });
  // One read model of the class, then one of the tyres it is offered on; its own ranges join the class's bands, and its figures are laid over the draw.
  const model: ICreateCarModel | undefined = kind === undefined
    ? undefined
    : draw.model<AutoMovieArchetypeCar.Model>("model", params.model, CAR_MODELS.figures[kind]);
  const fitted: ICreateCarFitted | undefined = model?.name === undefined
    ? undefined
    : draw.model<AutoMovieArchetypeCar.Tyre>("tyre", params.tyre, CAR_MODELS.tyres[model.name]);
  const drawn: Partial<Record<AutoMovieArchetypeCar.Dimension, number>> =
    kind === undefined ? {} : draw.dimensions(
      {
        ...CAR_BANDS[kind],
        ...(model?.name === undefined ? {} : CAR_MODELS.ranges[model.name]),
      },
      CAR_BANDS,
    );
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  if (kind === undefined || model?.name === undefined)
    throw new Error("The admitted car has no catalogue model");
  const side: number = drive === "left" ? 1 : -1;
  const d: Partial<Record<AutoMovieArchetypeCar.Dimension, number>> = {
    ...drawn,
    ...model.figures,
    ...fitted?.figures,
  };
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeCar.Affordance,
    AutoMovieArchetypeCar.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "metal",
    id: params.id,
    name: kind,
    draw,
  });
  const layout: ICarBodyLayout = layoutCarBody(kind, side, d);
  shellCarBody(builder, layout);
  buildCarRear(builder, layout);
  wheelsCarBody(builder, layout);
  doorsCarCabin(builder, layout);
  seatsCarCabin(builder, layout);
  controlsCarCabin(builder, layout);
  return { success: true, value: builder.build(d.mass!, { rests: "rubber", ground: "asphalt" }) };
}
