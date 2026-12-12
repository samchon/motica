import type { IAccessorSource } from "../accessor/IAccessorSource";
import { accessorReader } from "../accessor/accessorReader";
import { integerIndex } from "../properties/integerIndex";
import { object } from "../properties/object";
import { requiredArray } from "../properties/requiredArray";

/**
 * Collects joints with positive weights from complete mesh and skin bindings.
 *
 * Checks matching VEC4 joints and weights against POSITION counts. Reads
 * `JOINTS_0` and `WEIGHTS_0` independently of weight normalization. Negative
 * weights throw.
 */
export function validateHumanoidSkinning(
  props: IValidateHumanoidSkinningProps,
): Set<number> {
  let skinnedPrimitiveCount: number = 0;
  const weightedNodes: Set<number> = new Set<number>();
  // Instanced characters bind the same mesh and skin on several nodes; the
  // weights are the same, so each pair is read once.
  const checkedBindings: Set<string> = new Set<string>();
  props.nodes.forEach((value: unknown, nodeIndex: number): void => {
    const node: Record<string, unknown> = object(value, `nodes[${nodeIndex}]`);
    if (node.skin === undefined) return;
    if (node.mesh === undefined)
      throw new Error(
        `nodes[${nodeIndex}] binds a skin without a render mesh.`,
      );
    const skinIndex: number = node.skin as number;
    const meshIndex: number = node.mesh as number;
    const binding: string = `${meshIndex}:${skinIndex}`;
    if (checkedBindings.has(binding)) return;
    checkedBindings.add(binding);
    const joints: unknown[] = requiredArray(
      object(props.skins[skinIndex], `skins[${skinIndex}]`).joints,
      `skins[${skinIndex}].joints`,
    );
    const mesh: Record<string, unknown> = object(
      props.meshes[meshIndex],
      `meshes[${meshIndex}]`,
    );
    requiredArray(mesh.primitives, `meshes[${meshIndex}].primitives`).forEach(
      (primitiveValue: unknown, primitiveIndex: number): void => {
        const path: string = `meshes[${meshIndex}].primitives[${primitiveIndex}]`;
        const primitive: Record<string, unknown> = object(primitiveValue, path);
        const attributes: Record<string, unknown> = object(
          primitive.attributes,
          `${path}.attributes`,
        );
        integerIndex(
          attributes.JOINTS_0,
          props.source.accessors.length,
          `${path}.attributes.JOINTS_0`,
          true,
        );
        integerIndex(
          attributes.WEIGHTS_0,
          props.source.accessors.length,
          `${path}.attributes.WEIGHTS_0`,
          true,
        );
        const jointIndex: number = attributes.JOINTS_0 as number;
        const weightIndex: number = attributes.WEIGHTS_0 as number;
        const position: Record<string, unknown> = object(
          props.source.accessors[attributes.POSITION as number],
          `accessors[${attributes.POSITION as number}]`,
        );
        const jointAccessor: Record<string, unknown> = object(
          props.source.accessors[jointIndex],
          `accessors[${jointIndex}]`,
        );
        const weightAccessor: Record<string, unknown> = object(
          props.source.accessors[weightIndex],
          `accessors[${weightIndex}]`,
        );
        if (
          jointAccessor.type !== "VEC4" ||
          (jointAccessor.componentType !== 5121 &&
            jointAccessor.componentType !== 5123) ||
          weightAccessor.type !== "VEC4" ||
          (weightAccessor.componentType !== 5126 &&
            weightAccessor.componentType !== 5121 &&
            weightAccessor.componentType !== 5123) ||
          (weightAccessor.componentType !== 5126 &&
            weightAccessor.normalized !== true) ||
          jointAccessor.count !== position.count ||
          weightAccessor.count !== position.count
        )
          throw new Error(
            `Skinned primitive ${meshIndex}:${primitiveIndex} needs count-matched JOINTS_0 and normalized WEIGHTS_0 VEC4 accessors.`,
          );
        const readWeight: ReturnType<typeof accessorReader> = accessorReader(
          props.source,
          weightIndex,
          `Skin accessor ${weightIndex}`,
        );
        const readJoint: ReturnType<typeof accessorReader> = accessorReader(
          props.source,
          jointIndex,
          `Skin accessor ${jointIndex}`,
        );
        for (
          let vertex: number = 0;
          vertex < (position.count as number);
          ++vertex
        ) {
          let weightSum: number = 0;
          for (let component: number = 0; component < 4; ++component) {
            const weight: number = readWeight(vertex, component);
            if (weight < 0)
              throw new Error(
                `Skinned primitive ${meshIndex}:${primitiveIndex} vertex ${vertex} component ${component} has negative skin weight ${weight}.`,
              );
            weightSum += weight;
            if (weight > 0 === false) continue;
            const joint: number = readJoint(vertex, component);
            if (joint >= joints.length)
              throw new Error(
                `Skinned primitive ${meshIndex}:${primitiveIndex} vertex ${vertex} cites joint ${joint} outside skin ${skinIndex}.`,
              );
            weightedNodes.add(joints[joint] as number);
          }
          if (weightSum <= 0)
            throw new Error(
              `Skinned primitive ${meshIndex}:${primitiveIndex} vertex ${vertex} has no positive skin weight.`,
            );
        }
        ++skinnedPrimitiveCount;
      },
    );
  });
  if (skinnedPrimitiveCount === 0)
    throw new Error(
      "Humanoid profiles require at least one mesh node with a complete skin binding.",
    );
  return weightedNodes;
}

interface IValidateHumanoidSkinningProps {
  nodes: unknown[];
  meshes: unknown[];
  skins: unknown[];
  source: IAccessorSource;
}
