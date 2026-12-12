import type { IAutoMovieShotPerformance } from "../cinematics/IAutoMovieShotPerformance";
import type { IAutoMovieAuthoringDiagnostic } from "../errors/IAutoMovieAuthoringDiagnostic";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieSceneNode } from "../scene/IAutoMovieSceneNode";
import type { IAutoMovieSkeleton } from "../skeleton/IAutoMovieSkeleton";
import type { IAutoMovieCompiledFormation } from "./IAutoMovieCompiledFormation";
import type { IAutoMovieShotPredicateJointAngle } from "./IAutoMovieShotPredicateJointAngle";
import type { IAutoMovieShotSpatialSelector } from "./IAutoMovieShotSpatialSelector";
import type { IAutoMovieSubjectBox } from "./IAutoMovieSubjectBox";

/**
 * Where the subjects a shot contract names stand in its compiled artifacts, at
 * any shot-local second, built once per {@link realizeShotContract} call by
 * {@link createShotContractSubjectReader}.
 *
 * Every lookup by id takes the first record carrying that id, so a duplicated
 * id grades against its first record and stays the artifact validators'
 * refusal. A node's world placement at a second is its staged transform, each
 * of translation, rotation and scale overridden by the object-motion channel
 * active then, with a rigged node's posed root folded in at identity scale.
 * Preparation reports an unavailable reference with its source path and a
 * null value. Successful position and angle readers sample admitted data at
 * finite shot-local seconds.
 */
export interface IAutoMovieShotContractSubjectReader {
  /**
   * The compiled scene node with this id, or `undefined` when the scene has
   * none.
   */
  node(id: string): IAutoMovieSceneNode | undefined;

  /**
   * The compiled formation with this id, or `undefined` when no compiled
   * formation carries it, including when `compiled.formations` is omitted.
   */
  formation(id: string): IAutoMovieCompiledFormation | undefined;

  /**
   * The shot's performance of this scene node, or `undefined` when the node is
   * not performed in this shot.
   */
  performance(node: string): IAutoMovieShotPerformance | undefined;

  /**
   * The node's rig: its model's skeleton when the model is among the compiled
   * models, otherwise the caller's `skeleton` lookup, otherwise `null`.
   */
  skeleton(node: IAutoMovieSceneNode): IAutoMovieSkeleton | null;

  /**
   * Prepare one joint angle in degrees at a shot-local second. An unauthored
   * angle is zero. A performed node uses its performance's clip-local clock.
   * A missing node, bone or motion gives a finding and a null reader.
   */
  prepareJointAngle(
    actor: string,
    bone: IAutoMovieShotPredicateJointAngle["bone"],
    axis: IAutoMovieShotPredicateJointAngle["axis"],
  ): IAutoMovieResult<(t: number) => number, IAutoMovieAuthoringDiagnostic, null>;

  /**
   * The world point, in metres, a predicate selector names at a shot-local
   * second: a literal point, a world landmark, a node's placed translation, or
   * a formation's compiled centroid carried by its cue at that second.
   *
   * An unresolved landmark, node, formation or node pose gives a finding and
   * a null reader.
   */
  prepareSpatial(
    selector: IAutoMovieShotSpatialSelector,
  ): IAutoMovieResult<(t: number) => IAutoMovieVector3, IAutoMovieAuthoringDiagnostic, null>;

  /**
   * Prepare two selectors sharing one object-motion sample at each second.
   * When either selector is unavailable, report the findings from both.
   */
  prepareSpatialPair(
    from: IAutoMovieShotSpatialSelector,
    to: IAutoMovieShotSpatialSelector,
  ): IAutoMovieResult<
    (t: number) => IAutoMovieShotContractSubjectReader.ISpatialPair,
    IAutoMovieAuthoringDiagnostic,
    null
  >;

  /**
   * Prepare camera subjects and read their shared object channels once per shot second.
   *
   * Results stay in subject order. When the subject was placed but its box
   * could not be read, failure retains its actual world position. An
   * unresolved subject has a null value.
   */
  prepareCameraSubjects(
    subjects: readonly string[],
  ): (t: number) => readonly IAutoMovieResult<
    IAutoMovieSubjectBox,
    IAutoMovieAuthoringDiagnostic,
    IAutoMovieVector3 | null
  >[];
}

export namespace IAutoMovieShotContractSubjectReader {
  /** The ordered operands of a spatial distance, in world metres. */
  export interface ISpatialPair {
    /** Origin of the distance. */
    from: IAutoMovieVector3;

    /** Destination of the distance. */
    to: IAutoMovieVector3;
  }
}
