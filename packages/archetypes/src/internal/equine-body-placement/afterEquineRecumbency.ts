import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieModelPart,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { preparePoseQuadrupedRestFloor } from "../quadruped-footing/preparePoseQuadrupedRestFloor";
import type { IEquineRecumbencyCue } from "./IEquineRecumbencyCue";
import { prepareEquineBlend } from "./prepareEquineBlend";

/**
 * Lie a halted horse on its side with its limbs extended, then raise it.
 * @param animal The equid at rest, as its producer built it.
 * @param ride Its ride, halted where it lies.
 * @param cue When and how.
 * @returns The ride with the recumbency over its halt. If the authored clock
 *   cannot be admitted, the source ride remains available.
 */
export function afterEquineRecumbency<Id extends string, D extends string>(
  animal: AutoMovieArchetype<Id, D>,
  ride: AutoMovieArchetypeRide.IRide<Id, D>,
  cue: IEquineRecumbencyCue,
): IAutoMovieResult<AutoMovieArchetypeRide.IRide<Id, D>, IAutoMovieArchetypeError> {
  const errors: IAutoMovieArchetypeError[] = [];
  if (cue.from < ride.duration)
    refuse("from", cue.from, `Start once the ride has halted at ${ride.duration} s.`);
  if (cue.down <= 0) refuse("down", cue.down, "Use positive down seconds.");
  if (cue.hold < 0) refuse("hold", cue.hold, "Use nonnegative hold seconds.");
  if (errors.length !== 0) return { success: false, value: ride, errors };
  const down: number = cue.from + cue.down;
  const rise: number = down + cue.hold;
  const end: number = rise + cue.down;
  if (!(cue.from < down && down <= rise && rise < end)) {
    refuse("down", cue.down, "Use transition times that remain distinct on the recumbency clock.");
    return { success: false, value: ride, errors };
  }
  const halt: AutoMovieArchetypeRide.ISample<Id, D> = ride.at(ride.duration);
  const trunk: IAutoMovieModelPart = halt.archetype.parts.find(
    (part: IAutoMovieModelPart): boolean => part.id === "trunk",
  )!;
  const pivot: IAutoMovieVector3 = AutoMovieArchetypeFrame.point(
    halt.placement,
    trunk.transform!.translation,
  );
  const along: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    halt.placement.rotation,
    { x: 0, y: 0, z: 1 },
  );
  const turn: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle(
    AutoMovieEngineVector3.normalize({ x: along.x, y: 0, z: along.z }),
  )(cue.side === "left" ? -90 : 90);
  const turned: IAutoMovieTransform = {
    ...halt.placement,
    rotation: AutoMovieEngineQuaternion.normalize(
      AutoMovieEngineQuaternion.multiply(turn, halt.placement.rotation),
    ),
    translation: AutoMovieEngineVector3.add(
      pivot,
      AutoMovieEngineQuaternion.rotateVector(
        turn,
        AutoMovieEngineVector3.subtract(halt.placement.translation, pivot),
      ),
    ),
  };
  const posed: AutoMovieArchetype<Id, D> = halt.archetype;
  const floors: ReturnType<typeof preparePoseQuadrupedRestFloor> =
    preparePoseQuadrupedRestFloor(posed);
  const lowest: number = Math.min(
    ...posed.parts.map(
      (part: IAutoMovieModelPart, index: number): number =>
        part.transform === null
          ? Infinity
          : floors[index]!(part, AutoMovieArchetypeFrame.compose(turned, part.transform)),
    ),
  );
  const lying: IAutoMovieTransform = {
    ...turned,
    translation: AutoMovieEngineVector3.add(turned.translation, {
      x: 0,
      y: -lowest,
      z: 0,
    }),
  };
  const { share: eased }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const blend: ReturnType<typeof prepareEquineBlend<Id, D>> =
    prepareEquineBlend(halt.archetype, halt.archetype);
  function at(t: number): AutoMovieArchetypeRide.ISample<Id, D> {
    if (t <= cue.from || t >= end) return ride.at(Math.min(t, ride.duration));
    const share: number = eased(
      t < down
        ? (t - cue.from) / cue.down
        : t < rise
          ? 1
          : (end - t) / cue.down,
    );
    return {
      archetype:
        share >= 1
          ? halt.archetype
          : blend(halt.placement, lying, share),
      placement: AutoMovieArchetypeFrame.copy(lying),
      trajectory: halt.trajectory,
    };
  }
  const value: AutoMovieArchetypeRide.IRide<Id, D> = {
    plan: ride.plan,
    duration: end,
    instants: [
      ...ride.instants,
      { time: down, label: "lie:down" },
      { time: rise, label: "lie:rise" },
      { time: end, label: "lie:standing" },
    ].sort((p: AutoMovieArchetypeRide.IRideInstant, q: AutoMovieArchetypeRide.IRideInstant): number => p.time - q.time),
    at,
    frame: (id: Id, t: number): IAutoMovieTransform => {
      const sample: AutoMovieArchetypeRide.ISample<Id, D> = at(t);
      return AutoMovieArchetypeFrame.compose(
        sample.placement,
        sample.archetype.affordance(id).frame,
      );
    },
  };
  return { success: true, value };

  function refuse(axis: string, value: number, fix: string): void {
    errors.push(createArchetypeError({
      kind: "parameter", archetype: animal.archetype, axis, value,
      path: `$input.${axis}`,
      reason: `The recumbency cannot be prepared with this ${axis}.`, fix,
    }));
  }
}
