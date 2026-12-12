import {
  AutoMovieEngineMath,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieRigidTransform,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { prepareArchetypeOperation } from "../seeded-parameters/prepareArchetypeOperation";
import type { IArchetypeTowedLineTail } from "../towing-geometry/IArchetypeTowedLineTail";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import type { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import type { AutoMovieArchetypeTowedCartDriver } from "../../vehicles/AutoMovieArchetypeTowedCartDriver";

/**
 * Bind a towed cart's driver to its placement, footboard, seat and driving
 * lines.
 */
export function prepareDriverTowedCartDriverArchetype(
  cart: AutoMovieArchetype<
    AutoMovieArchetypeCart.Affordance,
    AutoMovieArchetypeCart.Dimension
  >,
  ride: AutoMovieArchetypeRide.ITowedRide<
    AutoMovieArchetypeCart.Affordance,
    AutoMovieArchetypeCart.Dimension
  >,
): AutoMovieArchetypeTowedCartDriver.IPrepared {
  const contacts: Map<string, AutoMovieArchetypeCart.Affordance> = new Map();
  for (const affordance of cart.affordances) contacts.set(affordance.id, affordance.id);
  function lineOf(id: string): string | undefined {
    if (id === "leftLineGrip") return "line-left";
    if (id === "rightLineGrip") return "line-right";
    return undefined;
  }
  type ISample = ReturnType<typeof ride.geometry>;
  type IContact = ReturnType<AutoMovieArchetypeTowedCartDriver.Point>;
  return {
    motion(t: number): IAutoMovieRigidTransform {
      const current: ISample = ride.geometry(t);
      return {
        position: current.placement.translation,
        rotation: current.placement.rotation,
      };
    },
    point(id: string): AutoMovieArchetype.IAdmission<AutoMovieArchetypeTowedCartDriver.Point> {
      const contact: AutoMovieArchetypeCart.Affordance | undefined = contacts.get(id);
      if (contact === undefined)
        return refuseArchetypeOperation({
          kind: "affordance",
          archetype: cart.archetype,
          axis: "affordance",
          value: id,
          feasible: { kind: "alternatives", values: [...contacts.keys()] },
          reason: `the cart has no affordance "${id}"`,
          fix: "name a contact this cart declares",
        });
      const line: string | undefined = lineOf(id);
      if (line !== undefined && !ride.hasLine(line))
        return refuseArchetypeOperation({
          kind: "parameter",
          archetype: cart.archetype,
          axis: "lines",
          value: line,
          feasible: null,
          reason: "the towed cart does not lay its driving line",
          fix: "supply the cart's corresponding driving line when authoring the tow",
        });
      return {
        success: true,
        value: (t: number): IContact => {
          const current: ISample = ride.geometry(t);
          const tail: ReturnType<ISample["tail"]> | undefined =
            line === undefined ? undefined : current.tail(line);
          if (tail?.success === false && tail.value === null) return { ...tail, value: null };
          const nominal: AutoMovieArchetype.IAdmission<IAutoMovieTransform> = prepareArchetypeOperation(
            (): IAutoMovieTransform => current.frame(contact),
          );
          const warnings: IAutoMovieArchetypeError[] = [
            ...(tail?.warnings ?? []), ...(nominal.warnings ?? []),
          ];
          if (!nominal.success)
            return {
              ...nominal,
              errors: [
                ...(tail?.success === false ? tail.errors : []),
                ...nominal.errors.map((error: IAutoMovieArchetypeError): IAutoMovieArchetypeError => ({
                  ...error, location: { filmTime: t, ...error.location },
                })),
              ],
              warnings,
            };
          if (line === undefined) return nominal;
          const segment: IArchetypeTowedLineTail | undefined = tail?.value ?? undefined;
          const span: IAutoMovieVector3 | undefined = segment === undefined
            ? undefined
            : AutoMovieEngineVector3.subtract(segment.from, segment.to);
          if (segment === undefined || span === undefined ||
              (span.x === 0 && span.y === 0 && span.z === 0)) {
            const failure: ReturnType<typeof refuseArchetypeOperation> = refuseArchetypeOperation({
                kind: "parameter",
                archetype: cart.archetype,
                axis: "lines",
                value: line,
                location: { filmTime: t, point: nominal.value.translation },
                reason: "The driving line has no final segment to orient the hand",
                fix: "Keep the line present with distinct final endpoints",
            });
            return {
              ...failure,
              errors: [...(tail?.success === false ? tail.errors : []), ...failure.errors],
              warnings,
            };
          }
          const along: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(span);
          const palm: IAutoMovieVector3 = nominal.value.translation;
          const grip: IAutoMovieVector3 = AutoMovieEngineMath.closestPointsBetweenSegments(
            segment.to, segment.from, palm, palm,
          ).pointA;
          // A vertical tangent leaves the roll about the line free. Use +X
          // there because projecting the usual world up would vanish.
          const normal: IAutoMovieVector3 = along.x === 0 && along.z === 0
            ? { x: 1, y: 0, z: 0 }
            : AutoMovieEngineVector3.addScaled({ x: 0, y: 1, z: 0 }, along, -along.y);
          const value: IAutoMovieTransform = AutoMovieArchetypeFrame.facing(
            grip,
            normal,
            along,
          );
          return tail?.success === false
            ? { ...tail, value, warnings }
            : { success: true, value, warnings };
        },
      };
    },
  };
}
