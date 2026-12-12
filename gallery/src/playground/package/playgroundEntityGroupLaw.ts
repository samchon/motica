import { AutoMovieArchetypeCart } from "@automovie/archetypes";
import {
  AutoMovieEngineEntity,
  AutoMovieEngineMotionFlight,
  AutoMovieEngineMotionPath,
  AutoMovieEngineMotionTrajectoryPlanner,
  AutoMovieEngineRigidTransform,
  type IAutoMovieEngineMotionPlan,
} from "@automovie/engine";
import type { IAutoMovieError, IAutoMovieResult, IAutoMovieMotionPose, IAutoMovieRigidTransform } from "@automovie/interface";
import { AutoMovieMotionFlock, AutoMovieMotionRail, AutoMovieMotionTraffic, AutoMovieMotionVehicle } from "@automovie/motions";
import type { SceneArchetype } from "../../scenes/package/SceneArchetype";
import type { IPlaygroundEntityGroupLaw } from "../structures/IPlaygroundEntityGroupLaw";
import { PlaygroundConstraintRefusal } from "./PlaygroundConstraintRefusal";
import { playgroundEntityLaw } from "./playgroundEntityLaw";
import { playgroundLeggedMove } from "./playgroundLeggedMove";

/** Prepare a group once and give each displayed subject its frame reader. */
export function playgroundEntityGroupLaw(
  law: IPlaygroundEntityGroupLaw,
  models: readonly SceneArchetype.Model[],
): IAutoMovieResult<readonly playgroundEntityLaw.IPlan[], IAutoMovieError, readonly (playgroundEntityLaw.IPlan | null)[] | null> {
  if (law.name === "AutoMovieMotionFlock.plan" || law.name === "AutoMovieMotionFlock.birds" ||
      law.name === "AutoMovieMotionFlock.school" || law.name === "AutoMovieMotionFlock.swarm")
    if (!Array.isArray(law.params.agents) || law.params.agents.length !== models.length)
      return PlaygroundConstraintRefusal.unavailable(
        law.subjects[0] ?? "composition", "entityMotion.groups.params.agents", law.params.agents,
        `${law.name} needs one agent per placed subject.`,
        "Describe one agent for each subject, in the same order.",
      );
  switch (law.name) {
    case "AutoMovieMotionVehicle.tow": {
      if (models.length !== 2)
        return PlaygroundConstraintRefusal.unavailable(
          law.subjects[0] ?? "composition", "entityMotion.groups.subjects", law.subjects,
          "A tow needs a harnessed leader followed by one cart.",
          "Name the leader first and one towed cart second.",
        );
      const horse = models[0]!;
      const towed = models[1]!;
      if (!playgroundEntityLaw.quadruped(horse))
        return PlaygroundConstraintRefusal.unavailable(
          law.subjects[0]!, "entityMotion.groups.subjects[0]", horse.id,
          "The tow leader needs a physical quadruped with its native gait.",
          "Use a harnessed quadruped as the first subject.",
        );
      const walking = playgroundLeggedMove.prepare(
        horse, law.params.trajectory, law.subjects[0]!,
      );
      if (!walking.success) return walking;
      const { plan, prepared, restLinks } = walking.value;
      const leader = playgroundEntityLaw.bind(horse, plan, prepared, restLinks);
      const cart = towed as Parameters<typeof AutoMovieArchetypeCart.towed>[0];
      const vehicle = PlaygroundConstraintRefusal.located(AutoMovieArchetypeCart.towed(cart), law.subjects[1]!);
      const warnings = [...(walking.warnings ?? []), ...(vehicle.warnings ?? [])];
      if (!vehicle.success) return { ...vehicle, value: [leader, null], warnings };
      const result = PlaygroundConstraintRefusal.located(AutoMovieMotionVehicle.tow({
        entity: AutoMovieEngineEntity.fromModel(cart),
        vehicle: vehicle.value,
        leader: AutoMovieEngineEntity.prepareReader(plan),
        site: "hitch",
        start: plan.start,
        end: plan.end,
      }), law.subjects[1]!);
      warnings.push(...(result.warnings ?? []));
      if (!result.success) return {
        ...result, warnings,
        value: [leader, null],
      };
      return { ...result, warnings, value: [leader, playgroundEntityLaw.bind(cart, result.value)] };
    }
    case "AutoMovieMotionFlock.plan": {
      const { goal, ...params } = law.params;
      const result = AutoMovieMotionFlock.plan({
        ...params,
        ...(goal === undefined ? {} : { goal: () => goal }),
      });
      const admitted = PlaygroundConstraintRefusal.located(result, law.subjects[0] ?? "flock");
      if (!admitted.success) return { ...admitted, value: null };
      return { ...admitted, value: admitted.value.agents.map((plan) => fromFrame(plan)) };
    }
    case "AutoMovieMotionFlock.birds": {
      const { guide, ...params } = law.params;
      const subject = law.subjects[0] ?? "flock";
      const course = PlaygroundConstraintRefusal.located(AutoMovieEngineMotionFlight.prepare(guide), subject);
      const flock = PlaygroundConstraintRefusal.located(
        AutoMovieMotionFlock.birds({ ...params, guide: course.value }),
        subject,
      );
      const warnings = [...(course.warnings ?? []), ...(flock.warnings ?? [])];
      if (!flock.success) return {
        ...flock, value: null, warnings,
        errors: [...(course.success ? [] : course.errors), ...flock.errors],
      };
      const value: playgroundEntityLaw.IPlan[] = flock.value.agents.map((plan) => fromFrame(plan));
      return course.success ? { success: true, value, warnings } : { ...course, value, warnings };
    }
    case "AutoMovieMotionFlock.school": {
      const result = AutoMovieMotionFlock.school(law.params);
      const admitted = PlaygroundConstraintRefusal.located(result, law.subjects[0] ?? "school");
      if (!admitted.success) return { ...admitted, value: null };
      return { ...admitted, value: admitted.value.agents.map((plan) => fromFrame(plan)) };
    }
    case "AutoMovieMotionFlock.swarm": {
      const result = AutoMovieMotionFlock.swarm(law.params);
      const admitted = PlaygroundConstraintRefusal.located(result, law.subjects[0] ?? "swarm");
      if (!admitted.success) return { ...admitted, value: null };
      return { ...admitted, value: admitted.value.agents.map((plan) => fromFrame(plan)) };
    }
    case "AutoMovieMotionRail.train": {
      const { cars, path, run } = law.params;
      if (cars.length !== models.length)
        return PlaygroundConstraintRefusal.unavailable(
          law.subjects[0] ?? "composition", "entityMotion.groups.params.cars", cars,
          "A train needs one set of dimensions per subject.",
          "Supply car dimensions in the same order as the placed subjects.",
        );
      const track = PlaygroundConstraintRefusal.located(
        AutoMovieEngineMotionPath.prepare(path),
        law.subjects[0] ?? "train",
      );
      if (!track.success) return { ...track, value: null };
      const result = AutoMovieMotionRail.train({
        path: track.value,
        run,
        cars: models.map((model, index) => {
          const dimensions = cars[index]!;
          return {
            ...dimensions,
            entity: AutoMovieEngineEntity.fromModel(model),
            mount: {
              position: { x: 0, y: 0, z: -dimensions.length / 2 },
              rotation: { x: 0, y: 0, z: 0, w: 1 },
            },
          };
        }),
      });
      const admitted = PlaygroundConstraintRefusal.located(result, law.subjects[0] ?? "train");
      const warnings = [...(track.warnings ?? []), ...(admitted.warnings ?? [])];
      if (!admitted.success) return { ...admitted, value: null, warnings };
      const { start, end, instants, at } = admitted.value;
      let previous: number | undefined;
      let poses: IAutoMovieMotionPose[] = [];
      const value = models.map((_model, index): playgroundEntityLaw.IPlan => ({
        start, end, instants,
        at: (seconds: number): playgroundEntityLaw.ISample => {
          if (previous !== seconds) {
            poses = at(seconds);
            previous = seconds;
          }
          return { root: poses[index]!.root, parts: [] };
        },
      }));
      return { ...admitted, value, warnings };
    }
    case "AutoMovieMotionTraffic.street": {
      const { lanes, vehicles, ...rest } = law.params;
      if (vehicles.length !== law.subjects.length ||
          vehicles.some((vehicle, index): boolean => vehicle.id !== law.subjects[index]))
        return PlaygroundConstraintRefusal.unavailable(
          law.subjects[0] ?? "composition", "entityMotion.groups.params.vehicles", vehicles.map(({ id }) => id),
          "Traffic drivers must name the subjects in their input order.",
          "Give each placed subject one vehicle with the same id, in matching order.",
        );
      const planned: Parameters<typeof AutoMovieMotionTraffic.street>[0]["lanes"][number][] = [];
      const warnings: IAutoMovieError[] = [];
      const errors: IAutoMovieError[] = [];
      for (const [index, { trajectory, ...lane }] of lanes.entries()) {
        const route = PlaygroundConstraintRefusal.located(
          AutoMovieEngineMotionTrajectoryPlanner.plan(trajectory), `lanes[${index}]`,
        );
        warnings.push(...(route.warnings ?? []));
        if (route.success) planned.push({ ...lane, trajectory: route.value });
        else errors.push(...route.errors);
      }
      if (errors.length > 0) return { success: false, value: null, errors, warnings };
      const admitted = PlaygroundConstraintRefusal.located(
        AutoMovieMotionTraffic.street({ ...rest, vehicles, lanes: planned }),
        law.subjects[0] ?? "traffic",
      );
      warnings.push(...(admitted.warnings ?? []));
      if (!admitted.success) return { ...admitted, value: null, warnings };
      const value = admitted.value.map((plan, index) => fromFrame(plan, {
        position: { x: 0, y: 0, z: -vehicles[index]!.length / 2 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      }));
      return { ...admitted, value, warnings };
    }
    default: {
      const saved = law as { name: string; subjects: string[] };
      return PlaygroundConstraintRefusal.unavailable(
        saved.subjects[0] ?? "composition", "entityMotion.groups.name", saved.name,
        "The saved group law is unavailable in this gallery.",
        "Choose an installed group law for these subjects.",
      );
    }
  }
}

function fromFrame(
  plan: IAutoMovieEngineMotionPlan,
  mount?: IAutoMovieRigidTransform,
): playgroundEntityLaw.IPlan {
  return {
    start: plan.start,
    end: plan.end,
    instants: plan.instants.map(({ label, time }) => ({ name: label, time })),
    at: (seconds: number): playgroundEntityLaw.ISample => {
      const { transform } = plan.at(seconds);
      return {
        root: mount === undefined ? transform : AutoMovieEngineRigidTransform.prepareCompose(transform)(mount),
        parts: [],
      };
    },
  };
}
