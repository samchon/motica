import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieModelPart,
  IAutoMovieQuaternion,
  IAutoMovieTransform,
} from "@automovie/interface";

import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { QUADRUPED_SKELETON_INDEX } from "../quadruped-anatomy/QUADRUPED_SKELETON_INDEX";
import { curlQuadrupedTail } from "../quadruped-anatomy/curlQuadrupedTail";
import { betweenQuadrupedRigDelta } from "../quadruped-placement/betweenQuadrupedRigDelta";
import { carryQuadrupedRigChildren } from "../quadruped-placement/carryQuadrupedRigChildren";
import { copyApplyQuadrupedCarrierPose } from "../quadruped-placement/copyApplyQuadrupedCarrierPose";
import { moveQuadrupedRigDelta } from "../quadruped-placement/moveQuadrupedRigDelta";
import { UP } from "../world-axes/UP";
import { ZERO } from "../world-axes/ZERO";
import { EQUINE_LATERAL } from "./EQUINE_LATERAL";
import type { IEquineExpressionPoseChannels } from "./IEquineExpressionPoseChannels";
import type { IEquineExpressionPosePrepared } from "./IEquineExpressionPosePrepared";
import { earEquineExpressionPose } from "./earEquineExpressionPose";

/**
 * Prepare the re-pose of one sample.
 * @param prepared The source's rest frames and carriers.
 * @returns The reader of the base ride's sample, the sample's own bone
 * frames, as the shared FK reader reads them from its model, each at its
 * bone's place in QUADRUPED_SKELETON_BONES, and the
 * channels' values: the re-posed sample, at the base sample's placement. The
 * shared FK reader and carrier deltas refuse a malformed model.
 */
export function preparePoseEquineExpressionPose(
  prepared: IEquineExpressionPosePrepared,
): <Id extends string, D extends string>(
  sample: AutoMovieArchetypeRide.IPose<Id, D>,
  current: readonly (IAutoMovieTransform | undefined)[],
  channels: IEquineExpressionPoseChannels,
) => AutoMovieArchetypeRide.IPose<Id, D> {
  const inverseTrunk: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
    prepared.trunk,
  );
  const inverseHead: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
    prepared.head,
  );
  const identity: IAutoMovieQuaternion = AutoMovieEngineQuaternion.identity();
  const swing: (angleDeg: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 });
  const raise: (angleDeg: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle(EQUINE_LATERAL);
  return <Id extends string, D extends string>(
    sample: AutoMovieArchetypeRide.IPose<Id, D>,
    current: readonly (IAutoMovieTransform | undefined)[],
    channels: IEquineExpressionPoseChannels,
  ): AutoMovieArchetypeRide.IPose<Id, D> => {
    const animal: AutoMovieArchetype<Id, D> = sample.archetype;
    const posed: (IAutoMovieTransform | undefined)[] = [...current];
    const trunk: IAutoMovieTransform = current[QUADRUPED_SKELETON_INDEX.trunk]!;
    const body: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      trunk.rotation,
      inverseTrunk,
    );

    // The neck turns about its root and carries the poll; the head turns about the moved poll.
    if (
      (channels.head !== undefined && channels.head.share > 0) ||
      channels.roll !== 0
    ) {
      const neck: IAutoMovieTransform = current[QUADRUPED_SKELETON_INDEX.neck]!;
      const head: IAutoMovieTransform = current[QUADRUPED_SKELETON_INDEX.head]!;
      const turned: IAutoMovieQuaternion =
        AutoMovieEngineQuaternion.prepareSlerp(
          identity,
          channels.head?.turn.neck ?? identity,
        )(channels.head?.share ?? 0);

      // A roll turns the turned neck about its own bar and carries the head with it.
      const roll: IAutoMovieQuaternion =
        AutoMovieEngineQuaternion.prepareAxisAngle(
          AutoMovieEngineQuaternion.rotateVector(
            AutoMovieEngineQuaternion.multiply(turned, neck.rotation),
            UP,
          ),
        )(channels.roll);
      const turnNeck: IAutoMovieQuaternion =
        AutoMovieEngineQuaternion.multiply(roll, turned);
      const turnHead: IAutoMovieQuaternion =
        AutoMovieEngineQuaternion.multiply(
          roll,
          AutoMovieEngineQuaternion.prepareSlerp(
            identity,
            channels.head?.turn.head ?? identity,
          )(channels.head?.share ?? 0),
        );
      posed[QUADRUPED_SKELETON_INDEX.neck] = {
        ...neck,
        rotation: AutoMovieEngineQuaternion.normalize(
          AutoMovieEngineQuaternion.multiply(turnNeck, neck.rotation),
        ),
      };
      posed[QUADRUPED_SKELETON_INDEX.head] = {
        ...head,
        translation: AutoMovieEngineVector3.add(
          neck.translation,
          AutoMovieEngineQuaternion.rotateVector(
            turnNeck,
            AutoMovieEngineVector3.subtract(
              head.translation,
              neck.translation,
            ),
          ),
        ),
        rotation: AutoMovieEngineQuaternion.normalize(
          AutoMovieEngineQuaternion.multiply(turnHead, head.rotation),
        ),
      };
    }

    // The tail curls through its turn in the trunk's frame, each caudal joint taking an equal share.
    if (channels.tail.raise !== 0 || channels.tail.swing !== 0)
      curlQuadrupedTail(
        current,
        AutoMovieEngineQuaternion.multiply(
          AutoMovieEngineQuaternion.multiply(
            body,
            AutoMovieEngineQuaternion.multiply(
              swing(channels.tail.swing),
              raise(channels.tail.raise),
            ),
          ),
          AutoMovieEngineQuaternion.inverse(body),
        ),
      ).forEach((frame: IAutoMovieTransform, k: number): void => {
        posed[QUADRUPED_SKELETON_INDEX[AutoMovieArchetypeQuadrupedBody.TAIL[k]!]] = frame;
      });

    // The face bones ride the head, then each turns about its own joint: the ears toward their carriage, the jaw and the lip about the head's lateral axis.
    const carried: (IAutoMovieTransform | undefined)[] =
      carryQuadrupedRigChildren(current, posed);
    const head: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      carried[QUADRUPED_SKELETON_INDEX.head]!.rotation,
      inverseHead,
    );
    const hinge: (angleDeg: number) => IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle(
        AutoMovieEngineQuaternion.rotateVector(head, EQUINE_LATERAL),
      );
    for (const [bone, sign] of [
      ["leftEar", 1],
      ["rightEar", -1],
    ] as const) {
      const ear: IAutoMovieTransform | undefined =
        carried[QUADRUPED_SKELETON_INDEX[bone]];
      if (ear !== undefined)
        carried[QUADRUPED_SKELETON_INDEX[bone]] = earEquineExpressionPose(
          ear,
          channels.ears[sign === 1 ? "left" : "right"],
          sign,
          head,
        );
    }
    for (const [bone, angle] of [
      ["jaw", channels.jaw],
      ["lip", -channels.lip],
    ] as const) {
      const bar: IAutoMovieTransform | undefined =
        carried[QUADRUPED_SKELETON_INDEX[bone]];
      if (bar !== undefined && angle !== 0)
        carried[QUADRUPED_SKELETON_INDEX[bone]] = {
          ...bar,
          rotation: AutoMovieEngineQuaternion.normalize(
            AutoMovieEngineQuaternion.multiply(hinge(angle), bar.rotation),
          ),
        };
    }

    const deltas: readonly (AutoMovieArchetypeFrame.IMotion | undefined)[] =
      betweenQuadrupedRigDelta(current, carried);
    const parts: IAutoMovieModelPart[] = animal.parts.map(
      (part: IAutoMovieModelPart, index: number): IAutoMovieModelPart => {
        const carrier: AutoMovieArchetypeQuadrupedBody.Bone | undefined =
          prepared.parts[index];
        // A part skin stays where the model has it; its joint parts deform it.
        if (carrier === undefined) return copyApplyQuadrupedCarrierPose(part);
        const source: IAutoMovieTransform =
          part.transform ??
          AutoMovieArchetypeFrame.upright(ZERO);
        return {
          ...copyApplyQuadrupedCarrierPose(part),
          transform:
            carried[QUADRUPED_SKELETON_INDEX[carrier]] !==
            current[QUADRUPED_SKELETON_INDEX[carrier]]
              ? moveQuadrupedRigDelta(source, carrier, deltas, part.id)
              : AutoMovieArchetypeFrame.copy(source),
        };
      },
    );
    const frames: IAutoMovieTransform[] = animal.affordances.map(
      (contact: IAutoMovieAffordance, index: number): IAutoMovieTransform => {
        const carrier: AutoMovieArchetypeQuadrupedBody.Bone =
          prepared.contacts[index]!;
        return carried[QUADRUPED_SKELETON_INDEX[carrier]] !==
          current[QUADRUPED_SKELETON_INDEX[carrier]]
          ? moveQuadrupedRigDelta(
              contact.frame,
              carrier,
              deltas,
              contact.id,
            )
          : AutoMovieArchetypeFrame.copy(contact.frame);
      },
    );
    return {
      archetype: animal.reposed(parts, frames),
      placement: AutoMovieArchetypeFrame.copy(sample.placement),
    };
  };
}
