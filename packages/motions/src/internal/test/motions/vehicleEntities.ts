import { AutoMovieEngineMotionTrajectoryPlanner } from "@automovie/engine";
import type {
  IAutoMovieArticulatedRig,
  IAutoMovieEntity,
  IAutoMovieJoint,
  IAutoMovieMotionTrajectory,
  IAutoMovieTransform,
  IAutoMovieVector3,
  IAutoMovieVehicle,
  IAutoMovieVehicleAckermann,
  IAutoMovieVehicleHull,
  IAutoMovieVehicleTwoWheel,
} from "@automovie/interface";

/**
 * Synthetic vehicle entities and their sheets for the vehicle laws' unit cases:
 * a car, a bicycle and a rowboat with round dimensions, so each closed form is
 * computed by hand.
 */
export namespace vehicleEntities {
  /** The car's wheelbase, metres. */
  export const WHEELBASE: number = 2.7;

  /** The car's track, metres. */
  export const TRACK: number = 1.5;

  /** Every road wheel's radius, metres. */
  export const RADIUS: number = 0.3;

  /** The car's steering ratio. */
  export const RATIO: number = 15;

  /** The car's column lock, degrees to either side. */
  export const LOCK: number = 540;

  /** The car's links. */
  export type CarLink =
    | "body"
    | "column"
    | "frontLeftWheel"
    | "frontRightWheel"
    | "frontLeftSpin"
    | "frontRightSpin"
    | "rearLeftSpin"
    | "rearRightSpin"
    | "accelerator"
    | "brake";

  /**
   * A car with its root centred between the axles, steered knuckles not coupled
   * to the column, and pedals that travel 0.05 m at 3 m/s² gain or 6 m/s²
   * braking.
   *
   * @param suspension Sprung body modes, or none.
   * @returns The entity and its sheet.
   */
  export function car(suspension?: IAutoMovieVehicle.ISuspension): {
    entity: IAutoMovieEntity<CarLink>;
    vehicle: IAutoMovieVehicleAckermann<CarLink>;
  } {
    const half: number = WHEELBASE / 2;
    const side: number = TRACK / 2;
    const spin: IAutoMovieJoint = { type: "continuous", axis: X };
    const steer: IAutoMovieJoint = {
      type: "revolute",
      axis: Y,
      limit: { type: "range", min: -60, max: 60 },
    };
    const pedal: IAutoMovieJoint = {
      type: "prismatic",
      axis: { x: 0, y: -1, z: 0 },
      limit: { type: "range", min: 0, max: 0.05 },
    };
    const bones: IAutoMovieArticulatedRig.IBone<CarLink>[] = [
      { bone: "body", parent: null, rest: at(0, 0, 0), joint: FIXED },
      {
        bone: "column",
        parent: "body",
        rest: at(side / 2, 0.9, 0.4),
        joint: {
          type: "revolute",
          axis: { x: 0, y: 0, z: 1 },
          limit: { type: "range", min: -LOCK, max: LOCK },
        },
      },
      {
        bone: "frontLeftWheel",
        parent: "body",
        rest: at(side, RADIUS, half),
        joint: steer,
      },
      {
        bone: "frontRightWheel",
        parent: "body",
        rest: at(-side, RADIUS, half),
        joint: steer,
      },
      {
        bone: "frontLeftSpin",
        parent: "frontLeftWheel",
        rest: at(0, 0, 0),
        joint: spin,
      },
      {
        bone: "frontRightSpin",
        parent: "frontRightWheel",
        rest: at(0, 0, 0),
        joint: spin,
      },
      {
        bone: "rearLeftSpin",
        parent: "body",
        rest: at(side, RADIUS, -half),
        joint: spin,
      },
      {
        bone: "rearRightSpin",
        parent: "body",
        rest: at(-side, RADIUS, -half),
        joint: spin,
      },
      {
        bone: "accelerator",
        parent: "body",
        rest: at(side / 2 - 0.1, 0.3, 1),
        joint: pedal,
      },
      {
        bone: "brake",
        parent: "body",
        rest: at(side / 2, 0.3, 1),
        joint: pedal,
      },
    ];
    return {
      entity: entity("car", bones),
      vehicle: {
        type: "ackermann",
        wheelbase: WHEELBASE,
        track: TRACK,
        rear: half,
        column: "column",
        ratio: RATIO,
        lock: LOCK,
        wheels: [
          { spin: "frontLeftSpin", steer: "frontLeftWheel", radius: RADIUS },
          { spin: "frontRightSpin", steer: "frontRightWheel", radius: RADIUS },
          { spin: "rearLeftSpin", radius: RADIUS },
          { spin: "rearRightSpin", radius: RADIUS },
        ],
        ...(suspension === undefined ? {} : { suspension }),
        resistance: { rolling: 0.012, drag: 3e-4 },
        accelerator: { link: "accelerator", travel: 0.05, acceleration: 3 },
        brake: { link: "brake", travel: 0.05, acceleration: 6 },
      },
    };
  }

  /** The bicycle's links. */
  export type BicycleLink =
    | "frame"
    | "fork"
    | "frontSpin"
    | "rearSpin"
    | "crank";

  /** The bicycle's wheelbase, metres. */
  export const BICYCLE_WHEELBASE: number = 1;

  /** The bicycle's caster, degrees. */
  export const CASTER: number = 18;

  /**
   * A bicycle with its root over the rear contact, a 50 degree lean limit and a
   * chain in the given gears, 34/17 alone by default.
   *
   * @param gears The chain's gears.
   * @param strike The pedal's strike lean, degrees, or none.
   * @returns The entity and its sheet.
   */
  export function bicycle(
    gears: IAutoMovieVehicle.IGear[] = [{ chainring: 34, sprocket: 17 }],
    strike?: number,
  ): {
    entity: IAutoMovieEntity<BicycleLink>;
    vehicle: IAutoMovieVehicleTwoWheel<BicycleLink>;
  } {
    const spin: IAutoMovieJoint = { type: "continuous", axis: X };
    const bones: IAutoMovieArticulatedRig.IBone<BicycleLink>[] = [
      { bone: "frame", parent: null, rest: at(0, 0, 0), joint: FIXED },
      {
        bone: "fork",
        parent: "frame",
        rest: at(0, 0.7, BICYCLE_WHEELBASE - 0.05),
        joint: {
          type: "revolute",
          axis: Y,
          limit: { type: "range", min: -80, max: 80 },
        },
      },
      {
        bone: "frontSpin",
        parent: "frame",
        rest: at(0, RADIUS, BICYCLE_WHEELBASE),
        joint: spin,
      },
      {
        bone: "rearSpin",
        parent: "frame",
        rest: at(0, RADIUS, 0),
        joint: spin,
      },
      { bone: "crank", parent: "frame", rest: at(0, 0.28, 0.4), joint: spin },
    ];
    return {
      entity: entity("bicycle", bones),
      vehicle: {
        type: "two-wheel",
        wheelbase: BICYCLE_WHEELBASE,
        rear: 0,
        caster: CASTER,
        fork: "fork",
        lean: 50,
        wheels: [
          { spin: "frontSpin", radius: RADIUS },
          { spin: "rearSpin", radius: RADIUS },
        ],
        chain: {
          crank: "crank",
          driven: "rearSpin",
          gears,
          ...(strike === undefined ? {} : { strike }),
        },
      },
    };
  }

  /** The rowboat's links. */
  export type BoatLink =
    | "hull"
    | "leftOarlock"
    | "rightOarlock"
    | "leftOar"
    | "rightOar"
    | "leftBlade"
    | "rightBlade";

  /**
   * A rowboat with Kleshnev's rhythm, 3 m a stroke, a 62/30 degree arc, 8/15
   * degree catch and release slips, blades at the surface at a 5 degree lift
   * and feathering blades.
   *
   * @returns The entity and its sheet.
   */
  export function boat(): {
    entity: IAutoMovieEntity<BoatLink>;
    vehicle: IAutoMovieVehicleHull<BoatLink>;
  } {
    const sweep: IAutoMovieJoint = {
      type: "revolute",
      axis: Y,
      limit: { type: "range", min: -90, max: 90 },
    };
    const lift: IAutoMovieJoint = {
      type: "revolute",
      axis: { x: 0, y: 0, z: 1 },
      limit: { type: "range", min: -45, max: 45 },
    };
    const feather: IAutoMovieJoint = {
      type: "revolute",
      axis: X,
      limit: { type: "range", min: 0, max: 90 },
    };
    const bones: IAutoMovieArticulatedRig.IBone<BoatLink>[] = [
      { bone: "hull", parent: null, rest: at(0, 0, 0), joint: FIXED },
      {
        bone: "leftOarlock",
        parent: "hull",
        rest: at(0.6, 0.4, 0),
        joint: sweep,
      },
      {
        bone: "rightOarlock",
        parent: "hull",
        rest: at(-0.6, 0.4, 0),
        joint: sweep,
      },
      {
        bone: "leftOar",
        parent: "leftOarlock",
        rest: at(0, 0, 0),
        joint: lift,
      },
      {
        bone: "rightOar",
        parent: "rightOarlock",
        rest: at(0, 0, 0),
        joint: lift,
      },
      {
        bone: "leftBlade",
        parent: "leftOar",
        rest: at(1, 0, 0),
        joint: feather,
      },
      {
        bone: "rightBlade",
        parent: "rightOar",
        rest: at(-1, 0, 0),
        joint: feather,
      },
    ];
    return {
      entity: entity("rowboat", bones),
      vehicle: {
        type: "hull",
        samples: [
          { x: 0.6, y: 0, z: 1.5 },
          { x: -0.6, y: 0, z: 1.5 },
          { x: 0.6, y: 0, z: -1.5 },
          { x: -0.6, y: 0, z: -1.5 },
        ],
        oars: {
          sweep: ["leftOarlock", "rightOarlock"],
          lift: ["leftOar", "rightOar"],
          stroke: 3,
          catch: 62,
          finish: 30,
          touch: 5,
          clear: 12,
          slip: { catch: 8, finish: 15 },
          feather: ["leftBlade", "rightBlade"],
          rhythm: {
            slope: 0.0084,
            intercept: 0.251,
            minimum: 26,
            maximum: 36.5,
          },
        },
      },
    };
  }

  /**
   * Plan a trajectory, failing the case on a refusal.
   *
   * @param trajectory The trajectory.
   * @returns Its plan.
   */
  export function plan(
    trajectory: IAutoMovieMotionTrajectory.ITrajectory,
  ): IAutoMovieMotionTrajectory.IPlan {
    const result: IAutoMovieMotionTrajectory.IResult =
      AutoMovieEngineMotionTrajectoryPlanner.plan(trajectory);
    if (!result.success)
      throw new Error(
        `the trajectory is refused: ${result.errors[0]!.path}: ${result.errors[0]!.reason}`,
      );
    return result.value;
  }
}

/* The unit X axis: a road wheel's spin axle. */
const X: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };

/* The unit Y axis: a steering knuckle's upright. */
const Y: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };

/* A rigid weld. */
const FIXED: IAutoMovieJoint = { type: "fixed" };

/* A rest transform at a point, unrotated. */
function at(x: number, y: number, z: number): IAutoMovieTransform {
  return {
    translation: { x, y, z },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    scale: { x: 1, y: 1, z: 1 },
  };
}

/* An entity of a rig alone, with no bodies, sites, slots or effectors. */
function entity<Link extends string>(
  id: string,
  bones: IAutoMovieArticulatedRig.IBone<Link>[],
): IAutoMovieEntity<Link> {
  return {
    id,
    profile: null,
    rig: { id, bones },
    bodies: [],
    sites: [],
    slots: [],
    effectors: [],
  };
}
