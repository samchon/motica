import { AutoMovieEngineResolve } from "@automovie/engine";
import type {
  IAutoMoviePropArticulation,
  IAutoMoviePropSpec,
} from "@automovie/interface";
import * as THREE from "three";

import type { IAutoMovieRenderBuildPropArticulationProps } from "../../scene/IAutoMovieRenderBuildPropArticulationProps";
import type { IAutoMovieRenderBuiltPropArticulation } from "../../scene/IAutoMovieRenderBuiltPropArticulation";
import type { IAutoMovieRenderModelObject } from "../../scene/IAutoMovieRenderModelObject";
import { applySceneObjectTransform } from "../skeletal-pose/applySceneObjectTransform";
import type { IJointRest } from "./IJointRest";

/**
 * Build the moving parts of a shot's props into the scene a host assembled.
 *
 * Each declared joint becomes an object at its local transform, under its
 * declared parent joint or, for a root joint, under the placement group the
 * host built. Its name is `AutoMovieEngineResolve.placementChildNode`'s, so a
 * clip channel finds it by the string the artifact was gated against. A joint
 * that names a `mesh` carries that part of the prop's model. The part keeps
 * its model-local transform, the frame `propOccupancyBounds` measures the prop
 * in, so only what carries it changes.
 *
 * A prop drawing an imported appearance has no addressable parts (see
 * `AutoMovieRenderImportedModel.create`), so its joints name no `mesh` and
 * turn what their own subtrees hold. Drivers and limits of a prop profile are
 * not run: the engine's `resolveFrame` resolves them where the shot is gated,
 * and only the channels a clip carries move what is drawn, as
 * `prepareObjectMotions` does for every object it drives.
 *
 * @param props The compiled scene, its prop registry and the objects the host
 *   built for each scene node.
 * @returns The joint objects by name and a restore to their rest transforms.
 * @throws For a placed prop the host built no object for, a joint whose parent
 *   the prop does not declare and a joint whose part the built model does not
 *   carry, since a skipped part would stand frozen at its model's origin.
 */
export function buildScenePropArticulation(
  props: IAutoMovieRenderBuildPropArticulationProps,
): IAutoMovieRenderBuiltPropArticulation {
  const registry: Map<string, IAutoMoviePropSpec> = new Map<
    string,
    IAutoMoviePropSpec
  >();
  for (const spec of props.props)
    if (!registry.has(spec.node)) registry.set(spec.node, spec);

  const joints: Map<string, THREE.Object3D<THREE.Object3DEventMap>> = new Map<
    string,
    THREE.Object3D
  >();
  const rests: IJointRest[] = [];
  for (const placement of props.scene.nodes) {
    const spec: IAutoMoviePropSpec | undefined = registry.get(placement.model);
    // A placement no prop registry claims is a set piece or an actor, and a
    // rigid prop declares no joints; both stand exactly as the host built them.
    if (spec === undefined || spec.articulation === null) continue;
    const articulation: IAutoMoviePropArticulation = spec.articulation;
    const group: THREE.Object3D<THREE.Object3DEventMap> | undefined =
      props.nodeObjects.get(placement.id);
    const built: IAutoMovieRenderModelObject | undefined =
      props.modelObjects.get(placement.id);
    if (group === undefined || built === undefined)
      throw new Error(
        `prop "${placement.model}" is placed at scene node "${placement.id}", which the host built no object for`,
      );

    // Every frame first, then the parenting: a joint may declare its parent
    // after itself, which `forgeProp` allows and a single pass would drop.
    const local: Map<string, THREE.Object3D<THREE.Object3DEventMap>> = new Map<
      string,
      THREE.Object3D
    >();
    for (const joint of articulation.nodes) {
      const object: THREE.Group<THREE.Object3DEventMap> = new THREE.Group();
      object.name = AutoMovieEngineResolve.placementChildNode(
        placement.id,
        joint.id,
      );
      applySceneObjectTransform(object, joint.transform);
      local.set(joint.id, object);
      joints.set(object.name, object);
      rests.push({
        object,
        position: object.position.clone(),
        quaternion: object.quaternion.clone(),
        scale: object.scale.clone(),
      });
    }
    for (const joint of articulation.nodes) {
      const object: THREE.Object3D<THREE.Object3DEventMap> = local.get(
        joint.id,
      )!;
      if (joint.parent === null) {
        group.add(object);
        continue;
      }
      const parent: THREE.Object3D<THREE.Object3DEventMap> | undefined =
        local.get(joint.parent);
      if (parent === undefined)
        throw new Error(
          `prop joint "${object.name}" declares parent "${joint.parent}", which this prop does not declare`,
        );
      parent.add(object);
    }
    // World matrices before any part moves, because the move preserves them.
    group.updateMatrixWorld(true);
    for (const joint of articulation.nodes) {
      if (joint.mesh === null) continue;
      const part: THREE.Object3D<THREE.Object3DEventMap> | undefined =
        built.parts.get(joint.mesh);
      if (part === undefined)
        throw new Error(
          `prop joint "${AutoMovieEngineResolve.placementChildNode(placement.id, joint.id)}" drives part "${joint.mesh}", which its built model does not carry`,
        );
      // `attach`, not `add`: a part's authored transform is MODEL-local, which
      // is the frame `propOccupancyBounds` measures its volume in and every
      // containment, bearing and clearance judgment is made against. Reparenting
      // with `add` would reinterpret that same transform as joint-local, so the
      // engine and the frame would disagree about where the leaf is by exactly
      // the hinge's own offset. `attach` keeps the part where the model put it
      // and only changes what carries it afterwards.
      local.get(joint.id)!.attach(part);
    }
  }

  return {
    joints,
    restore: (): void => {
      for (const rest of rests) {
        rest.object.position.copy(rest.position);
        rest.object.quaternion.copy(rest.quaternion);
        rest.object.scale.copy(rest.scale);
      }
    },
  };
}
