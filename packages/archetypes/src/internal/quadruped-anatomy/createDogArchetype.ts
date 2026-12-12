import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import { AutoMovieArchetypeDog } from "../../animals/AutoMovieArchetypeDog";
import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { QuadrupedAnimal } from "../quadruped-placement/QuadrupedAnimal";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { DOG_BODY_MEASURES } from "./DOG_BODY_MEASURES";
import { admitQuadrupedLeadDimensions } from "../quadruped-placement/admitQuadrupedLeadDimensions";
import { emitQuadrupedLeadPlan } from "../quadruped-placement/emitQuadrupedLeadPlan";
import { prepareQuadrupedLeadPlan } from "../quadruped-placement/prepareQuadrupedLeadPlan";
import { DOG_RECIPE_MODELS } from "./DOG_RECIPE_MODELS";
import { DOG_RECIPE_NECK_LENGTHS } from "./DOG_RECIPE_NECK_LENGTHS";
import { DOG_RECIPE_TEMPO } from "./DOG_RECIPE_TEMPO";
import { DOG_RECIPE_UNITS } from "./DOG_RECIPE_UNITS";
import { type DogCohort } from "./DogCohort";
import type { IDogBodyMeasures } from "./IDogBodyMeasures";
import { attachQuadrupedHeadAttachmentArchetype } from "./attachQuadrupedHeadAttachmentArchetype";
import { buildDogBody } from "./buildDogBody";
import { positiveDogRecipe } from "./positiveDogRecipe";
import { rigQuadrupedBodyArchetype } from "./rigQuadrupedBodyArchetype";

/** Creates a coarse Husky rig from one complete morphometric cohort. */
export function createDogArchetype(
  params: AutoMovieArchetypeDog.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeDog.Affordance,
  AutoMovieArchetypeQuadrupedBody.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const mass: IAutoMovieArchetypeError | undefined =
    positiveDogRecipe("mass", params.mass, "kg");
  if (mass !== undefined) errors.push(mass);
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeQuadrupedBody.Dimension> =
    new AutoMovieArchetypeDrawSession("dog", DOG_RECIPE_UNITS, seed, params, errors);
  const model: AutoMovieArchetypeDrawSession.IModel<
    DogCohort,
    AutoMovieArchetypeQuadrupedBody.Dimension
  > = draw.model("cohort", params.cohort, DOG_RECIPE_MODELS);

  const neck: number | undefined =
    params.collar === undefined ? undefined
      : params.cohort === undefined
        ? Math.min(...Object.values(DOG_RECIPE_NECK_LENGTHS))
        : model.name === undefined
          ? undefined
          : DOG_RECIPE_NECK_LENGTHS[model.name];
  draw.dimensions({ tempo: DOG_RECIPE_TEMPO });
  if (errors.length > 0) {
    if (params.collar === undefined) return refusedArchetypeConstruction(errors);
    // A failed recipe still has measurable collar inputs, but no body to fit.
    const dimensions: ReturnType<typeof admitQuadrupedLeadDimensions> =
      admitQuadrupedLeadDimensions(params.collar, "dog", neck);
    if (!dimensions.success) errors.push(...dimensions.errors);
    return { ...refusedArchetypeConstruction(errors), warnings: dimensions.warnings };
  }
  const cohort: DogCohort | undefined = model.name;
  if (cohort === undefined) throw new Error("The dog recipe has no admitted cohort");
  const measures: Readonly<IDogBodyMeasures> = DOG_BODY_MEASURES[cohort];
  draw.derive("mass", params.mass);
  const body: AutoMovieArchetypeQuadrupedBody.IBody = buildDogBody(cohort);
  const rig: AutoMovieArchetypeQuadrupedBody.IRig =
    rigQuadrupedBodyArchetype(body, draw.values);
  const collar: ReturnType<typeof prepareQuadrupedLeadPlan> | undefined =
    params.collar === undefined ? undefined : prepareQuadrupedLeadPlan(rig, params.collar, "dog", neck);
  if (collar?.success === false)
    return { ...refusedArchetypeConstruction(collar.errors), warnings: collar.warnings };
  const data: AutoMovieArchetype<
    AutoMovieArchetypeDog.Affordance,
    AutoMovieArchetypeQuadrupedBody.Dimension
  > = QuadrupedAnimal({
    kind: "dog",
    id: params.id,
    name: `${cohort} Husky prototype`,
    body,
    rig,
    draw,
    add: (
      builder: AutoMovieArchetypeBuilder<
        AutoMovieArchetypeDog.Affordance,
        AutoMovieArchetypeQuadrupedBody.Dimension
      >,
      rig: AutoMovieArchetypeQuadrupedBody.IRig,
    ): void => {
      const radius: number =
        (measures.foreCircumference / (2 * Math.PI)) *
        AutoMovieArchetypeUnits.CENTIMETRE;
      for (const side of ["left", "right"] as const) {
        const base: IAutoMovieVector3 =
          attachQuadrupedHeadAttachmentArchetype(
            rig,
            AutoMovieEngineVector3.create(
              ((side === "left" ? 1 : -1) *
                measures.eyes *
                AutoMovieArchetypeUnits.CENTIMETRE) /
                2,
              rig.poll.y + rig.headRadius,
              rig.poll.z,
            ),
            radius,
          );
        builder.rod(
          `${side}Ear`,
          radius,
          base,
          {
            ...base,
            y: base.y + measures.ear * AutoMovieArchetypeUnits.CENTIMETRE,
          },
          { color: "#8a8c90" },
        );
      }
      if (collar !== undefined) emitQuadrupedLeadPlan(collar.value, builder, "lead");
    },
  });
  return { success: true, value: data, warnings: collar?.warnings };
}
