import type { IAutoMovieRenderImportedModelOptions } from "../../scene/IAutoMovieRenderImportedModelOptions";
import type { IAutoMovieRenderModelObject } from "../../scene/IAutoMovieRenderModelObject";
import { normalizeImportedBones } from "./normalizeImportedBones";
import { wrapImportedObject } from "./wrapImportedObject";

/**
 * Wrap an imported runtime object as an {@link IAutoMovieRenderModelObject}.
 *
 * The loader stays with the host application. The wrapper keeps the caller's
 * root transform apart, normalizes the supported humanoid bones and passes the
 * expression targets and frame hook through, so imported assets take the pose
 * path of generated models. The imported content stays one object without
 * part-addressable children.
 *
 * @param options The loaded object, its humanoid bones and the optional
 *   expression targets and frame hook.
 * @returns The wrapped model object.
 */
export function buildImportedModel(
  options: IAutoMovieRenderImportedModelOptions,
): IAutoMovieRenderModelObject {
  return {
    // ALWAYS wrap (#1047): `applyPose` writes `pose.root` onto the model root's
    // local transform, and adopting a caller's Group directly (GLTFLoader's
    // `gltf.scene`, three-vrm's π-yawed VRM0 root) would stomp caller-owned
    // state, the same asset composed differently on an incidental instanceof.
    object: wrapImportedObject(options.object),
    bones: normalizeImportedBones(options.bones),
    // An imported appearance is one runtime object rather than the authored
    // parts a generated model is built from, so there is nothing here to address
    // by part id. A prop drawing imported bytes therefore cannot hang a joint on
    // a named piece of them; its articulation still turns, and what it turns is
    // whatever the joint's own subtree holds.
    parts: new Map(),
    expressionTargets: options.expressionTargets,
    afterAutoMovieFrame: options.afterAutoMovieFrame,
  };
}
