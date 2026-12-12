import type {
  IAutoMovieAffordance,
  IAutoMovieArticulatedRig,
  IAutoMovieBone,
  IAutoMovieEntity,
  IAutoMovieLinkBody,
  IAutoMovieModel,
  IAutoMovieModelPart,
  IAutoMovieMotionSlot,
  IAutoMovieSite,
  IAutoMovieTransform,
} from "@automovie/interface";

import { AutoMovieEngineAffordanceArticulation } from "../../validation/AutoMovieEngineAffordanceArticulation";
import { DEFAULT_HUMANOID_ROM } from "../humanoid-rom/DEFAULT_HUMANOID_ROM";
import { IDENTITY_TRANSFORM } from "../keyframes/motion-sampling/IDENTITY_TRANSFORM";
import { DEFAULT_JOINT_AXES } from "../kinematics/joint-axes/DEFAULT_JOINT_AXES";
import { HUMANOID_JOINT_AXES } from "../kinematics/joint-axes/HUMANOID_JOINT_AXES";
import { articulationJoint } from "./articulationJoint";
import { humanoidLimit } from "./humanoidLimit";
import { relativeRigidTransform } from "./relativeRigidTransform";
import { slotOf } from "./slotOf";

export function entityFromModel(model: IAutoMovieModel): IAutoMovieEntity {
  if (model.entity !== undefined) return model.entity;
  const bones: IAutoMovieArticulatedRig.IBone[] = [];
  const bodies: IAutoMovieLinkBody[] = [];
  const sites: IAutoMovieSite[] = [];
  const slots: IAutoMovieMotionSlot.ISlot[] = [];
  // World frames at rest, at their bones' places, for re-expressing frames in
  // their links; a humanoid bone has none.
  const rests: IAutoMovieTransform[] = [];
  function restOf(link: string): IAutoMovieTransform | undefined {
    return rests[
      bones.findIndex(
        (bone: IAutoMovieArticulatedRig.IBone): boolean => bone.bone === link,
      )
    ];
  }
  function pushBone(
    bone: IAutoMovieArticulatedRig.IBone,
    rest: IAutoMovieTransform,
  ): void {
    rests[bones.length] = rest;
    bones.push(bone);
  }
  const root: string =
    model.skeleton === null
      ? "root"
      : model.skeleton.bones.find(
          (bone: IAutoMovieBone): boolean => bone.parent === null,
        )!.bone;
  if (model.skeleton === null) {
    pushBone(
      {
        bone: root,
        parent: null,
        rest: IDENTITY_TRANSFORM,
        joint: { type: "fixed" },
      },
      IDENTITY_TRANSFORM,
    );
  } else
    for (const bone of model.skeleton.bones)
      bones.push({
        bone: bone.bone,
        parent: bone.parent,
        rest: bone.rest,
        joint: {
          type: "spherical",
          axes:
            bone.axes ??
            HUMANOID_JOINT_AXES[bone.bone] ??
            DEFAULT_JOINT_AXES,
          limit: humanoidLimit(
            bone.constraint ?? DEFAULT_HUMANOID_ROM[bone.bone],
          ),
        },
      });
  const affordances: readonly IAutoMovieAffordance[] =
    model.affordances ?? [];
  const articulations: readonly IAutoMovieAffordance[] = affordances.filter(
    (affordance: IAutoMovieAffordance): boolean =>
      AutoMovieEngineAffordanceArticulation.KINDS.includes(affordance.kind),
  );
  // Parents before children: a rides chain is acyclic by admission.
  const placed: string[] = [];
  function place(articulation: IAutoMovieAffordance): void {
    if (placed.includes(articulation.id)) return;
    const carrier: IAutoMovieAffordance | undefined =
      articulation.rides === undefined
        ? undefined
        : articulations.find(
            (other: IAutoMovieAffordance): boolean =>
              other.id === articulation.rides,
          );
    if (carrier !== undefined) place(carrier);
    let parent: string = carrier?.id ?? root;
    if (articulation.kind === "pedal" && carrier?.kind === "crank") {
      const level: string = `${articulation.id}#level`;
      pushBone(
        {
          bone: level,
          parent,
          rest: relativeRigidTransform(restOf(parent)!, {
            ...articulation.frame,
            rotation: carrier.frame.rotation,
          }),
          joint: {
            type: "continuous",
            axis: { x: 0, y: 1, z: 0 },
            coupling: { type: "ratio", leader: carrier.id, ratio: -1 },
          },
        },
        { ...articulation.frame, rotation: carrier.frame.rotation },
      );
      parent = level;
    }
    pushBone(
      {
        bone: articulation.id,
        parent,
        rest: relativeRigidTransform(restOf(parent)!, articulation.frame),
        joint: articulationJoint(articulation),
      },
      articulation.frame,
    );
    placed.push(articulation.id);
    if ((articulation.parts ?? []).length !== 0)
      bodies.push({
        link: articulation.id,
        body: { mass: 0, centerOfMass: null },
        shapes: [],
        parts: [...articulation.parts!],
      });
  }
  for (const articulation of articulations) place(articulation);
  const carried: readonly string[] = bodies.flatMap(
    (body: IAutoMovieLinkBody): string[] => body.parts,
  );
  const rootParts: string[] = model.parts
    .filter(
      (part: IAutoMovieModelPart): boolean =>
        part.attachedBone === null &&
        (part.geometry.type !== "mesh" || part.geometry.mesh.partSkin === undefined) &&
        !carried.includes(part.id),
    )
    .map((part: IAutoMovieModelPart): string => part.id);
  if (model.body !== null || rootParts.length !== 0)
    bodies.unshift({
      link: root,
      body: model.body ?? { mass: 0, centerOfMass: null },
      shapes: [],
      parts: rootParts,
    });
  for (const affordance of affordances) {
    const link: string = articulations.some(
      (articulation: IAutoMovieAffordance): boolean =>
        articulation.id === affordance.id,
    )
      ? affordance.id
      : (affordance.rides ?? root);
    sites.push({
      id: affordance.id,
      link,
      affordance: {
        ...affordance,
        frame: relativeRigidTransform(
          restOf(link) ?? IDENTITY_TRANSFORM,
          affordance.frame,
        ),
      },
    });
    const slot: IAutoMovieMotionSlot.ISlot | null = slotOf(affordance);
    if (slot !== null) slots.push(slot);
  }
  return {
    id: model.id,
    profile: model.skeleton === null ? null : "humanoid",
    rig: { id: model.skeleton?.id ?? model.id, bones },
    bodies,
    sites,
    slots,
    effectors: [],
  };
}
