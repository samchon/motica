import type {
  AutoMovieSkinHelperBone,
  IAutoMovieExpressionJoint,
  IAutoMovieHelperBone,
} from "@automovie/interface";

import type { IHumanLidSample } from "./IHumanLidSample";

/** The bound eyes' lid helpers, their channel rows and their skin shares. */
export interface IHumanLidRig {
  /** Each bound pair of helpers, upper lid before lower lid. */
  helpers: IAutoMovieHelperBone[];

  /** The lid channels' rows on the helpers. */
  expressionJoints: IAutoMovieExpressionJoint[];

  /** The bound eyes' lids in input order. */
  sides: IHumanLidRig.ISide[];

  /**
   * Each vertex's share of the head weight its eye's upper lid takes, the
   * margin over the pupil at one.
   */
  upper: Float64Array;

  /** Each vertex's share of the head weight its eye's lower lid takes. */
  lower: Float64Array;

  /** Fraction of the donor expression replaced by the lid binding. */
  influence: Map<number, number>;
}
export namespace IHumanLidRig {
  /** One eye's lids. */
  export interface ISide {
    /** The eye the lids turn about. */
    eye: "leftEye" | "rightEye";

    /** The upper lid's helper. */
    upper: AutoMovieSkinHelperBone;

    /** The lower lid's helper. */
    lower: AutoMovieSkinHelperBone;

    /** The globe centre, the eye's rest origin, metres. */
    centre: readonly [number, number, number];

    /** The globe's radius along a rest-frame direction from its centre. */
    radius: (x: number, y: number, z: number) => number;

    /** Equatorial radius and rest margin sampling dimensions, metres. */
    equator: number;
    columnWidth: number;
    marginGap: number;

    /** Least fraction of a lid's peak share that defines its margin. */
    marginShare: number;

    /** Posterior shelf edges in increasing lateral order, sharing both canthi. */
    margins: readonly [readonly number[], readonly number[]] | undefined;

    /** Project a port's lining, shelf and face at one pose-space key. */
    surface?: (
      samples: ReadonlyMap<number, IHumanLidSample>,
      radius: (x: number, y: number, z: number) => number,
      closure: number,
      pitch: number,
    ) => void;

    /** The angle between the margins over the pupil, degrees. */
    contact: number;

    /** The vertices within reach of the lids, ascending. */
    vertices: number[];

    /** Each of `vertices`' rest clearance off the globe, metres. */
    gaps: Float64Array;
  }
}
