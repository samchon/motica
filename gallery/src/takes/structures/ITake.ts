import type {
  IAutoMovieBodyMeasure,
  IAutoMovieError,
  IAutoMovieFluidSpraySample,
  IAutoMovieFluidSurface,
  IAutoMovieHumanBindBone,
  IAutoMovieMesh,
  IAutoMovieModelPart,
  IAutoMovieRenderSoftPropFrame,
  IAutoMovieSoftBodySurface,
} from "@automovie/interface";

import type { IPlaygroundTimeline } from "../../playground/structures/IPlaygroundTimeline";
import type { SceneTrack } from "../../scenes/SceneTrack";

/**
 * One composition computed in the take worker: every figure's rest bones,
 * the placements of every figure and prop at a fixed rate, and the placed
 * actions. It is plain data, so it crosses from the worker to the page and
 * draws without the motion or Human code.
 */
export interface ITake {
  /** The film's length, seconds. */
  duration: number;

  /**
   * The placements, `SceneTrack`'s layout: the figures in `figures` order,
   * then the props in `props` order, each group in its `track.orders` entry.
   * A prop group starts with its world frame and may include model-local
   * transforms of its articulated rigid parts.
   */
  track: SceneTrack.ITrack;

  /**
   * The matrix, column-major, that puts a figure's own frame in the world the
   * views draw, as `@automovie/human` states it.
   */
  reflection: number[];

  /** The figures, in the composition's order. */
  figures: ITake.IFigure[];

  /** The subject ids of the props, in the track's order after the figures. */
  props: string[];

  /** Dynamic stock water surfaces in world space, on the same frame grid. */
  water?: ITake.IWater[];

  /** World-space cloth projection on each recorded frame, when the scene has one. */
  cloth?: ITake.ICloth;

  /** Native human-performed textiles on the same frame grid. */
  textiles?: ITake.ITextile[];

  /** Prepared replacements and drawable refused fracture data. */
  fractures?: ITake.IFracture[];

  /** Each performer's placed actions and their named instants on the film clock. */
  timeline: IPlaygroundTimeline;

  /** Non-blocking findings retained through playback and baking. */
  warnings?: readonly IAutoMovieError[];
}
export namespace ITake {
  /** A still basin or moving wave with optional spray sampled in film order. */
  export interface IWater {
    subject: string;
    topology: IMeshTopology;
    surfaces: (Omit<IAutoMovieFluidSurface, "mesh"> & IFramedMesh)[];
    spray?: (IAutoMovieFluidSpraySample | null)[];
  }

  /** Topology shared by every sample of one surface. */
  export type IMeshTopology = Pick<IAutoMovieMesh, "indices" | "uvs">;

  /** The moving vertex attributes of a fixed-topology surface. */
  export type IMeshSample = Pick<IAutoMovieMesh, "positions" | "normals">;

  /** One cloth panel and its deformations in film order. */
  export interface ICloth {
    subject: string;
    topology: IMeshTopology;
    status: IAutoMovieRenderSoftPropFrame["status"];
    frames: (Omit<IAutoMovieSoftBodySurface, "mesh"> & IFramedMesh)[];
  }

  /** One soft object replacing a rigid model part, and its separate staff if any. */
  export interface ITextile extends ICloth {
    part: "panel" | "line";
    staff?: string;
    cordRadius?: number;
  }

  /** The visible pieces from a planned breakaway or its available preview. */
  export type IFracture = IFractureImpact | IFracturePreview | IFracturePartitionPreview;

  /** The authored breakaway begins at its admitted common impact. */
  export interface IFractureImpact extends IFractureParts {
    impact: number;
  }

  /** A drawable physical drop where the authored common impact was refused. */
  export interface IFracturePreview extends IFractureParts {
    from: number;
  }

  /** Closed pieces shown at the captured placement as a static inspection. */
  export interface IFracturePartitionPreview extends IFractureParts {
    /** A partition was partially built without a replacement plan. */
    partition: true;
  }

  interface IFractureParts {
    subject: string;
    parts: IAutoMovieModelPart[];
  }

  /** One figure of a take. */
  export interface IFigure {
    /** The performer's subject id. */
    subject: string;

    /** Its body id, a key of `PLAYGROUND_BODIES`. */
    body: string;

    /** The body's rest bones, which the polygon man is built from. */
    bones: IAutoMovieHumanBindBone[];

    /**
     * The body's measure, which each costume piece fitted to this figure is
     * built to (`IPlaygroundComposition.IWornFitted`); present only when the
     * composition fits one to it.
     */
    measure?: IAutoMovieBodyMeasure;
  }

  interface IFramedMesh {
    mesh: IMeshSample;
  }
}
