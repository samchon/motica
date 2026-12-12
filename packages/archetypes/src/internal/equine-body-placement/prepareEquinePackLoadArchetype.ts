import type {
  IAutoMovieAffordance,
  IAutoMovieTransform,
} from "@automovie/interface";

import { type AutoMovieArchetypeEquine } from "../../animals/AutoMovieArchetypeEquine";
import { AutoMovieArchetypeEquinePackLoad } from "../../animals/AutoMovieArchetypeEquinePackLoad";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";

/**
 * Two side loads hung on a pack saddle's load contacts: a box against each
 * side, its inner face on the pad's outer face at the contact frame, carried
 * with the trunk wherever the pack horse's ride takes it.
 */
export function prepareEquinePackLoadArchetype(
  horse: AutoMovieArchetype<
    AutoMovieArchetypeEquine.Affordance,
    AutoMovieArchetypeEquine.Dimension
  >,
  load: AutoMovieArchetypeEquinePackLoad.ILoad,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeEquinePackLoad.IPrepared> {
  type LoadModel = AutoMovieArchetype<"base", never>;
  function refuse(axis: string, value: unknown, reason: string): ReturnType<typeof refuseArchetypeOperation> {
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype: horse.archetype,
      axis,
      value,
      feasible: null,
      reason,
      fix: "Hang loads that fit the pack saddle's pads on a horse under a pack saddle.",
    });
  }
  for (const key of ["length", "height", "thickness", "mass"] as const)
    if (load[key] <= 0) return refuse(`load.${key}`, load[key], "must be positive");
  const left: AutoMovieArchetype.IAdmission<LoadModel> = box("leftLoad");
  if (!left.success) return left;
  const right: AutoMovieArchetype.IAdmission<LoadModel> = box("rightLoad");
  if (!right.success) return right;
  const value: AutoMovieArchetypeEquinePackLoad.IPrepared = {
    models: { leftLoad: left.value, rightLoad: right.value },
    at: (
      sample: AutoMovieArchetypeRide.ISample<
        AutoMovieArchetypeEquine.Affordance,
        AutoMovieArchetypeEquine.Dimension
      >,
    ): Record<
      AutoMovieArchetypeEquinePackLoad.Side,
      IAutoMovieTransform
    > => ({
      leftLoad: AutoMovieArchetypeFrame.compose(
        sample.placement,
        sample.archetype.affordance("leftLoad").frame,
      ),
      rightLoad: AutoMovieArchetypeFrame.compose(
        sample.placement,
        sample.archetype.affordance("rightLoad").frame,
      ),
    }),
  };
  return { success: true, value };

  /**
   * One side's box, admitted against its pad, with its inner face's centre at
   * its model origin.
   */
  function box(
    side: AutoMovieArchetypeEquinePackLoad.Side,
  ): AutoMovieArchetype.IAdmission<LoadModel> {
    if (!horse.affordances.some(
      (affordance: IAutoMovieAffordance): boolean => affordance.id === side,
    ))
      return refuse(
        "tack",
        horse.name,
        `the horse has no ${side} contact of a pack saddle`,
      );
    const pad: IAutoMovieAffordance = horse.affordance(side);
    if (pad.width === undefined || pad.depth === undefined)
      return refuse("tack", side, "the load contact declares no pad extent");
    if (load.length > pad.width)
      return refuse(
        "load.length",
        load.length,
        `longer than the ${pad.width} m pad along the back`,
      );
    if (load.height > pad.depth)
      return refuse(
        "load.height",
        load.height,
        `taller than the ${pad.depth} m pad down the side`,
      );
    const value: LoadModel = new AutoMovieArchetypeBuilder<"base", never>({
      material: "wood",
      name: "pack load",
      draw: new AutoMovieArchetypeDrawSession<never>(
        "packLoad",
        {},
        undefined,
      ),
    })
      .box(
        "load",
        { x: load.length, y: load.thickness, z: load.height },
        { x: 0, y: load.thickness / 2, z: 0 },
      )
      .affordance({
        id: "base",
        kind: "surface",
        frame: AutoMovieArchetypeFrame.upright({ x: 0, y: 0, z: 0 }),
        extent: null,
      })
      .build(load.mass);
    return { success: true, value };
  }
}
