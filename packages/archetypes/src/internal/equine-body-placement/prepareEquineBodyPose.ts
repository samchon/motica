import {
  AutoMovieEngineKinematics,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieArticulatedRigReader,
  IAutoMovieModelPart,
  IAutoMovieQuaternion,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { IQuadrupedLimbPrepared } from "../quadruped-anatomy/IQuadrupedLimbPrepared";
import { QUADRUPED_SKELETON_INDEX } from "../quadruped-anatomy/QUADRUPED_SKELETON_INDEX";
import { curlQuadrupedTail } from "../quadruped-anatomy/curlQuadrupedTail";
import { prepareOfQuadrupedSkeletonArchetype } from "../quadruped-anatomy/prepareOfQuadrupedSkeletonArchetype";
import { prepareQuadrupedRigOrder } from "../quadruped-anatomy/prepareQuadrupedRigOrder";
import { prepareQuadrupedLimb as quadrupedLimbPrepare } from "../quadruped-anatomy/prepareQuadrupedLimb";
import type { QuadrupedRestFloorPartFloor } from "../quadruped-footing/QuadrupedRestFloorPartFloor";
import { preparePoseQuadrupedRestFloor } from "../quadruped-footing/preparePoseQuadrupedRestFloor";
import { emitApplyQuadrupedCarrierPose } from "../quadruped-placement/emitApplyQuadrupedCarrierPose";
import { admitQuadrupedCarriage } from "../quadruped-placement/admitQuadrupedCarriage";
import { admitQuadrupedRecord } from "../quadruped-placement/admitQuadrupedRecord";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { EQUINE_LATERAL } from "./EQUINE_LATERAL";
import type { EquineBodyPoseLimb } from "./EquineBodyPoseLimb";
import type { IEquineBodyPoseGoal } from "./IEquineBodyPoseGoal";
import type { IEquineBodyPosePrepared } from "./IEquineBodyPosePrepared";
import { foldEquineBodyPose } from "./foldEquineBodyPose";

/**
 * Prepare an equid's rest data.
 * @param animal The equid at rest, as its producer built it.
 * @returns The prepared solver.
 * @throws {Error} For a model missing a rig bar.
 */
export function prepareEquineBodyPose<Id extends string, D extends string>(
  animal: AutoMovieArchetype<Id, D>,
): AutoMovieArchetype.IAdmission<IEquineBodyPosePrepared<Id, D>> {
  const record = admitQuadrupedRecord(animal);
  if (!record.success) return record;
  const carriers = admitQuadrupedCarriage(animal, record.value.species);
  if (!carriers.success) return carriers;
  const reader: IAutoMovieArticulatedRigReader<AutoMovieArchetypeQuadrupedBody.Bone> =
    AutoMovieEngineKinematics.prepareArticulatedRig(
      prepareOfQuadrupedSkeletonArchetype(animal)(animal),
    );
  // The reader lists its links in its own order; the rest frames are at the skeleton's places.
  const rest: readonly (IAutoMovieTransform | undefined)[] =
    prepareQuadrupedRigOrder(reader.bones).skeleton(reader.demand().read());
  function read(
    limb: AutoMovieArchetypeQuadrupedBody.Limb,
  ): readonly IAutoMovieVector3[] {
    const bones: readonly AutoMovieArchetypeQuadrupedBody.Bone[] =
      AutoMovieArchetypeQuadrupedBody.BONES[limb];
    const last: IAutoMovieTransform = rest[QUADRUPED_SKELETON_INDEX[bones[3]!]]!;
    // The terminal bar, found where the limb's chain enters.
    const bar: IAutoMovieModelPart | undefined = animal.parts.find(
      (part: IAutoMovieModelPart): boolean => part.id === bones[3],
    );
    const length: number | undefined =
      bar?.geometry.type === "primitive" &&
      (bar.geometry.shape.type === "capsule" ||
        bar.geometry.shape.type === "cylinder")
        ? bar.geometry.shape.height
        : undefined;
    if (length === undefined)
      throw new Error(
        `equine part ${bones[3]} is not a capsule or cylinder bar`,
      );
    return [
      ...bones.map(
        (bone: AutoMovieArchetypeQuadrupedBody.Bone): IAutoMovieVector3 =>
          rest[QUADRUPED_SKELETON_INDEX[bone]]!.translation,
      ),
      AutoMovieEngineVector3.add(
        last.translation,
        AutoMovieEngineQuaternion.rotateVector(last.rotation, {
          x: 0,
          y: length,
          z: 0,
        }),
      ),
    ];
  }
  const chains: Readonly<
    Record<AutoMovieArchetypeQuadrupedBody.Limb, readonly IAutoMovieVector3[]>
  > = {
    leftFore: read("leftFore"),
    rightFore: read("rightFore"),
    leftHind: read("leftHind"),
    rightHind: read("rightHind"),
  };
  const leftFore = limb("leftFore");
  const rightFore = limb("rightFore");
  const leftHind = limb("leftHind");
  const rightHind = limb("rightHind");
  if (!leftFore.success || !rightFore.success || !leftHind.success || !rightHind.success)
    return {
      success: false, value: null,
      errors: [leftFore, rightFore, leftHind, rightHind].flatMap((result) => result.success ? [] : result.errors),
    };
  const solvers: Readonly<
    Record<AutoMovieArchetypeQuadrupedBody.Limb, IQuadrupedLimbPrepared>
  > = {
    leftFore: leftFore.value,
    rightFore: rightFore.value,
    leftHind: leftHind.value,
    rightHind: rightHind.value,
  };
  const binding = carriers.value;
  // Each part's floor reader, at the part's place; every posed model keeps the parts in order.
  const floors: readonly QuadrupedRestFloorPartFloor[] = preparePoseQuadrupedRestFloor(
    animal,
  );

  function limb(id: AutoMovieArchetypeQuadrupedBody.Limb): AutoMovieArchetype.IAdmission<IQuadrupedLimbPrepared> {
    return quadrupedLimbPrepare(chains[id], id.endsWith("Fore"), undefined, {
      archetype: animal.archetype, path: `$input.animal.limbs.${id}`,
    });
  }

  function chain(
    limb: AutoMovieArchetypeQuadrupedBody.Limb,
    trunk: AutoMovieArchetypeFrame.IMotion,
    state: EquineBodyPoseLimb,
  ): readonly IAutoMovieVector3[] {
    const source: readonly IAutoMovieVector3[] = chains[limb];
    if (state.kind === "folded")
      return foldEquineBodyPose(state.chain, state.turns);
    const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
      trunk.rotation,
    );
    return solvers[limb]
      .oriented(
        AutoMovieEngineQuaternion.rotateVector(
          inverse,
          state.direction ??
            AutoMovieEngineVector3.subtract(source[4]!, source[3]!),
        ),
        true,
      )
      .solve(
        source[0]!,
        AutoMovieEngineQuaternion.rotateVector(
          inverse,
          AutoMovieEngineVector3.subtract(state.anchor, trunk.translation),
        ),
        state.fold,
      );
  }
  function terminal(
    limb: AutoMovieArchetypeQuadrupedBody.Limb,
  ): IAutoMovieModelPart {
    return animal.parts.find(
      (part: IAutoMovieModelPart): boolean =>
        part.id === AutoMovieArchetypeQuadrupedBody.BONES[limb][3],
    )!;
  }
  const soles: Readonly<
    Record<AutoMovieArchetypeQuadrupedBody.Limb, IAutoMovieModelPart>
  > = {
    leftFore: terminal("leftFore"),
    rightFore: terminal("rightFore"),
    leftHind: terminal("leftHind"),
    rightHind: terminal("rightHind"),
  };
  const value: IEquineBodyPosePrepared<Id, D> = {
    chains,
    centre: animal.properties.centerOfMass,
    trunk: rest[QUADRUPED_SKELETON_INDEX.trunk]!,
    chain,
    sole: (
      limb: AutoMovieArchetypeQuadrupedBody.Limb,
      direction: IAutoMovieVector3,
    ): number => {
      const geometry: IAutoMovieModelPart["geometry"] = soles[limb].geometry;
      if (
        geometry.type !== "primitive" ||
        (geometry.shape.type !== "capsule" &&
          geometry.shape.type !== "cylinder")
      )
        throw new RangeError(`The ${limb}'s terminal part is not a bar`);
      const unit: IAutoMovieVector3 =
        AutoMovieEngineVector3.normalize(direction);
      return geometry.shape.type === "capsule"
        ? geometry.shape.radius
        : geometry.shape.radius * Math.hypot(unit.x, unit.z);
    },
    solve: (
      goal: IEquineBodyPoseGoal,
      placement: IAutoMovieTransform,
    ): AutoMovieArchetype.IAdmission<AutoMovieArchetype<Id, D>> => {
      // Every bar rides the trunk; a face bar the equid does not lay has no frame.
      const posed: (IAutoMovieTransform | undefined)[] = rest.map(
        (frame: IAutoMovieTransform | undefined): IAutoMovieTransform | undefined =>
          frame === undefined
            ? undefined
            : AutoMovieArchetypeFrame.move(goal.trunk, frame),
      );

      // The tail curls through its turn on the trunk's lateral axis, each caudal joint taking an equal share.
      if (goal.tail !== undefined && goal.tail !== 0)
        curlQuadrupedTail(
          posed,
          AutoMovieEngineQuaternion.prepareAxisAngle(
            AutoMovieEngineQuaternion.rotateVector(goal.trunk.rotation, EQUINE_LATERAL),
          )(goal.tail),
        ).forEach((frame: IAutoMovieTransform, k: number): void => {
          posed[QUADRUPED_SKELETON_INDEX[AutoMovieArchetypeQuadrupedBody.TAIL[k]!]] = frame;
        });
      const errors: IAutoMovieArchetypeError[] = [];
      for (const limb of AutoMovieArchetypeQuadrupedBody.LIMBS) {
        const source: readonly IAutoMovieVector3[] = chains[limb];
        let solved: readonly IAutoMovieVector3[];
        try {
          solved = chain(limb, goal.trunk, goal.limbs[limb]);
        } catch (error) {
          if (!(error instanceof RangeError)) throw error;
          errors.push(createArchetypeError({
            kind: "articulation",
            archetype: animal.archetype,
            axis: limb,
            path: `$input.limbs.${limb}`,
            value: goal.limbs[limb],
            reason: error.message,
            fix: "Set the limb's terminal position and angles within its reach.",
          }));
          continue;
        }
        AutoMovieArchetypeQuadrupedBody.BONES[limb].forEach(
          (bone: AutoMovieArchetypeQuadrupedBody.Bone, k: number): void => {
            const frame: IAutoMovieTransform = rest[QUADRUPED_SKELETON_INDEX[bone]]!;
            const turn: IAutoMovieQuaternion =
              AutoMovieEngineMath.rotationBetween(
                AutoMovieEngineVector3.subtract(source[k + 1]!, source[k]!),
                AutoMovieEngineVector3.subtract(solved[k + 1]!, solved[k]!),
              );
            posed[QUADRUPED_SKELETON_INDEX[bone]] = AutoMovieArchetypeFrame.move(
              goal.trunk,
              {
                ...frame,
                translation: { ...solved[k]! },
                rotation: AutoMovieEngineQuaternion.normalize(
                  AutoMovieEngineQuaternion.multiply(turn, frame.rotation),
                ),
              },
            );
          },
        );
      }
      if (errors.length !== 0) return { success: false, value: null, errors };
      const model: AutoMovieArchetype<Id, D> =
        emitApplyQuadrupedCarrierPose(
          animal,
          rest,
          posed,
          binding.parts,
          binding.contacts,
        );
      for (const [place, part] of model.parts.entries()) {
        if (part.transform === null) continue;
        const lowest: number = floors[place]!(
          part,
          AutoMovieArchetypeFrame.compose(placement, part.transform),
        );
        if (lowest < -1e-9)
          errors.push(createArchetypeError({
            kind: "articulation",
            archetype: animal.archetype,
            axis: part.id,
            path: "$input.pose",
            value: lowest,
            feasible: { kind: "range", minimum: 0, maximum: Infinity, unit: "m" },
            reason: `The ${part.id} reaches ${-lowest} m under the floor in this pose`,
            fix: "Set the pose so that its parts clear the floor.",
          }));
      }
      return errors.length === 0
        ? { success: true, value: model }
        : { success: false, value: null, errors };
    },
  };
  return { success: true, value };
}
