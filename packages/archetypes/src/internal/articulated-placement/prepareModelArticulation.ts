import {
  AutoMovieEngineAffordanceValidation,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieArchetypeError,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeArticulation } from "../../core/AutoMovieArchetypeArticulation";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { ARTICULATION_TURNING } from "./ARTICULATION_TURNING";
import type { IArticulationPartOwner } from "./IArticulationPartOwner";
import type { IArticulationPosedState } from "./IArticulationPosedState";
import type { IPreparedModelArticulation } from "./IPreparedModelArticulation";
import { prepareArchetypeArticulationState } from "./prepareArchetypeArticulationState";
import { prepareMotionArticulation } from "./prepareMotionArticulation";

/**
 * Index rest contacts and their part ownership for repeated articulation
 * states.
 */
export function prepareModelArticulation(
  archetype: string,
  rest: AutoMovieArchetypeArticulation.IPosed,
): IPreparedModelArticulation {
  const byId: Map<string, number> = new Map();
  const restById: Map<string, IAutoMovieAffordance> = new Map();
  const drives: number[] = [];
  const partOwners: Map<string, IArticulationPartOwner> = new Map();
  for (const [place, contact] of rest.affordances.entries()) {
    byId.set(contact.id, place);
    restById.set(contact.id, contact);
    const driven: boolean = AutoMovieArchetypeArticulation.KINDS.includes(
      contact.kind,
    );
    if (driven) drives.push(place);
    for (const part of contact.parts ?? [])
      partOwners.set(part, {
        place,
        drive: driven ? place : partOwners.get(part)?.drive,
      });
  }
  const articulations: string[] = drives.map(
    (place) => rest.affordances[place]!.id,
  );
  const admit = prepareArchetypeArticulationState(
    archetype,
    restById,
    articulations,
  );
  const contacts = rest.affordances.map((a) => {
    const own = prepareMotionArticulation(a);
    const owner: number | undefined =
      a.materialPart === undefined || own !== undefined
        ? undefined
        : partOwners.get(a.materialPart)?.drive;
    const carrier: number | undefined =
      owner ?? (a.rides === undefined ? undefined : byId.get(a.rides));
    const spindle: boolean =
      owner === undefined &&
      a.kind === "pedal" &&
      carrier !== undefined &&
      rest.affordances[carrier]!.kind === "crank";
    const leader: number | undefined =
      a.follows === undefined ? undefined : byId.get(a.follows.id);
    const follows =
      own === undefined || a.follows === undefined
        ? undefined
        : {
            id: a.follows.id,
            drive:
              leader === undefined ||
              !AutoMovieArchetypeArticulation.KINDS.includes(rest.affordances[leader]!.kind)
                ? undefined
                : {
                    place: leader,
                    read: AutoMovieEngineAffordanceValidation.prepareAffordanceFollowedTravel(
                      a.follows,
                    ),
                  },
            range: AutoMovieEngineAffordanceValidation.affordanceTravelRange(a),
          };
    return { a, own, carrier, spindle, follows };
  });
  const project = (state: ReadonlyMap<string, number>): AutoMovieArchetype.IAdmission<IArticulationPosedState> => {
    // Input refusals precede the follower traversal, which keeps drive order.
    const admitted = admit(state);
    if (!admitted.success) return admitted;
    const inputs: ReadonlyMap<string, number> = admitted.value;
    const travels: Map<string, number> = new Map();
    const travelAt: number[] = [];
    const visiting: Set<string> = new Set();
    const refused: Set<number> = new Set();
    const errors: IAutoMovieArchetypeError[] = [];
    function travelOf(place: number): number | undefined {
      if (refused.has(place)) return undefined;
      const { a, follows } = contacts[place]!;
      const known: number | undefined = travels.get(a.id);
      if (known !== undefined) return (travelAt[place] = known);
      if (follows === undefined) {
        const set: number = inputs.get(a.id) ?? 0;
        travels.set(a.id, set);
        return (travelAt[place] = set);
      }
      if (follows.drive === undefined || visiting.has(a.id)) {
        errors.push(createArchetypeError({
          kind: "articulation",
          archetype,
          axis: a.id,
          value: follows.id,
          feasible: {
            kind: "alternatives",
            values: articulations.filter(
              (id: string): boolean => id !== a.id && !visiting.has(id),
            ),
          },
          reason:
            follows.drive === undefined
              ? `"${a.id}" follows "${follows.id}", which is no articulation of this model`
              : `the chain of leaders from "${a.id}" returns to it`,
          fix: "make the follower follow an articulation that does not follow it",
        }));
        refused.add(place);
        return undefined;
      }
      visiting.add(a.id);
      const lead: number | undefined = travelOf(follows.drive.place);
      visiting.delete(a.id);
      if (lead === undefined) {
        refused.add(place);
        return undefined;
      }
      const followed: number = follows.drive.read(lead);
      const { minimum, maximum } = follows.range;
      if (
        (minimum !== null && followed < minimum) ||
        (maximum !== null && followed > maximum)
      ) {
        errors.push(createArchetypeError({
          kind: "articulation",
          archetype,
          axis: a.id,
          value: followed,
          feasible: {
            kind: "range",
            minimum,
            maximum,
            unit: ARTICULATION_TURNING.has(a.kind) ? "degrees" : "m",
          },
          reason: `"${a.id}" follows "${follows.id}" at ${lead} to ${followed}, outside its range`,
          fix: "keep the follower's rule inside its range over its leader's",
        }));
        refused.add(place);
        return undefined;
      }
      travels.set(a.id, followed);
      return (travelAt[place] = followed);
    }
    for (const drive of drives) travelOf(drive);
    if (errors.length !== 0) return refusedArchetypeConstruction(errors);

    const own: AutoMovieArchetypeFrame.IMotion[] = [];
    const total: AutoMovieArchetypeFrame.IMotion[] = [];
    function ownMotion(place: number): AutoMovieArchetypeFrame.IMotion {
      const contact = contacts[place]!;
      return (own[place] ??=
        contact.own?.(travelAt[place] ?? 0) ??
        AutoMovieArchetypeFrame.STILL);
    }
    function motionAt(place: number): AutoMovieArchetypeFrame.IMotion {
      return (total[place] ??=
        AutoMovieArchetypeFrame.chain(carried(place), ownMotion(place)));
    }
    function carried(place: number): AutoMovieArchetypeFrame.IMotion {
      const { a, carrier, spindle } = contacts[place]!;
      if (carrier === undefined) return AutoMovieArchetypeFrame.STILL;
      if (!spindle) return motionAt(carrier);
      // The crank carries the spindle around its axis without turning the plate.
      const turned: IAutoMovieVector3 = AutoMovieArchetypeFrame.move(
        ownMotion(carrier),
        a.frame,
      ).translation;
      return AutoMovieArchetypeFrame.chain(carried(carrier), {
        rotation: AutoMovieArchetypeFrame.STILL.rotation,
        translation: AutoMovieEngineVector3.subtract(
          turned,
          a.frame.translation,
        ),
      });
    }
    return { success: true, value: { travels, motion: motionAt } };
  };
  return { byId, partOwners, project };
}
