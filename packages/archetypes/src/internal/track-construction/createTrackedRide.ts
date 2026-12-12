import type {
  IAutoMovieEnvironmentItem,
  IAutoMovieAffordance,
  IAutoMovieClip,
  IAutoMovieEnvironmentContribution,
  IAutoMovieEnvironmentModule,
  IAutoMovieError,
  IAutoMovieModel,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionPose,
  IAutoMoviePropSpec,
  IAutoMovieSurface,
  IAutoMovieTrackedRide,
  IAutoMovieTransform,
} from "@automovie/interface";
import { AutoMovieEngineMotionClip } from "@automovie/engine";

import { composeContactFramesRigidContactFrames } from "../articulated-placement/composeContactFramesRigidContactFrames";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import type { ITrackedRidePlacedStop } from "./ITrackedRidePlacedStop";
import { TRACKED_RIDE_LEVEL_TOLERANCE } from "./TRACKED_RIDE_LEVEL_TOLERANCE";
import { createTrackedRails } from "./createTrackedRails";
import { createTrackedRidePlatform } from "./createTrackedRidePlatform";
import { placeTrackedRideDistance } from "./placeTrackedRideDistance";
import { prepareTrackedRideKeys } from "./prepareTrackedRideKeys";
import { prepareTrackedRideRailDistance } from "./prepareTrackedRideRailDistance";

/**
 * Place a path, its moving car and its usable waiting platforms as one
 * module.
 *
 * The route's geometric clock runs in metres. The film clock linearly advances
 * through the author's distance marks, inserting a clip key wherever a rail
 * station or distance mark is reached. Both the ordinary object motion reader
 * and the rider's carrier reader can sample the returned clip with
 * `prepareBakedTransformFromClipsAt`. Between the keys, the motion uses linear
 * translation and quaternion interpolation, the same approximation in both
 * views; its centre lies on the sampled path and its border rails interpolate
 * corresponding cross sections. Named stops are static anchors. The exported
 * carrier-affordance anchors describe the initial pose.
 *
 * @param input Path, rigid car with a named threshold and rider contact, time
 *   marks, and named held stops.
 * @returns A module that places the rail, car and usable platforms or reports
 *   the gauge, timing, car or boarding input that cannot be placed.
 */
export function createTrackedRide(
  input: IAutoMovieTrackedRide,
): IAutoMovieEnvironmentItem["use"] {
  const findings: IAutoMovieError[] = [];
  const path: IAutoMovieTrackedRide["path"] = input.path;
  const gauge: number = input.gauge ?? 1.2;
  if (gauge <= 0.1)
    reject("gauge", gauge, "Tracked ride gauge must be wider than the 0.1 m rail",
      "Choose a gauge wider than 0.1 m.");

  const schedule: IAutoMovieTrackedRide.IMark[] = input.schedule.map(
    (mark: IAutoMovieTrackedRide.IMark): IAutoMovieTrackedRide.IMark => ({
      ...mark,
    }),
  );
  const beforeSchedule: number = findings.length;
  if (schedule.length < 2 || schedule[0]!.time !== 0)
    reject("schedule", schedule,
      "Tracked ride expects at least two time marks, starting at zero",
      "Start the schedule at zero and give at least one later mark.",
    );
  for (const [index, mark] of schedule.entries()) {
    if (index > 0 && mark.time <= schedule[index - 1]!.time)
      reject(`schedule[${index}].time`, mark.time,
        `Tracked ride schedule[${index}] time must increase finitely`,
        "Set this time after the preceding mark.",
      );
    if (mark.distance < 0 || mark.distance > path.length)
      reject(`schedule[${index}].distance`, mark.distance,
        `Tracked ride schedule[${index}] distance falls outside the path`,
        `Give a distance from zero to ${path.length} m.`,
      );
  }

  const clockValid: boolean = findings.length === beforeSchedule;
  const stopDistances: Set<number> = new Set<number>();
  for (let i: number = 1; i < schedule.length; ++i)
    if (schedule[i]!.distance === schedule[i - 1]!.distance)
      stopDistances.add(placeTrackedRideDistance(path, schedule[i]!.distance));
  const stops: [string, number][] = Object.entries(input.stops);
  if (stops.length === 0)
    reject("stops", input.stops, "Tracked ride needs a named boarding stop",
      "Name a stop at a scheduled dwell.");
  for (const [name, distance] of stops) {
    if (name.trim().length === 0 || name.includes("/"))
      reject("stops", name,
        `Tracked ride stop "${name}" must be one nonblank path segment`,
        "Choose a one-segment stop name.",
      );
    if (clockValid && !stopDistances.has(placeTrackedRideDistance(path, distance)))
      reject(`stops.${name}`, distance,
        `Tracked ride stop "${name}" needs a scheduled dwell at ${distance} m`,
        "Add two consecutive schedule marks at the stop's distance.",
      );
  }

  const car: IAutoMovieModel = structuredClone(input.car);
  if (car.origin !== "generated" || car.skeleton !== null)
    reject("car", car.id, "Tracked ride car must be a generated rigid model",
      "Use a generated rigid car without a skeleton.");
  const boarding: IAutoMovieAffordance | undefined = car.affordances?.find(
    (contact: IAutoMovieAffordance): boolean => contact.id === input.boarding,
  );
  if (
    boarding?.kind !== "surface" ||
    boarding.width === undefined ||
    boarding.width <= 0 ||
    Math.abs(boarding.frame.translation.x) <= TRACKED_RIDE_LEVEL_TOLERANCE
  )
    reject("boarding", input.boarding,
      `Tracked ride boarding "${input.boarding}" must be a dimensioned surface on a car side`,
      "Name a boarding surface on the side of the car with a positive width.",
    );
  if (
    !(car.affordances ?? []).some(
      (contact: IAutoMovieAffordance): boolean =>
        contact.kind === "seat" ||
        contact.kind === "handle" ||
        contact.kind === "bar",
    )
  )
    reject("car.affordances", car.affordances, "Tracked ride car needs a named seat, handle or bar",
      "Give riders a named support or hand contact.");

  const timed: ReturnType<typeof prepareTrackedRideKeys> | undefined =
    clockValid ? prepareTrackedRideKeys(path.stations, schedule) : undefined;
  if (timed?.success === false) findings.push(...timed.errors);
  if (findings.length !== 0 || !timed?.success || boarding?.width === undefined)
    return (): IAutoMovieEnvironmentModule.IResult => ({
      success: false, value: null, errors: findings, warnings: timed?.warnings,
    });
  const boardingWidth: number = boarding.width;
  const samples: IAutoMovieTrackedRide.IMark[] = timed.value;
  const times: number[] = samples.map((key: IAutoMovieTrackedRide.IMark): number => key.time);
  const rail: (t: number) => number = prepareTrackedRideRailDistance(samples);
  const instants: IAutoMovieMotionEntityPlan.IInstant[] = times.map(
    (time: number, index: number): IAutoMovieMotionEntityPlan.IInstant => ({ name: `railKey${index + 1}`, time }),
  );
  return (
    context: IAutoMovieEnvironmentModule.IContext,
  ): IAutoMovieEnvironmentModule.IResult => {
    const scopedCar: IAutoMovieModel = {
      ...structuredClone(car),
      id: `${context.id}/carrier`,
    };
    const prop: IAutoMoviePropSpec = {
      node: scopedCar.id,
      model: scopedCar,
      articulation: null,
    };

    /**
     * Compose the same local path with the occurrence's assigned world frame.
     */
    function at(distance: number): IAutoMovieTransform {
      return composeContactFramesRigidContactFrames(
        context.frame,
        path.frame(distance),
      );
    }

    const first: IAutoMovieTransform = at(samples[0]!.distance);
    const rails: IAutoMovieModel = createTrackedRails(
      `${context.id}/track`,
      path,
      gauge,
    );
    const clip: IAutoMovieClip = AutoMovieEngineMotionClip.entityPlanToClip({
      id: `${scopedCar.id}/travel`,
      name: "Tracked ride travel",
      node: scopedCar.id,
      sampleRate: null,
      plan: {
        start: times[0]!,
        end: times[times.length - 1]!,
        instants,
        pose: (t: number): IAutoMovieMotionPose => {
          const { translation, rotation }: IAutoMovieTransform = at(rail(t));
          return {
            root: { position: translation, rotation },
            links: {},
            travels: {},
          };
        },
      },
    });
    const anchors: Record<string, IAutoMovieTransform> = Object.fromEntries(
      (scopedCar.affordances ?? []).map(
        (contact: IAutoMovieAffordance): [string, IAutoMovieTransform] => [
          `carrier/${contact.id}`,
          composeContactFramesRigidContactFrames(first, contact.frame),
        ],
      ),
    );
    const platforms: Map<number, ITrackedRidePlacedStop> = new Map();
    const errors: IAutoMovieError[] = [];
    const warnings: IAutoMovieError[] = [...(timed.warnings ?? [])];
    const refused: Set<number> = new Set();
    for (const [name, distance] of stops) {
      const position: number = placeTrackedRideDistance(path, distance);
      if (refused.has(position)) continue;
      const existing: ITrackedRidePlacedStop | undefined = platforms.get(position);
      if (existing !== undefined) {
        anchors[`stops/${name}`] = existing.threshold;
        continue;
      }
      const root: IAutoMovieTransform = at(position);
      const threshold: IAutoMovieTransform =
        composeContactFramesRigidContactFrames(root, boarding.frame);
      const platform: ReturnType<typeof createTrackedRidePlatform> = createTrackedRidePlatform(
        `${context.id}/stops/${name}`, root, threshold, boarding, boardingWidth,
      );
      warnings.push(...(platform.warnings ?? []));
      if (!platform.success) {
        refused.add(position);
        errors.push(...platform.errors);
        continue;
      }
      platforms.set(position, { surface: platform.value, threshold });
      anchors[`stops/${name}`] = threshold;
    }
    const surfaces: IAutoMovieSurface[] = [...platforms.values()].map(
      ({ surface }: ITrackedRidePlacedStop): IAutoMovieSurface => surface,
    );
    const value: IAutoMovieEnvironmentContribution = {
      anchors,
      models: [rails, scopedCar],
      set: [
        {
          node: rails.id,
          model: rails.id,
          position: context.frame.translation,
          rotation: context.frame.rotation,
        },
        {
          node: scopedCar.id,
          model: scopedCar.id,
          position: first.translation,
          rotation: first.rotation,
        },
      ],
      props: [prop],
      ...(surfaces.length === 0 ? {} : { spaces: [
        {
          id: `${context.id}/platforms`,
          surfaces,
          walkable: surfaces.map(
            (surface: IAutoMovieSurface): string => surface.id,
          ),
        },
      ] }),
      objectMotions: [clip],
    };
    return errors.length === 0 ? { success: true, value, warnings } : { success: false, value, errors, warnings };
  };

  function reject(axis: string, value: unknown, reason: string, fix: string): void {
    findings.push(...refuseArchetypeOperation({
      kind: "parameter", archetype: "trackedRide", axis, value, reason, fix,
    }).errors);
  }
}
