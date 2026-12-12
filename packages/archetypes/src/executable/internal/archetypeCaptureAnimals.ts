import type { IAutoMovieResult, IAutoMovieJointPose } from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { AutoMovieArchetypeQuadrupedSkeleton } from "../../animals/AutoMovieArchetypeQuadrupedSkeleton";
import type { IQuadrupedCarriageOfResult } from "../../internal/quadruped-placement/IQuadrupedCarriageOfResult";
import { QuadrupedRecord } from "../../internal/quadruped-placement/QuadrupedRecord";
import { ofQuadrupedCarriage } from "../../internal/quadruped-placement/ofQuadrupedCarriage";
import type { IArchetypeCaptureMember } from "./capture-subjects/IArchetypeCaptureMember";
import type { IArchetypeCaptureSubject } from "./capture-subjects/IArchetypeCaptureSubject";
import { createStillArchetypeCaptureSubject } from "./capture-subjects/createStillArchetypeCaptureSubject";
import { requireArchetypeFixture } from "../../internal/seeded-parameters/requireArchetypeFixture";

/**
 * Canonical coarse rig poses with their carried tack and contact marks.
 *
 * @returns Rest, neck-turn and head-turn views of the same seeded horse with
 *   riding and harness tack.
 */
export function archetypeCaptureAnimals(): IArchetypeCaptureSubject {
  const horse: Extract<ReturnType<typeof AutoMovieArchetypeHorse.create>, IAutoMovieResult.ISuccess<unknown>>["value"] =
    requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "both" }, 12));
  // The carrier of each part and contact at its place, as every ride binds
  // them: head tack on the head, neck tack and the nodding contacts on the
  // neck, the rest on the trunk; a bone part, the face bones included, has none.
  const { parts, contacts }: IQuadrupedCarriageOfResult = ofQuadrupedCarriage(
    horse,
    QuadrupedRecord(horse).species,
  );

  /*
   * An authored test angle isolates each axial control without changing the
   * rest input; 10 degrees lies inside the neck's and the atlas's declared
   * flexion (`prepareQuadrupedJointLimit`).
   */
  function turn(
    bone: AutoMovieArchetypeQuadrupedBody.Bone,
  ): Extract<ReturnType<typeof AutoMovieArchetypeHorse.create>, IAutoMovieResult.ISuccess<unknown>>["value"] {
    const joints: Pick<IAutoMovieJointPose, "flexion" | "abduction" | "twist">[] =
      [];
    joints[AutoMovieArchetypeQuadrupedSkeleton.INDEX[bone]] = {
      flexion: 10,
      abduction: 0,
      twist: 0,
    };
    return AutoMovieArchetypeQuadrupedSkeleton.pose(
      horse,
      joints,
      parts,
      contacts,
    );
  }
  const subject: IArchetypeCaptureSubject =
    createStillArchetypeCaptureSubject({
      "horse-rest": horse,
      "horse-neck": turn("neck"),
      "horse-head": turn("head"),
    });
  return {
    ...subject,
      members: subject.members.map(
      (
          member: IArchetypeCaptureMember,
        ): IArchetypeCaptureMember => ({ ...member, reference: horse }),
    ),
  };
}
