import type {
  IAutoMoviePhysicalJoint,
  IAutoMoviePhysicalMaterial,
  IAutoMoviePhysicalSegment,
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalSimulationInput,
  IAutoMovieRigidTransform,
  IAutoMovieSamplePhysicalTarget,
} from "@automovie/interface";

import type { AutoMovieEngineXpbdBody } from "../../physics/AutoMovieEngineXpbdBody";
import type { AutoMovieEngineXpbdCollider } from "../../physics/AutoMovieEngineXpbdCollider";
import type { AutoMovieEngineXpbdJoint } from "../../physics/AutoMovieEngineXpbdJoint";
import type { IAutoMovieEnginePhysicalBinding } from "../../physics/IAutoMovieEnginePhysicalBinding";
import { readPhysicalShapeHull } from "../convex-hull/physical-hull/readPhysicalShapeHull";
import { preparePhysicalTargetSampler } from "../physical-contact-targets/preparePhysicalTargetSampler";
import { rotateVector as rotateVectorQuaternion } from "../rotation/quaternion/rotateVector";
import { add as addVector3 } from "../vectors/vector3/add";
import { cross as crossVector3 } from "../vectors/vector3/cross";
import type { IXpbdWorldBuilder } from "../xpbd-world/IXpbdWorldBuilder";
import { gravityPhysicalWorldOrder } from "./gravityPhysicalWorldOrder";
import { indexPhysicalSimulationProfiles } from "./indexPhysicalSimulationProfiles";
import { rigidPhysicalWorldCore } from "./rigidPhysicalWorldCore";

/**
 * Create the world's bodies, colliders and joints for every admitted body, or
 * reconnect a restored world's in creation order. A segment is dynamic when its
 * first target selects it, kinematic otherwise; it carries the profile's mass
 * properties. A compliant material's shape is a sensor with a solid inner core
 * eroded by its maximum compression. The floor is a stationary kinematic box
 * with friction 0.7.
 */
export function bindPhysicalWorld(
  world: IXpbdWorldBuilder,
  input: IAutoMoviePhysicalSimulationInput.IInput,
  restored: boolean,
): IAutoMovieEnginePhysicalBinding {
  const bound: IAutoMovieEnginePhysicalBinding = {
    profiles: indexPhysicalSimulationProfiles(input),
    ids: input.bodies.map(
      (body: IAutoMoviePhysicalSimulationInput.IBody): string => body.id,
    ),
    bones: input.bodies.map(
      (body: IAutoMoviePhysicalSimulationInput.IBody): string[] =>
        body.profile.segments.map(
          (segment: IAutoMoviePhysicalSegment): string => segment.bone,
        ),
    ),
    segments: [],
    joints: [],
    colliders: [],
    owners: [],
    surfaces: [],
    released: input.bodies.map((): boolean => false),
    contactReleased: input.bodies.map((): boolean => false),
    contactReleaseOrder: [],
    settled: input.bodies.map((): undefined => undefined),
    still: input.bodies.map((): number => 0),
    dynamic: [],
    handoffs: input.bodies.map((): undefined => undefined),
    ownership: [],
    supportWrenches: [],
    spans: input.bodies.map((): undefined => undefined),
    planned: input.bodies.map((): undefined => undefined),
    supportPlanned: input.bodies.map((): undefined => undefined),
    contactTargets: input.bodies.map((): undefined => undefined),
    links: [],
    carriers: [],
    gravityOrder: [],
    order: [],
    descendants: [],
    posture: [],
    supportCoordinates: [],
  };
  const { bodies, colliders, joints } = world;
  const bonePlaces = bound.bones.map((bones): Map<string, number> => {
    const places: Map<string, number> = new Map();
    for (const [index, bone] of bones.entries()) places.set(bone, index);
    return places;
  });
  const childrenByBody: number[][][] = [];
  let bi: number = 0;
  let ci: number = 0;
  let ji: number = 0;
  for (const [at, body] of input.bodies.entries()) {
    const local: AutoMovieEngineXpbdBody[] = [];
    const dynamic: string[] = [];
    bound.segments.push(local);
    bound.dynamic.push(dynamic);
    const factor: number =
      body.mode.kind === "exaggerated" ? body.mode.gravity : 1;

    const first: IAutoMoviePhysicalSimulationInput.ITarget = body.targets[0]!;
    const selectedBones: Set<string> | undefined =
      first.dynamicSegments === undefined
        ? undefined
        : new Set(first.dynamicSegments);
    const materials: Map<string, IAutoMoviePhysicalMaterial> = new Map();
    for (const material of body.profile.materials)
      materials.set(material.id, material);
    for (const segment of body.profile.segments) {
      const target: IAutoMovieRigidTransform = first.segments[segment.bone]!;
      const selected: boolean =
        body.mode.kind !== "kinematic" &&
        (selectedBones?.has(segment.bone) ?? true);
      const rigid: AutoMovieEngineXpbdBody = restored
        ? bodies[bi++]!
        : world.createBody(selected, target, factor);
      if (!restored)
        rigid.setMass(
          segment.mass,
          segment.centerOfMass,
          segment.inertia,
          segment.inertiaRotation,
        );
      if (rigid.isDynamic()) dynamic.push(segment.bone);
      if (!restored) {
        bound.ownership.push({
          body: body.id,
          bone: segment.bone,
          time: 0,
          kind: selected ? "dynamic" : "authored",
        });
        if (!selected || selectedBones !== undefined) {
          const sampled: IAutoMovieSamplePhysicalTarget.IResult =
            preparePhysicalTargetSampler(
              target,
              body.targets[1]!.segments[segment.bone]!,
              input.rate,
            )(0);

          rigid.setLinvel(
            addVector3(
              sampled.velocity,
              crossVector3(
                sampled.angularVelocity,
                rotateVectorQuaternion(target.rotation, segment.centerOfMass),
              ),
            ),
          );
          rigid.setAngvel(sampled.angularVelocity);
        }
      }
      local.push(rigid);
      // Simulation-only colliders collide with the segment's own shapes.
      for (const shape of [
        ...segment.shapes,
        ...(segment.contactShapes ?? []),
      ]) {
        const material: IAutoMoviePhysicalMaterial =
          materials.get(shape.material)!;
        // A hull shape carries its hull from here on, built once.
        const solid: IAutoMoviePhysicalShape = restored
          ? colliders[ci]!.shape
          : shape.kind === "hull" && shape.hull === undefined
            ? {
                ...shape,
                hull: readPhysicalShapeHull(shape),
              }
            : shape;
        const collider: AutoMovieEngineXpbdCollider = restored
          ? colliders[ci++]!
          : world.createCollider(
              rigid,
              solid,
              material.friction,
              material.restitution,
              material.compliance > 0,
            );
        bound.colliders[collider.handle] = {
          body: body.id,
          bone: segment.bone,
          shape: shape.id,
          material: shape.material,
        };
        bound.owners[collider.handle] = bound.segments.length - 1;
        bound.surfaces[collider.handle] = {
          body: body.id,
          compliance:
            material.compliance *
            (body.mode.kind === "exaggerated" ? body.mode.compliance : 1),
          damping: material.damping,
          friction: material.friction,
          gain: body.mode.kind === "exaggerated" ? body.mode.impulse : 1,
        };
        if (material.compliance > 0) {
          const inner: AutoMovieEngineXpbdCollider = restored
            ? colliders[ci++]!
            : world.createCollider(
                rigid,
                rigidPhysicalWorldCore(solid, material.maximumCompression!),
                material.friction,
                material.restitution,
                false,
              );
          bound.owners[inner.handle] = bound.segments.length - 1;
          bound.colliders[inner.handle] = {
            body: body.id,
            bone: segment.bone,
            shape: shape.id,
            material: shape.material,
          };
        }
      }
    }
    const bones = bound.bones[at]!;
    const places = bonePlaces[at]!;
    const links: IAutoMovieEnginePhysicalBinding.ILink[] =
      body.profile.joints.map((joint: IAutoMoviePhysicalJoint) => ({
        parent: places.get(joint.parent)!,
        child: places.get(joint.child)!,
      }));
    const carriers: number[] = bones.map((): number => -1);
    const children: number[][] = bones.map((): number[] => []);
    for (const [index, { parent, child }] of links.entries()) {
      carriers[child] = index;
      children[parent]!.push(child);
    }
    childrenByBody.push(children);
    bound.links.push(links);
    bound.carriers.push(carriers);
    const solved: AutoMovieEngineXpbdJoint[] = [];
    for (const [index, joint] of body.profile.joints.entries())
      solved.push(
        restored
          ? joints[ji++]!
          : world.createJoint(
              joint,
              local[links[index]!.parent]!,
              local[links[index]!.child]!,
            ),
      );
    bound.joints.push(solved);
    const order: number[] = gravityPhysicalWorldOrder(
      links,
      carriers,
      children,
    );
    bound.gravityOrder.push(order);
    bound.order.push([
      carriers.indexOf(-1),
      ...[...order]
        .reverse()
        .map((joint: number): number => links[joint]!.child),
    ]);
  }
  for (const [at, body] of input.bodies.entries()) {
    const bones: readonly string[] = bound.bones[at]!;
    const links: readonly IAutoMovieEnginePhysicalBinding.ILink[] =
      bound.links[at]!;
    const carriers: readonly number[] = bound.carriers[at]!;
    const places = bonePlaces[at]!;
    const posture = new Set(
      body.balance?.pattern.limbs.flatMap((limb) => limb.chain) ?? [],
    );
    if (body.supportTracking && (body.supportTracking.iterations ?? 24) > 0) {
      for (const bone of [...posture]) {
        let joint: number = carriers[places.get(bone)!] ?? -1;
        while (joint >= 0) {
          const { parent } = links[joint]!;
          posture.add(bones[parent]!);
          joint = carriers[parent]!;
        }
      }
      posture.delete(bones[bound.order[at]![0]!]!);
    }
    bound.posture.push([...posture]);
    const children = childrenByBody[at]!;
    const descendants: string[][] = [];
    for (const segment of [...bound.order[at]!].reverse()) {
      const subtree: string[] = [bones[segment]!];
      for (const child of children[segment]!)
        for (const bone of descendants[child]!) subtree.push(bone);
      descendants[segment] = subtree;
    }
    bound.descendants.push(descendants);
    function select(excluded: ReadonlySet<string>): readonly string[] {
      const selected = new Set<string>();
      for (const limb of body.supportTracking?.pattern.limbs ?? []) {
        if (limb.chain.some((bone): boolean => excluded.has(bone))) continue;
        for (const bone of limb.chain) {
          const segment: number = places.get(bone)!;
          if ((carriers[segment] ?? -1) >= 0)
            for (const descendant of descendants[segment]!) selected.add(descendant);
        }
      }
      return [...selected];
    }
    bound.supportCoordinates.push({
      all: select(new Set()),
      disjoint: select(posture),
    });
  }
  // The floor is a stationary kinematic box whose top face lies at the
  // floor height across the admitted floor bounds.
  const floor: AutoMovieEngineXpbdCollider = restored
    ? colliders[ci]!
    : world.createCollider(
        world.createBody(false, {
          position: {
            x: (input.floorBounds.min.x + input.floorBounds.max.x) / 2,
            y: input.floor - input.floorBounds.thickness / 2,
            z: (input.floorBounds.min.z + input.floorBounds.max.z) / 2,
          },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        }),
        {
          id: "plane",
          material: "floor",
          kind: "box",
          halfExtents: {
            x: (input.floorBounds.max.x - input.floorBounds.min.x) / 2,
            y: input.floorBounds.thickness / 2,
            z: (input.floorBounds.max.z - input.floorBounds.min.z) / 2,
          },
          transform: {
            position: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
          },
        },
        0.7,
        0,
        false,
      );
  bound.floor = floor.parent()!;
  bound.colliders[floor.handle] = {
    body: "floor",
    bone: "floor",
    shape: "plane",
    material: "floor",
  };
  bound.owners[floor.handle] = -1;
  bound.surfaces[floor.handle] = {
    body: "floor",
    compliance: 0,
    damping: 0,
    friction: 0.7,
    gain: 1,
  };

  return bound;
}
