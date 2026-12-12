import type {
  AutoMovieHumanoidBone,
  AutoMovieSkinHelperBone,
  IAutoMovieExpressionJoint,
  IAutoMovieLookAt,
  IAutoMovieVisemeJoint,
} from "@automovie/interface";
import type * as THREE from "three";

import type { IAutoMovieRenderExpressionTarget } from "./IAutoMovieRenderExpressionTarget";
import type { IAutoMovieRenderRollHelper } from "./IAutoMovieRenderRollHelper";
import type { IAutoMovieRenderViewerFrame } from "./IAutoMovieRenderViewerFrame";

/** A built model: its `three.js` root object and a lookup of its bones. */
export interface IAutoMovieRenderModelObject {
  /** Root group; add this to a scene (or a node group) to display the model. */
  object: THREE.Group;

  /** Bones by humanoid slot, for posing. Empty for a non-rigged object. */
  bones: ReadonlyMap<AutoMovieHumanoidBone, THREE.Object3D>;

  /**
   * The skeleton's helper bones by name, {@link IAutoMovieSkeleton.helpers},
   * which a pose's `helpers` turn and slide. Omitted when it declares none.
   */
  helpers?: ReadonlyMap<AutoMovieSkinHelperBone, THREE.Object3D>;

  /**
   * Parts by {@link IAutoMovieModelPart.id}, for a caller that has to move one.
   *
   * A prop's articulation joint names the part that rides it, and the only way
   * to make that reference true on screen is to reparent that part under the
   * joint's own object. Found by id rather than by traversing for a name,
   * because a part's `name` is optional and a model may carry two parts sharing
   * one, so a name search would move whichever it reached first.
   */
  parts: ReadonlyMap<string, THREE.Object3D>;

  /** Optional expression sinks: morph managers, VRM expression managers, etc. */
  expressionTargets?: readonly IAutoMovieRenderExpressionTarget[];

  /**
   * The model's gaze declaration, {@link IAutoMovieModel.lookAt}; `buildModel`
   * copies it. When it is `"bone"`, `AutoMovieRenderPlayer` turns the eye bones
   * for the gaze channels instead of writing them to morphs and sinks; omitted,
   * gaze stays on morphs and sinks.
   */
  lookAt?: IAutoMovieLookAt;

  /**
   * The joints the model's expression channels move,
   * {@link IAutoMovieModel.expressionJoints}; `buildModel` copies them.
   * `AutoMovieRenderPlayer` adds them to each sampled pose before gaze.
   */
  expressionJoints?: readonly IAutoMovieExpressionJoint[];

  /**
   * The joints the model's visemes move, {@link IAutoMovieModel.visemeJoints};
   * `buildModel` copies them. While the model speaks,
   * `AutoMovieRenderPlayer` moves them by the visemes in place of their
   * expression channels.
   */
  visemeJoints?: readonly IAutoMovieVisemeJoint[];

  /**
   * Whether the model carries `viseme_<name>` morph targets, which its
   * visemes weigh in place of the expression presets `VISEME_PRESETS` maps
   * them to; `buildModel` reads it from the parts' targets.
   */
  visemeTargets?: boolean;

  /** Optional VRM-style roll-constrained helper bones driven from humanoid bones. */
  rollHelpers?: readonly IAutoMovieRenderRollHelper[];

  /** Optional imported-runtime flush after pose and expression are written. */
  afterAutoMovieFrame?: (frame: IAutoMovieRenderViewerFrame) => void;
}
