import {
  AutoMovieEngineEntity,
  AutoMovieEngineMotionTrajectoryPlanner,
} from "@automovie/engine";
import type {
  IAutoMovieEntity,
  IAutoMovieModel,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionGround,
  IAutoMovieError,
  IAutoMovieResult,
  IAutoMovieMotionPose,
  IAutoMovieMotionTrajectory,
  IAutoMovieVehicle,
} from "@automovie/interface";
import { AutoMovieMotionVehicle } from "@automovie/motions";
import type { ArchetypeRegistry } from "../../archetypes/ArchetypeRegistry";
import { PlaygroundConstraintRefusal } from "./PlaygroundConstraintRefusal";

/**
 * Drive a vehicle archetype along a trajectory by the vehicle law
 * (`AutoMovieMotionVehicle.drive`) over the archetype's entity
 * (`AutoMovieEngineEntity.fromModel`), as the playground's ride reader.
 *
 * The trajectory is planned by the engine (`AutoMovieEngineMotionTrajectoryPlanner`), so a
 * trajectory the vehicle cannot follow, such as a bend tighter than its lock or its
 * lean allows, is refused before the take plays. Each film second reads the
 * plan's root as the vehicle's placement and its link travels as the
 * archetype's articulation state, every link being the articulation of its own
 * id. The ride's instants are the plan's: the trajectory's and those its vehicle
 * adds, such as a crank's top dead centres.
 *
 * @param model The vehicle archetype at rest.
 * @param vehicle Its vehicle sheet, such as `AutoMovieArchetypeCar.vehicle`'s.
 * @param trajectory The trajectory its root follows.
 * @param subject The placed subject named in a refusal.
 * @param surface The carrier's moving support surface, when authored.
 * @returns The prepared ride or the trajectory or vehicle findings.
 */
export function playgroundVehicleDrive(
  model: IAutoMovieModel,
  vehicle: IAutoMovieVehicle,
  trajectory: IAutoMovieMotionTrajectory.ITrajectory,
  subject: string,
  surface?: (time: number) => IAutoMovieMotionGround,
): IAutoMovieResult<ArchetypeRegistry.IRide, IAutoMovieError, null> {
  const route = PlaygroundConstraintRefusal.located(
    AutoMovieEngineMotionTrajectoryPlanner.plan(trajectory),
    subject,
  );
  if (!route.success) return { ...route, value: null };
  const entity: IAutoMovieEntity = AutoMovieEngineEntity.fromModel(model);
  const planned = PlaygroundConstraintRefusal.located(
    AutoMovieMotionVehicle.drive({
      entity,
      vehicle,
      trajectory: route.value,
      ...(surface === undefined ? {} : { surface }),
    }),
    subject,
  );
  const warnings = [...(route.warnings ?? []), ...(planned.warnings ?? [])];
  if (!planned.success) return { ...planned, value: null, warnings };
  return { ...planned, value: playgroundVehicleDrive.ride(planned.value), warnings };
}

export namespace playgroundVehicleDrive {
  /** Adapt the placed vehicle plan to the shared ride sample. */
  export function ride(plan: IAutoMovieMotionEntityPlan): ArchetypeRegistry.IRide {
    return {
      plan,
      at: (seconds: number): ArchetypeRegistry.ISample => {
        const pose: IAutoMovieMotionPose<string> = plan.pose(seconds);
        return {
          placement: {
            translation: pose.root.position,
            rotation: pose.root.rotation,
            scale: { x: 1, y: 1, z: 1 },
          },
          state: pose.travels,
        };
      },
      instants: plan.instants.map(({ name, time }) => ({ label: name, seconds: time })),
    };
  }
}
