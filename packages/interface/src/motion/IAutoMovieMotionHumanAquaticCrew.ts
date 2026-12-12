import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieRigidTransform } from "../geometry/IAutoMovieRigidTransform";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieMotionEntityPlan } from "./IAutoMovieMotionEntityPlan";
import type { IAutoMovieMotionHumanBody } from "./IAutoMovieMotionHumanBody";
import type { IAutoMovieMotionTimePlacement } from "./IAutoMovieMotionTimePlacement";

/** Two rowers' contacts and blade tips on a placed double-scull stroke. */
export namespace IAutoMovieMotionHumanAquaticCrew {
  /** Fixed inputs to the contact join. */
  export interface IProps<Link extends string = string> {
    /** The oared hull plan produced by `AutoMovieMotionVehicle.drive`. */
    readonly hull: IAutoMovieMotionEntityPlan<Link>;
    /** Zero-based stroke, from the first catch at the hull plan's start. */
    readonly stroke: number;
    /** The hull plan's seconds mapped to film seconds at a positive scale. */
    readonly placement: IAutoMovieMotionTimePlacement;
    /** Height, in world metres, of the level water plane. */
    readonly waterline: number;
    /** Both performers and their sites. */
    readonly crew: IStations<IStation>;
  }

  /** The bow and stroke stations of the shell. */
  export interface IStations<Station> {
    /** Forward rower. */
    readonly bow: Station;
    /** Aft rower. */
    readonly stroke: Station;
  }

  /** The identity and named sites of one rower. */
  export interface IStationIdentity {
    /** The performer occupying the station. */
    readonly performer: string;
    /** The front edge of the seat, with its +Z facing the rower. */
    readonly seat: string;
    /** The stretcher under the rower's left foot. */
    readonly leftFoot: string;
    /** The stretcher under the rower's right foot. */
    readonly rightFoot: string;
    /** The left handle, whose +X lies along the grip. */
    readonly leftGrip: string;
    /** The right handle, whose +X lies along the grip. */
    readonly rightGrip: string;
    /** The tip of the left blade. */
    readonly leftBlade: string;
    /** The tip of the right blade. */
    readonly rightBlade: string;
  }

  /** A station's sites and the body that must reach them. */
  export interface IStation extends IStationIdentity {
    /** The performer's anatomy used to admit the contact keys. */
    readonly body: IAutoMovieMotionHumanBody;
  }

  /** A prepared complete stroke shared by the two stations. */
  export interface IPrepared {
    /** The hull entity that carries every site. */
    readonly hull: string;
    /** The occupants and the sites bound for the stroke. */
    readonly crew: IStations<IStationIdentity>;
    /** Film second of the catch. */
    readonly catch: number;
    /** Film second of the extraction. */
    readonly extraction: number;
    /** Film second of the following catch. */
    readonly nextCatch: number;
    /**
     * The station frames at a film second, holding at the stroke's ends.
     *
     * @param seconds Film seconds on the placed hull clock.
     * @returns Both stations' independently owned world frames, or the hull
     *   constraint that prevented placement at this second.
     */
    at(seconds: number): IAutoMovieResult<IStations<IStationFrame>, IAutoMovieConstraintError, null>;
  }

  /** The world frames of one rower's sites. */
  export interface IStationFrame {
    /** Seat frame at the front edge. */
    readonly seat: IAutoMovieRigidTransform;
    /** Seat socket target at the middle of the seat surface. */
    readonly seatPoint: IAutoMovieVector3;
    /** Left stretcher frame at the sole ball. */
    readonly leftFoot: IAutoMovieRigidTransform;
    /** Right stretcher frame at the sole ball. */
    readonly rightFoot: IAutoMovieRigidTransform;
    /** Left handle frame at the grip centre. */
    readonly leftGrip: IAutoMovieRigidTransform;
    /** Right handle frame at the grip centre. */
    readonly rightGrip: IAutoMovieRigidTransform;
    /** Left blade tip and its immersion. */
    readonly leftBlade: IBlade;
    /** Right blade tip and its immersion. */
    readonly rightBlade: IBlade;
  }

  /** A blade tip and its state relative to the water plane. */
  export interface IBlade {
    /** The blade tip's world frame. */
    readonly frame: IAutoMovieRigidTransform;
    /** Whether the tip lies strictly below the water plane. */
    readonly inWater: boolean;
  }
}
