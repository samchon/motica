import * as archetypes from "@automovie/archetypes";
import {
  AutoMovieEngineEntity,
  AutoMovieEngineMotionTrajectoryPlanner,
} from "@automovie/engine";
import type {
  AutoMovieQuadrupedLink,
  IAutoMovieAffordance,
  IAutoMovieError,
  IAutoMovieResult,
  IAutoMovieEntity,
  IAutoMovieMotionTrajectory,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionPose,
  IAutoMovieRigidTransform,
  IAutoMovieTransform,
} from "@automovie/interface";
import { AutoMovieMotionLegged } from "@automovie/motions";

import type { ArchetypeRegistry } from "../../archetypes/ArchetypeRegistry";
import { PlaygroundConstraintRefusal } from "./PlaygroundConstraintRefusal";

/**
 * Move a quadruped archetype along a trajectory by the legged law
 * (`AutoMovieMotionLegged.move`) over the animal's entity
 * (`AutoMovieArchetypeQuadrupedEntity.of`), as the playground's ride reader.
 *
 * The trajectory is planned by the engine (`AutoMovieEngineMotionTrajectoryPlanner`), and the
 * animal's own species table times its footfalls at its withers height, hip
 * height, mass and tempo, so a trajectory its gaits cannot cover is refused before
 * the take plays. Each film second reads the plan's root as the animal's
 * placement and draws the animal at the plan's pose
 * (`AutoMovieEngineEntity.prepareDraw`), its neck nodding, as an archetype re-posed
 * with its contacts moved by the links their sites ride, so a rider reads the
 * saddle where the animal carries it. The ride's instants are the plan's: the
 * trajectory's and the footfalls'.
 *
 * @param animal The quadruped archetype at rest.
 * @param trajectory The trajectory its root follows.
 * @param subject The placed animal's identity in the composition.
 * @returns The prepared ride or the trajectory or gait findings.
 */
export function playgroundLeggedMove(
  animal: archetypes.AutoMovieArchetype<string, string>,
  trajectory: IAutoMovieMotionTrajectory.ITrajectory,
  subject: string,
): IAutoMovieResult<ArchetypeRegistry.IRide, IAutoMovieError, null> {
  const result = playgroundLeggedMove.prepare(animal, trajectory, subject);
  if (!result.success) return result;
  const { plan, prepared, restLinks } = result.value;
  const draw = AutoMovieEngineEntity.prepareDrawFromLinks(animal, prepared.entity, restLinks);
  const value: ArchetypeRegistry.IRide = {
    plan,
    at: (seconds: number): ArchetypeRegistry.ISample => {
      const pose: IAutoMovieMotionPose<AutoMovieQuadrupedLink> =
        plan.pose(seconds);
      // Each contact moves with the link its site rides; one the entity does
      // not carry keeps its rest frame.
      const posed: IAutoMovieEntity.IPosed<AutoMovieQuadrupedLink, string> =
        prepared.pose({ root: ORIGIN, links: pose.links, travels: pose.travels });
      const frames: IAutoMovieTransform[] = animal.affordances.map(
        (affordance: IAutoMovieAffordance): IAutoMovieTransform => {
          const site: IAutoMovieRigidTransform | undefined = posed.sites[affordance.id];
          return site === undefined
            ? affordance.frame
            : {
                translation: site.position,
                rotation: site.rotation,
                scale: affordance.frame.scale,
              };
        },
      );
      return {
        placement: {
          translation: pose.root.position,
          rotation: pose.root.rotation,
          scale: { x: 1, y: 1, z: 1 },
        },
        state: {},
        archetype: animal.reposed(
          draw(posed.links).parts,
          frames,
        ),
      };
    },
    instants: plan.instants.map(
      (
        instant: IAutoMovieMotionEntityPlan.IInstant,
      ): ArchetypeRegistry.IInstant => ({
        label: instant.name,
        seconds: instant.time,
      }),
    ),
  };
  return { ...result, value };
}

export namespace playgroundLeggedMove {
  /** A prepared legged route and the skeleton needed to draw it. */
  export interface IPrepared {
    plan: IAutoMovieMotionEntityPlan<AutoMovieQuadrupedLink>;
    prepared: IAutoMovieEntity.IPrepared<AutoMovieQuadrupedLink, string>;
    restLinks: Readonly<Record<AutoMovieQuadrupedLink, IAutoMovieRigidTransform>>;
  }
  /** Prepare the stock gait for its own poses and any entity following its sites. */
  export function prepare(
    animal: archetypes.AutoMovieArchetype<string, string>,
    trajectory: IAutoMovieMotionTrajectory.ITrajectory,
    subject: string,
  ): IAutoMovieResult<IPrepared, IAutoMovieError, null> {
    const planned = PlaygroundConstraintRefusal.located(
      AutoMovieEngineMotionTrajectoryPlanner.plan(trajectory),
      subject,
    );
    if (!planned.success) return { ...planned, value: null };
    const entity: IAutoMovieEntity<AutoMovieQuadrupedLink> = {
      ...archetypes.AutoMovieArchetypeQuadrupedEntity.of(animal),
      id: subject,
    };
    const prepared: IAutoMovieEntity.IPrepared<AutoMovieQuadrupedLink, string> =
      AutoMovieEngineEntity.prepare(entity);
    const restLinks = prepared.pose({ root: ORIGIN, links: {}, travels: {} }).links;
    const hip: number = restLinks.leftHindFemur.position.y;
    const dimensions: Readonly<Partial<Record<string, number>>> = animal.dimensions;
    const moved = PlaygroundConstraintRefusal.located(AutoMovieMotionLegged.move({
      table: archetypes.AutoMovieArchetypeQuadruped.species(animal).table,
      body: {
        withers: dimensions.withersHeight!,
        hip,
        mass: animal.properties.mass,
        ...(dimensions.tempo === undefined ? {} : { tempo: dimensions.tempo }),
      },
      trajectory: planned.value,
      entity,
      neck: "neck",
    }), subject);
    const warnings = [...(planned.warnings ?? []), ...(moved.warnings ?? [])];
    if (!moved.success) return { ...moved, value: null, warnings };
    return { ...moved, value: { plan: moved.value.plan, prepared, restLinks }, warnings };
  }
}

/* The model's origin as a pose's root. */
const ORIGIN: IAutoMovieRigidTransform = {
  position: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
};
