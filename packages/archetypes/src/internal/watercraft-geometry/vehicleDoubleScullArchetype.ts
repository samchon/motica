import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieArchetypeError, IAutoMovieVehicle, IAutoMovieVehicleHull } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import type { AutoMovieArchetypeDoubleScull } from "../../vehicles/AutoMovieArchetypeDoubleScull";
import { BOAT_OARS_ARC } from "./BOAT_OARS_ARC";
import { BOAT_RECIPE_RATES } from "./BOAT_RECIPE_RATES";
import { BOAT_RECIPE_RHYTHM } from "./BOAT_RECIPE_RHYTHM";
import { BOAT_SLIP } from "./BOAT_SLIP";
import { DOUBLE_SCULL_BLADE_LENGTH } from "./DOUBLE_SCULL_BLADE_LENGTH";
import { anglesBoatBlade } from "./anglesBoatBlade";

/** Bind the hull, oars and slides from the completed stock scull rig. */
export function vehicleDoubleScullArchetype(
  hull: AutoMovieArchetype<AutoMovieArchetypeDoubleScull.Affordance, AutoMovieArchetypeDoubleScull.Dimension>,
  params: AutoMovieArchetypeDoubleScull.IRowing,
): AutoMovieArchetype.IAdmission<IAutoMovieVehicleHull<AutoMovieArchetypeDoubleScull.Affordance>> {
  const errors: IAutoMovieArchetypeError[] = [];
  function refuse(axis: string, value: number, reason: string, fix: string): void {
    errors.push(createArchetypeError({ kind: "parameter", archetype: hull.archetype, axis, value, feasible: null, reason, fix }));
  }
  if (!(params.stroke > 0 && Number.isFinite(params.stroke)))
    refuse("stroke", params.stroke, "the cycle needs a positive finite stroke distance", "Give the path metres covered by one stroke.");
  if (!(params.bladeClearance > 0 && Number.isFinite(params.bladeClearance)))
    refuse("bladeClearance", params.bladeClearance, "recovery needs positive finite clearance over water", "Give the height of the blade's lower tip at recovery.");
  if (errors.length !== 0) return refusedArchetypeConstruction(errors);
  const half: number = hull.dimensions.length! / 2;
  const beam: number = hull.dimensions.beam! / 2;
  const oars: IAutoMovieVehicle.IGroupedOarLift<AutoMovieArchetypeDoubleScull.Affordance>["lift"] = [];
  const sweep: AutoMovieArchetypeDoubleScull.Affordance[] = [];
  let limit: number = Infinity;
  for (const side of ["Left", "Right"] as const) {
    for (const station of ["bow", "stroke"] as const) {
      const link = `${station}${side}Sweep` as const;
      sweep.push(link);
      limit = Math.min(limit, hull.affordance(link).travel!);
    }
    const dip = hull.affordance(`bow${side}Dip`);
    const blade = hull.affordance(`bow${side}BladeTip`);
    const outboard: number = AutoMovieEngineVector3.distance(blade.frame.translation, dip.frame.translation);
    const profile = anglesBoatBlade(
      dip.frame.translation.y,
      outboard,
      outboard - DOUBLE_SCULL_BLADE_LENGTH,
      blade.depth! / 2,
      params.bladeClearance,
    );
    if (!(profile.working >= -dip.reverse! && profile.clear <= dip.travel!))
      refuse("bladeClearance", params.bladeClearance, `the ${side.toLowerCase()} oar cannot cover the blade and then clear the water within its hinge travel`, "Use a clearance the scull's dip joint can reach.");
    oars.push({ links: [`bow${side}Dip`, `stroke${side}Dip`], ...profile });
  }
  if (errors.length !== 0) return refusedArchetypeConstruction(errors);
  const value: IAutoMovieVehicleHull<AutoMovieArchetypeDoubleScull.Affordance> = {
    type: "hull",
    samples: [
      { x: 0, y: 0, z: half }, { x: 0, y: 0, z: -half },
      { x: beam, y: 0, z: 0 }, { x: -beam, y: 0, z: 0 },
    ],
    oars: {
      sweep,
      lift: oars,
      stroke: params.stroke,
      catch: Math.min(BOAT_OARS_ARC.catch, limit),
      finish: Math.min(BOAT_OARS_ARC.finish, limit),
      slip: { ...BOAT_SLIP },
      rhythm: { ...BOAT_RECIPE_RHYTHM, minimum: BOAT_RECIPE_RATES[0], maximum: BOAT_RECIPE_RATES[1] },
      slide: { links: ["bowSlide", "strokeSlide"], driveEnd: params.driveEnd, recoveryStart: params.recoveryStart },
    },
  };
  return { success: true, value };
}
