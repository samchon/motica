import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieArchetypeEquineFoal } from "../../animals/AutoMovieArchetypeEquineFoal";
import { AutoMovieArchetypeEquineExpression } from "../../animals/AutoMovieArchetypeEquineExpression";
import { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { EQUINE_FOAL_NURSE } from "./EQUINE_FOAL_NURSE";
import { sucklingEquineFoalArchetype } from "./sucklingEquineFoalArchetype";
import { udderEquineFoalArchetype } from "./udderEquineFoalArchetype";

/**
 * The risen foal walks to the risen mare's flank and suckles: an S-curve of
 * two opposite quarter turns steps it across, a straight brings it level with
 * the udder, and a last turn faces it in at the udder from beside the barrel,
 * where it reaches up under the belly.
 */
export function nursedEquineFoalArchetype<Id extends string, D extends string>(
  foal: AutoMovieArchetype<Id, D | AutoMovieArchetypeQuadrupedBody.Dimension>,
  born: AutoMovieArchetypeRide.IRide<
    Id,
    D | AutoMovieArchetypeQuadrupedBody.Dimension
  >,
  lying: AutoMovieArchetypeRide.IRide<
    Id,
    D | AutoMovieArchetypeQuadrupedBody.Dimension
  >,
  nurse: AutoMovieArchetypeEquineFoal.INurse,
): IAutoMovieResult<
  AutoMovieArchetypeRide.IRide<Id, D | AutoMovieArchetypeQuadrupedBody.Dimension>,
  IAutoMovieArchetypeError
> {
  /**
   * The source dimensions with the quadruped size the ride solves.
   */
  type Dimension = D | AutoMovieArchetypeQuadrupedBody.Dimension;
  const both: number = Math.max(born.duration, lying.duration);
  const stood: AutoMovieArchetypeRide.ISample<Id, Dimension> = born.at(
    born.duration,
  );
  const mare: AutoMovieArchetypeRide.ISample<Id, Dimension> = lying.at(
    lying.duration,
  );
  const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
    mare.placement.rotation,
  );
  function local(point: IAutoMovieVector3): IAutoMovieVector3 {
    return AutoMovieEngineQuaternion.rotateVector(
      inverse,
      AutoMovieEngineVector3.subtract(point, mare.placement.translation),
    );
  }
  const teat: IAutoMovieVector3 = local(udderEquineFoalArchetype(mare));
  const from: IAutoMovieVector3 = local(stood.placement.translation);
  // Its last turn of `EQUINE_FOAL_NURSE.turn` faces it in at the udder from `EQUINE_FOAL_NURSE.out` out, clear of the barrel and the hind leg; the S-curve of two quarter turns before it steps it across and a straight brings it up.
  const outward: number = nurse.side === "left" ? 1 : -1;
  const turn: number = (EQUINE_FOAL_NURSE.turn * Math.PI) / 180;
  const facing: IAutoMovieVector3 = {
    x: -outward * Math.sin(turn),
    y: 0,
    z: Math.cos(turn),
  };
  const centre: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
    teat,
    facing,
    -EQUINE_FOAL_NURSE.out,
  );
  const before: IAutoMovieVector3 = {
    x: centre.x + outward * EQUINE_FOAL_NURSE.radius * (1 - Math.cos(turn)),
    y: 0,
    z: centre.z - EQUINE_FOAL_NURSE.radius * Math.sin(turn),
  };
  const across: number = before.x - from.x;
  const radius: number = Math.abs(across) / 2;
  const straight: number = before.z - from.z - 2 * radius;
  if (straight < 0)
    return { success: false, value: born, errors: [createArchetypeError({
      kind: "site", archetype: foal.archetype, axis: "suckle", value: straight,
      path: "$input.suckle",
      reason: `The foal stands ${-straight} m too near the udder to walk around to the flank.`,
      fix: "Place the foal farther behind the mare before requesting the approach.",
      location: { point: stood.placement.translation },
    })] };
  const ahead: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    stood.placement.rotation,
    { x: 0, y: 0, z: 1 },
  );
  const sign: number = across >= 0 ? 1 : -1;
  const planned = AutoMovieArchetypeQuadruped.ride(
      foal,
      {
        start: {
          x: stood.placement.translation.x,
          z: stood.placement.translation.z,
          heading: (Math.atan2(ahead.x, ahead.z) * 180) / Math.PI,
        },
        cruise: EQUINE_FOAL_NURSE.speed,
        startSpeed: 0,
        endSpeed: 0,
        acceleration: 2,
        deceleration: 2,
        startFromStanding: true,
        legs: [
          { kind: "turn", radius, angle: sign * 90 },
          { kind: "turn", radius, angle: -sign * 90 },
          ...(straight > 0
            ? [{ kind: "straight" as const, length: straight }]
            : []),
          {
            kind: "turn",
            radius: EQUINE_FOAL_NURSE.radius,
            angle: -outward * EQUINE_FOAL_NURSE.turn,
          },
        ],
      },
      "walk",
    );
  if (!planned.success) return { ...planned, value: born };
  const approach: AutoMovieArchetypeRide.IRide<Id, Dimension> = planned.value;
  function at(
    t: number,
  ): AutoMovieArchetypeRide.ISample<Id, Dimension> {
    return t < both ? born.at(t) : approach.at(t - both);
  }
  const walked: AutoMovieArchetypeRide.IRide<Id, Dimension> = {
    plan: born.plan,
    duration: both + approach.duration,
    instants: [
      ...born.instants,
      ...approach.instants.map(
        (instant: AutoMovieArchetypeRide.IRideInstant): AutoMovieArchetypeRide.IRideInstant => ({
          ...instant,
          time: instant.time + both,
        }),
      ),
    ],
    at,
    frame: (id: Id, t: number): IAutoMovieTransform => {
      const sample: AutoMovieArchetypeRide.ISample<Id, Dimension> =
        at(t);
      return AutoMovieArchetypeFrame.compose(
        sample.placement,
        sample.archetype.affordance(id).frame,
      );
    },
  };
  // It walks up with its head lowered, then reaches from that carriage up to the udder, its trajectory planned around the mare.
  const arrive: number = walked.duration + EQUINE_FOAL_NURSE.settle;
  const layered = AutoMovieArchetypeEquineExpression.layer(foal, walked, [
    {
      kind: "carriage",
      carriage: "doze",
      from: both,
      to: arrive,
      ease: Math.min(EQUINE_FOAL_NURSE.ease, (arrive - both) / 4),
    },
    sucklingEquineFoalArchetype(lying, {
      from: arrive,
      to: arrive + 2 * EQUINE_FOAL_NURSE.ease + nurse.duration,
      ease: EQUINE_FOAL_NURSE.ease,
    }),
  ]);
  const warnings: IAutoMovieArchetypeError[] = [...(planned.warnings ?? []), ...(layered.warnings ?? [])];
  const advisory = warnings.length === 0 ? {} : { warnings };
  return layered.success ? { ...layered, ...advisory } : { ...layered, value: walked, ...advisory };
}
