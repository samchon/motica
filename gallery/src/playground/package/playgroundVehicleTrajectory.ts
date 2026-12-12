import type { AutoMovieEngineRigidCarrierSample } from "@automovie/engine";
import * as archetypes from "@automovie/archetypes";
import { AutoMovieEngineEntity } from "@automovie/engine";
import type {
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionGround,
  IAutoMovieError,
  IAutoMovieResult,
  IAutoMovieMotionHumanProp,
  IAutoMovieRigidTransform,
  IAutoMovieTransform,
} from "@automovie/interface";
import { AutoMovieMotionVehicle } from "@automovie/motions";

import type { ArchetypeRegistry } from "../../archetypes/ArchetypeRegistry";
import type { SceneArchetype } from "../../scenes/package/SceneArchetype";
import type { IPlaygroundComposition } from "../structures/IPlaygroundComposition";
import { PlaygroundConstraintRefusal } from "./PlaygroundConstraintRefusal";
import { playgroundLeggedMove } from "./playgroundLeggedMove";
import { playgroundVehicleDrive } from "./playgroundVehicleDrive";
import type { playgroundWaterLaw } from "./playgroundWaterLaw";

/**
 * Adapt an authored vehicle or ridden-animal trajectory to the performance's native
 * moving prop and its articulation tracks. Root, grips and the take share one
 * sampled native ride. Prop tracks retain the final wheel and control
 * positions. A trajectory or a joint key at action instants the composition has not
 * placed yet has not begun or is not yet met: the vehicle holds at its start,
 * and its trajectory publishes no instants.
 *
 * @param object The vehicle and its placed trajectory.
 * @param model The same stationary archetype passed to the prop.
 * @param oceans The named surfaces available to a hull.
 * @returns The trajectory reader and its tracks, absent for a stationary scene
 *   prop.
 */
export function playgroundVehicleTrajectory(
  object: IPlaygroundComposition.IObject,
  model: SceneArchetype.Model,
  oceans?: ReadonlyMap<string, playgroundWaterLaw.IPlacedOcean>,
  leader?: playgroundVehicleTrajectory.ITrajectory,
  observe?: PlaygroundConstraintRefusal.ObserveSample,
): IAutoMovieResult<playgroundVehicleTrajectory.ITrajectory | null, IAutoMovieError> {
  if (object.trajectory === undefined && object.tow === undefined) {
    if (object.joints !== undefined)
      return PlaygroundConstraintRefusal.unavailable(
        object.subject, "joints", object.joints,
        "Native joint keys need a vehicle trajectory.",
        "Provide a trajectory or remove the joint keys.",
      );
    return { success: true, value: null };
  }
  if (
    object.worn !== undefined ||
    object.mounted !== undefined ||
    object.fixed === true ||
    object.rotation !== undefined ||
    (object.y ?? 0) !== 0
  )
    return PlaygroundConstraintRefusal.unavailable(
      object.subject, "trajectory", object.trajectory,
      "The trajectory needs a free vehicle at its level floor placement.",
      "Set a floor origin and remove initial fixed, mounted or worn placement.",
    );
  // A trajectory waiting on an action instant not yet placed has not begun: the
  // vehicle holds at its start (`IPlaygroundComposition.Seconds`), every
  // second read as the trajectory's first.
  const begins: number | undefined = object.tow === undefined
    ? placed(object.trajectory!.at ?? 0)
    : leader?.begins;
  const prepared = object.tow === undefined
    ? drive(object, model, begins ?? 0, oceans)
    : tow(object, model, leader?.plan);
  if (!prepared.success) return prepared;
  const ride = prepared.value;

  // Every reader of one film second shares one native ride sample.
  let previous: number | undefined;
  let sample: ArchetypeRegistry.ISample;
  function at(seconds: number): ArchetypeRegistry.ISample {
    const read: number = begins === undefined ? 0 : seconds;
    if (read !== previous) {
      sample = ride.at(read);
      if (sample.articulation !== undefined && observe !== undefined) {
        for (const warning of sample.articulation.warnings ?? [])
          observe(PlaygroundConstraintRefusal.sampled(warning, object.subject, seconds, sample.placement.translation));
        if (!sample.articulation.success)
          for (const error of sample.articulation.errors)
            observe(PlaygroundConstraintRefusal.sampled(error, object.subject, seconds, sample.placement.translation));
      }
      previous = read;
    }
    return sample;
  }
  // A key at an action instant not yet placed is not yet met.
  const keyed = new Map<string, readonly IPlacedKey[]>();
  const errors: IAutoMovieError[] = [];
  const warnings: IAutoMovieError[] = [...(prepared.warnings ?? [])];
  for (const [id, source] of Object.entries(object.joints ?? {})) {
    const known = PlaygroundConstraintRefusal.located(model.travel(id), object.subject);
    warnings.push(...(known.warnings ?? []));
    if (!known.success) {
      errors.push(...known.errors);
      continue;
    }
    const keys: IPlacedKey[] = [];
    for (const key of source) {
      const seconds = placed(key.seconds);
      if (seconds === undefined) break;
      keys.push({ seconds, value: key.value });
    }
    if (source.length !== 0 && keys.length === 0) continue;
    if (
      keys[0]?.seconds !== 0 ||
      keys.some(
        (key: IPlacedKey, index: number): boolean =>
          index > 0 && key.seconds <= keys[index - 1]!.seconds,
      )
    )
      errors.push(PlaygroundConstraintRefusal.finding(
        object.subject, `joints.${id}`, source,
        "The joint keys do not increase from film second zero.",
        "Start the joint at second zero and give every later key a unique increasing time.",
        "temporal",
      ));
    else keyed.set(id, keys);
  }
  const articulations: string[] = [
    ...new Set([
      ...Object.keys(at(0).state),
      ...keyed.keys(),
    ]),
  ];
  function state(seconds: number): Partial<Record<string, number>> {
    return {
      ...at(seconds).state,
      ...Object.fromEntries(
        Array.from(keyed, ([id, keys]) => [
            id,
            jointValue(keys, seconds),
          ] as const),
      ),
    };
  }
  // The ride's sample with the performance's articulation state composed on
  // it: a travel the state names is set on the model, any other keeps the
  // ride's own or its joint key's. One second's composition is shared by
  // every contact read at it.
  let composed:
    | IPosedSample
    | undefined;
  function posed(
    seconds: number,
    given: Readonly<Record<string, number>>,
  ): SceneArchetype.Model {
    // An archetype ride carries its own moved model, posed beyond its
    // articulations; a vehicle law's ride moves the model at rest.
    const shown: SceneArchetype.Model =
      (at(seconds).archetype as SceneArchetype.Model | undefined) ?? model;
    const set: Partial<Record<string, number>> = {
      ...state(seconds),
      ...given,
    };
    if (
      shown !== model &&
      keyed.size === 0 &&
      Object.keys(given).every(
        (articulation: string): boolean =>
          shown.state[articulation] === given[articulation],
      )
    )
      return shown;
    const key: string = JSON.stringify(set);
    if (composed?.seconds !== seconds || composed.key !== key) {
      const posed = shown.articulate(set);
      const point = at(seconds).placement.translation;
      if (observe !== undefined) {
        for (const warning of posed.warnings ?? [])
          observe(PlaygroundConstraintRefusal.sampled(warning, object.subject, seconds, point));
        if (!posed.success)
          for (const error of posed.errors)
            observe(PlaygroundConstraintRefusal.sampled(error, object.subject, seconds, point));
      }
      composed = { seconds, key, model: posed.value };
    }
    return composed.model;
  }
  const value: playgroundVehicleTrajectory.ITrajectory = {
    begins,
    plan: ride.plan,
    placement: (seconds: number): IAutoMovieRigidTransform => {
      const pose: IAutoMovieTransform = at(seconds).placement;
      return { position: pose.translation, rotation: pose.rotation };
    },
    contact: (id: string) =>
      (seconds: number, given: Readonly<Record<string, number>>): IAutoMovieTransform =>
        archetypes.AutoMovieArchetypeFrame.compose(
          at(seconds).placement,
          posed(seconds, given).affordance(id).frame,
        ),
    model: posed,
    gaits: (begins === undefined ? [] : ride.instants)
      .filter((instant: ArchetypeRegistry.IInstant): boolean =>
        instant.label.startsWith("gait:"),
      )
      .map(
        (instant: ArchetypeRegistry.IInstant): IPlaygroundComposition.ICue => ({
          name: instant.label,
          seconds: instant.seconds,
        }),
      ),
    // The trajectory's own instants, once it has begun.
    instants:
      begins === undefined
        ? []
        : ride.instants
            .filter(
              (instant: ArchetypeRegistry.IInstant): boolean =>
                !instant.label.startsWith("gait:"),
            )
            .map(
              (
                instant: ArchetypeRegistry.IInstant,
              ): IPlaygroundComposition.ICue => ({
                name: instant.label,
                seconds: instant.seconds,
              }),
            ),
    tracks: articulations.map(
      (articulation: string): IAutoMovieMotionHumanProp.ITrack => ({
        articulation,
        start: 0,
        travel: (seconds: number): number => state(seconds)[articulation] ?? 0,
      }),
    ),
  };
  return errors.length === 0
    ? { success: true, value, warnings }
    : { success: false, value, errors, warnings };
}
export namespace playgroundVehicleTrajectory {
  /** A vehicle trajectory's readers on the film clock. */
  export interface ITrajectory {
    /** The start cue, with undefined while the entire ride waits on it. */
    begins: number | undefined;

    /** The route if another entity needs the same moving sites. */
    plan: IAutoMovieMotionEntityPlan | undefined;

    /** The vehicle's world frame at a film second. */
    placement: (seconds: number) => IAutoMovieRigidTransform;

    /**
     * A named affordance's world frame at a film second, on the ride's model
     * with the performance's articulation state composed on it
     * (`IAutoMovieMotionHumanProp.point`): a travel the state names is set, any
     * other keeps the ride's own or its joint key's.
     */
    contact: AutoMovieEngineRigidCarrierSample.Point;

    /** The model posed with the same articulation state, in its own frame. */
    model: (
      seconds: number,
      state: Readonly<Record<string, number>>,
    ) => SceneArchetype.Model;

    /**
     * The ride's own gait changes, each named by its `gait:<from>-<to>` label
     * at its film second; none for a vehicle.
     */
    gaits: IPlaygroundComposition.ICue[];

    /**
     * The ride's named instants other than its gait changes at their film
     * seconds: the trajectory's `depart`, `stop` and the rest its plan names, and
     * any its support adds, such as a crank's top dead centres; none while it
     * waits on an action instant not yet placed.
     */
    instants: IPlaygroundComposition.ICue[];

    /** Each articulation's travel over the film. */
    tracks: IAutoMovieMotionHumanProp.ITrack[];
  }
}

function drive(
  object: IPlaygroundComposition.IObject,
  model: SceneArchetype.Model,
  begins: number,
  oceans: ReadonlyMap<string, playgroundWaterLaw.IPlacedOcean> | undefined,
): IAutoMovieResult<ArchetypeRegistry.IRide, IAutoMovieError, null> {
  const { at: _start, water, row, ...route } = object.trajectory!;
  const trajectory: archetypes.AutoMovieArchetypeTrajectory.ITrajectory = {
    ...route,
    time: begins,
    start: { x: object.x, z: object.z, heading: object.yaw },
  };
  if (object.producer !== "createDoubleScull") {
    if (water !== undefined || row !== undefined)
      return PlaygroundConstraintRefusal.unavailable(
        object.subject, "trajectory", object.trajectory,
        "This vehicle does not supply a scull for the rowing trajectory.",
        "Use a stock double scull or remove the stroke and ocean references.",
      );
    return buildRide(object.producer, model, trajectory, object.subject);
  }
  const ocean = water === undefined ? undefined : oceans?.get(water)?.surface;
  if (row === undefined || (water !== undefined && ocean === undefined))
    return PlaygroundConstraintRefusal.unavailable(
      object.subject, "trajectory.row", object.trajectory,
      "The scull has no stroke or its named ocean is unavailable.",
      "Author a stroke and place the referenced ocean.",
    );
  const scull = model as Parameters<typeof archetypes.AutoMovieArchetypeDoubleScull.vehicle>[0];
  const vehicle = PlaygroundConstraintRefusal.located(
    archetypes.AutoMovieArchetypeDoubleScull.vehicle(scull, row),
    object.subject,
  );
  if (!vehicle.success) return vehicle;
  const planned = playgroundVehicleDrive(
    scull,
    vehicle.value,
    trajectory,
    object.subject,
    ocean === undefined ? undefined : (time): IAutoMovieMotionGround => ({
      height: (x, z): number => ocean.at(x, z, time).height,
    }),
  );
  return { ...planned, warnings: [...(vehicle.warnings ?? []), ...(planned.warnings ?? [])] };
}

function tow(
  object: IPlaygroundComposition.IObject,
  model: SceneArchetype.Model,
  leader: IAutoMovieMotionEntityPlan | undefined,
): IAutoMovieResult<ArchetypeRegistry.IRide, IAutoMovieError, null> {
  if (object.trajectory !== undefined || object.producer !== "createCart" || leader === undefined)
    return PlaygroundConstraintRefusal.unavailable(
      object.subject, "tow", object.tow,
      "The tow has no usable stock cart and moving leader.",
      "Place a stock cart without its own trajectory and name a moving leader.",
    );
  const cart = model as Parameters<typeof archetypes.AutoMovieArchetypeCart.towed>[0];
  const towed = PlaygroundConstraintRefusal.located(
    archetypes.AutoMovieArchetypeCart.towed(cart),
    object.subject,
  );
  if (!towed.success) return towed;
  const planned = PlaygroundConstraintRefusal.located(
    AutoMovieMotionVehicle.tow({
      entity: AutoMovieEngineEntity.fromModel(cart),
      vehicle: towed.value,
      leader: AutoMovieEngineEntity.prepareReader(leader),
      site: object.tow!.site,
      start: leader.start,
      end: leader.end,
    }),
    object.subject,
  );
  const warnings: IAutoMovieError[] = [...(towed.warnings ?? []), ...(planned.warnings ?? [])];
  if (!planned.success) return { ...planned, value: null, warnings };
  return { ...planned, value: playgroundVehicleDrive.ride(planned.value), warnings };
}

/*
 * A joint key at its placed film second.
 */
interface IPlacedKey {
  /*
   * Film seconds.
   */
  seconds: number;

  /*
   * The articulation's travel.
   */
  value: number;
}

/*
 * A film second as placed: the second itself, or none for action instants the
 * composition has not placed yet (`PlaygroundPerformance` places them).
 */
function placed(at: IPlaygroundComposition.Seconds): number | undefined {
  return typeof at === "number" ? at : undefined;
}

/** Interpolate adjacent named values and hold the final one after its key. */
function jointValue(keys: readonly IPlacedKey[], seconds: number): number {
  const later: number = keys.findIndex(
    (key: IPlacedKey): boolean => key.seconds > seconds,
  );
  if (later < 1) return (later === -1 ? keys.at(-1) : keys[0])!.value;
  const a: IPlacedKey = keys[later - 1]!;
  const b: IPlacedKey = keys[later]!;
  return (
    a.value +
    ((seconds - a.seconds) / (b.seconds - a.seconds)) * (b.value - a.value)
  );
}

/** Live trajectory builders paired with `ArchetypeRegistry.trajectoryExpression`. */
const RIDE_BUILDERS: Readonly<
  Record<
    string,
    (
      model: object,
      trajectory: archetypes.AutoMovieArchetypeTrajectory.ITrajectory,
      subject: string,
    ) => IAutoMovieResult<ArchetypeRegistry.IRide, IAutoMovieError, null>
  >
> = {
  createCar: (model, trajectory, subject) => {
    const car = model as Parameters<
      typeof archetypes.AutoMovieArchetypeCar.vehicle
    >[0];
    return playgroundVehicleDrive(
      car,
      archetypes.AutoMovieArchetypeCar.vehicle(car),
      trajectory,
      subject,
    );
  },
  createBicycle: (model, trajectory, subject) => {
    const bicycle = model as Parameters<
      typeof archetypes.AutoMovieArchetypeBicycle.vehicle
    >[0];
    return playgroundVehicleDrive(
      bicycle,
      archetypes.AutoMovieArchetypeBicycle.vehicle(bicycle),
      trajectory,
      subject,
    );
  },
  createMotorcycle: (model, trajectory, subject) => {
    const machine = model as Parameters<
      typeof archetypes.AutoMovieArchetypeMotorcycle.vehicle
    >[0];
    return playgroundVehicleDrive(
      machine,
      archetypes.AutoMovieArchetypeMotorcycle.vehicle(machine),
      trajectory,
      subject,
    );
  },
  createHorse: (model, trajectory, subject) =>
    playgroundLeggedMove(
      model as archetypes.AutoMovieArchetype<string, string>,
      trajectory,
      subject,
    ),
  createPony: (model, trajectory, subject) =>
    playgroundLeggedMove(
      model as archetypes.AutoMovieArchetype<string, string>,
      trajectory,
      subject,
    ),
  createDog: (model, trajectory, subject) =>
    playgroundLeggedMove(model as archetypes.AutoMovieArchetype<string, string>, trajectory, subject),
  createOx: (model, trajectory, subject) =>
    playgroundLeggedMove(model as archetypes.AutoMovieArchetype<string, string>, trajectory, subject),
  createCart: (model, trajectory, subject) =>
    archetypeRide(
      archetypes.AutoMovieArchetypeRide.along(
        model as Parameters<typeof archetypes.AutoMovieArchetypeRide.along>[0],
        trajectory,
      ),
      subject,
    ),
  createCarriage: (model, trajectory, subject) =>
    archetypeRide(
      archetypes.AutoMovieArchetypeRide.along(
        model as Parameters<typeof archetypes.AutoMovieArchetypeRide.along>[0],
        trajectory,
      ),
      subject,
    ),
};

/** Resolve and run the live trajectory builder for a producer. */
function buildRide(
  id: string,
  model: object,
  trajectory: archetypes.AutoMovieArchetypeTrajectory.ITrajectory,
  subject: string,
): IAutoMovieResult<ArchetypeRegistry.IRide, IAutoMovieError, null> {
  if (!Object.hasOwn(RIDE_BUILDERS, id))
    return PlaygroundConstraintRefusal.unavailable(
      subject, "trajectory.producer", id,
      `"${id}" does not supply a vehicle trajectory.`,
      "Use a stock model with a trajectory driver.",
    );
  return RIDE_BUILDERS[id]!(model, trajectory, subject);
}

/** An archetype ride as the shared ride reader. */
function archetypeRide(
  result: archetypes.AutoMovieArchetype.IAdmission<archetypes.AutoMovieArchetypeRide.IRide<string, string>>,
  subject: string,
): IAutoMovieResult<ArchetypeRegistry.IRide, IAutoMovieError, null> {
  const located = PlaygroundConstraintRefusal.located(result, subject);
  if (!located.success) return located;
  const ride = located.value;
  const value: ArchetypeRegistry.IRide = {
    at: (seconds: number): ArchetypeRegistry.ISample => {
      const sample: archetypes.AutoMovieArchetypeRide.ISample<string, string> =
        ride.at(seconds);
      return {
        placement: sample.placement,
        state: sample.archetype.state,
        archetype: sample.archetype,
        ...(sample.articulation === undefined ? {} : { articulation: sample.articulation }),
      };
    },
    instants: ride.instants.map(({ label, time }) => ({
      label,
      seconds: time,
    })),
  };
  return { ...located, value };
}

interface IPosedSample {
  seconds: number;
  key: string;
  model: SceneArchetype.Model;
}
