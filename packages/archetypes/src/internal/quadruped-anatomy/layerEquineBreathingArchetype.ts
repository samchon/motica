import {
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineMatrix4,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieArchetypeError,
  IAutoMovieModelPart,
  IAutoMovieQuaternion,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeEquineBreathing } from "../../animals/AutoMovieArchetypeEquineBreathing";
import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { reportArchetypeRideArticulation } from "../articulated-placement/reportArchetypeRideArticulation";
import type { IQuadrupedCarriageOfResult } from "../quadruped-placement/IQuadrupedCarriageOfResult";
import { admitQuadrupedCarriage } from "../quadruped-placement/admitQuadrupedCarriage";
import { admitQuadrupedRecord } from "../quadruped-placement/admitQuadrupedRecord";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import { EQUINE_BREATHING_FLARE } from "./EQUINE_BREATHING_FLARE";
import { EQUINE_BREATHING_REST_RATE } from "./EQUINE_BREATHING_REST_RATE";
import { EQUINE_BREATHING_STRIDE_DEPTH } from "./EQUINE_BREATHING_STRIDE_DEPTH";
import type { IQuadrupedBarrelSection } from "./IQuadrupedBarrelSection";
import { admitEquineBreathing } from "./admitEquineBreathing";
import { equineBreathingDisplay } from "./equineBreathingDisplay";
import { grownQuadrupedBarrel } from "./grownQuadrupedBarrel";
import { prepareClockEquineBreathing } from "./prepareClockEquineBreathing";
import { widenedEquineBreathing } from "./widenedEquineBreathing";

/** Layer breathing over an equid's ride. */
export function layerEquineBreathingArchetype<Id extends string, D extends string>(
  animal: AutoMovieArchetype<Id, D>,
  ride: AutoMovieArchetypeRide.IRide<Id, D>,
  options: AutoMovieArchetypeEquineBreathing.IOptions,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeEquineBreathing.IRide<Id, D>> {
  const efforts: AutoMovieArchetype.IAdmission<readonly AutoMovieArchetypeEquineBreathing.IEffort[]> =
    admitEquineBreathing(animal.archetype, options.efforts ?? []);
  if (!efforts.success) return efforts;
  const admitted: AutoMovieArchetype.IAdmission<AutoMovieArchetypeQuadruped.IRecord> =
    admitQuadrupedRecord(animal);
  if (!admitted.success) return admitted;
  const record: AutoMovieArchetypeQuadruped.IRecord = admitted.value;
  const bound: AutoMovieArchetype.IAdmission<IQuadrupedCarriageOfResult> =
    admitQuadrupedCarriage(animal, record.species);
  if (!bound.success) return bound;
  const carriers: IQuadrupedCarriageOfResult = bound.value;
  const landings: readonly number[] = ride.instants
    .filter(
      (instant: AutoMovieArchetypeRide.IRideInstant): boolean =>
        instant.label === "leftForeOn",
    )
    .map(
      (instant: AutoMovieArchetypeRide.IRideInstant): number => instant.time,
    );
  // Each gait change is parsed once into its time and whether its breath locks 1:1 to the stride at the canter and gallop (Attenburrow 1982; Lafortuna et al. 1996, J Exp Biol 166:19).
  const changes: readonly { time: number; locked: boolean }[] = ride.instants
    .filter((instant: AutoMovieArchetypeRide.IRideInstant): boolean =>
      instant.label.startsWith("gait:"),
    )
    .map(
      (
        instant: AutoMovieArchetypeRide.IRideInstant,
      ): { time: number; locked: boolean } => {
        const gait: string | undefined = instant.label.split("-")[1];
        return {
          time: instant.time,
          locked: gait === "canter" || gait === "gallop",
        };
      },
    );
  const firstLocked: boolean =
    options.gait === "canter" || options.gait === "gallop";
  const changed: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      changes.length,
      (index: number): number => changes[index]!.time,
    );
  const landed: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      landings.length,
      (index: number): number => landings[index]!,
    );

  // The display ribcage owns expansion. Collision and mass stay on the trunk.
  const display: AutoMovieArchetypeQuadruped.IBreathingDisplay | undefined =
    equineBreathingDisplay(animal);
  const ribcage: number = animal.parts.findIndex(
    (part: IAutoMovieModelPart): boolean => part.id === display?.ribcage,
  );
  if (display === undefined || ribcage === -1)
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype: animal.archetype,
      axis: "breathing.ribcage",
      value: animal.id,
      reason: "an equid's coat needs its dedicated breathing joint",
      fix: "Construct the equid with the current stock horse, pony, donkey or mule producer.",
    });
  const section: IQuadrupedBarrelSection = record.barrel.trunk.section;
  const ribcageId: string = display.ribcage;
  const nostril: readonly boolean[] = animal.parts.map(
    (part: IAutoMovieModelPart): boolean =>
      display.nostrils.includes(part.id),
  );
  const carried: readonly boolean[] = animal.parts.map(
    (part: IAutoMovieModelPart, place: number): boolean =>
      place !== ribcage && part.id !== "withers" && carriers.parts[place] === "trunk",
  );
  const carriedContacts: readonly boolean[] = animal.affordances.map(
    (_contact: IAutoMovieAffordance, place: number): boolean =>
      carriers.contacts[place] === "trunk",
  );

  const clock: (t: number) => AutoMovieArchetypeEquineBreathing.IBreath =
    prepareClockEquineBreathing(efforts.value);

  function breath(t: number): AutoMovieArchetypeEquineBreathing.IBreath {
    const last: { time: number; locked: boolean } | undefined =
      changes[changed(t) - 1];
    const locked: boolean = last === undefined ? firstLocked : last.locked;
    const after: number = landed(t);
    const previous: number | undefined = landings[after - 1];
    const next: number | undefined = landings[after];
    const free: AutoMovieArchetypeEquineBreathing.IBreath = clock(t);
    if (locked && previous !== undefined && next !== undefined)
      return {
        phase: (t - previous) / (next - previous),
        rate: 60 / (next - previous),
        depth: Math.max(EQUINE_BREATHING_STRIDE_DEPTH, free.depth),
        locked: true,
      };
    return free;
  }

  function at(t: number): AutoMovieArchetypeRide.ISample<Id, D> {
    return expandedAt(t) ?? ride.at(t);
  }

  /** Pose an expanded ribcage and leave idle reads to the base ride. */
  function expandedAt(t: number): AutoMovieArchetypeRide.ISample<Id, D> | undefined {
    const now: AutoMovieArchetypeEquineBreathing.IBreath = breath(t);
    const full: number = (1 + Math.cos(2 * Math.PI * now.phase)) / 2;
    const growth: number = now.depth * full;
    if (growth === 0) return undefined;
    const base: AutoMovieArchetypeRide.ISample<Id, D> = ride.at(t);
    const flare: number =
      EQUINE_BREATHING_FLARE.widen *
      full *
      Math.min(
        1,
        Math.max(
          0,
          (now.rate - EQUINE_BREATHING_REST_RATE) /
            (EQUINE_BREATHING_FLARE.rate - EQUINE_BREATHING_REST_RATE),
        ),
      );
    const model: AutoMovieArchetype<Id, D> = base.archetype;
    const posed: IAutoMovieModelPart | undefined = model.parts[ribcage];
    if (posed === undefined || posed.id !== ribcageId || posed.transform === null) {
      const error: IAutoMovieArchetypeError = createArchetypeError({
        kind: "articulation",
        archetype: model.archetype,
        axis: "breathing.ribcage",
        value: posed?.id,
        reason: "A breathing ride must carry its display ribcage",
        fix: "Use a posed horse with the prepared display ribcage.",
        location: { filmTime: t },
      });
      return reportArchetypeRideArticulation(base, model, [error]);
    }
    const frame: IAutoMovieTransform = posed.transform;
    const grown: IQuadrupedBarrelSection = grownQuadrupedBarrel(
      section,
      growth,
    );
    const stretch: IAutoMovieVector3 = {
      x: grown.halfWidth / section.halfWidth,
      y: 1,
      z: grown.halfDepth / section.halfDepth,
    };
    const expanded: IAutoMovieTransform = {
      ...frame,
      scale: {
        x: frame.scale.x * stretch.x,
        y: frame.scale.y,
        z: frame.scale.z * stretch.z,
      },
    };
    const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
      frame.rotation,
    );
    const local: number[] = AutoMovieEngineMatrix4.compose(
      AutoMovieEngineQuaternion.rotateVector(
        inverse, AutoMovieEngineVector3.scale(frame.translation, -1),
      ),
      inverse,
      AutoMovieArchetypeFrame.UNIT,
    );
    const carry: number[] = AutoMovieEngineMatrix4.multiply(
      AutoMovieEngineMatrix4.compose(frame.translation, frame.rotation, stretch),
      local,
    );

    /** Move a carried origin with its parent while keeping the fitting rigid. */
    function outward(origin: IAutoMovieTransform): IAutoMovieTransform {
      return {
        ...origin,
        translation: AutoMovieEngineMatrix4.transformPoint(carry, origin.translation),
      };
    }
    const parts: IAutoMovieModelPart[] = model.parts.map(
      (part: IAutoMovieModelPart, index: number): IAutoMovieModelPart => {
        if (index === ribcage) return { ...part, transform: expanded };
        if (nostril[index] === true) return widenedEquineBreathing(part, flare);
        if (carried[index] === true && part.transform !== null)
          return { ...part, transform: outward(part.transform) };
        return part;
      },
    );
    const frames: IAutoMovieTransform[] = model.affordances.map(
      (contact: IAutoMovieAffordance, index: number): IAutoMovieTransform =>
        carriedContacts[index] === true
          ? outward(contact.frame)
          : AutoMovieArchetypeFrame.copy(contact.frame),
    );
    return reportArchetypeRideArticulation(base, model.reposed(parts, frames));
  }
  const value: AutoMovieArchetypeEquineBreathing.IRide<Id, D> = {
    plan: ride.plan,
    duration: ride.duration,
    instants: ride.instants,
    at,
    breath,
    frame: (id: Id, t: number): IAutoMovieTransform => {
      const sample: AutoMovieArchetypeRide.ISample<Id, D> | undefined = expandedAt(t);
      if (sample === undefined) return ride.frame(id, t);
      return AutoMovieArchetypeFrame.compose(
        sample.placement,
        sample.archetype.affordance(id).frame,
      );
    },
  };
  return { success: true, value };
}
