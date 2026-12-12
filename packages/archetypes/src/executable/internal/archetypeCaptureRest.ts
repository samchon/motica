import type { IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeDog } from "../../animals/AutoMovieArchetypeDog";
import { AutoMovieArchetypeEquine } from "../../animals/AutoMovieArchetypeEquine";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { AutoMovieArchetypeQuadrupedRest } from "../../animals/AutoMovieArchetypeQuadrupedRest";
import type { AutoMovieArchetypeQuadrupedRestPlan } from "../../animals/AutoMovieArchetypeQuadrupedRestPlan";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { posedQuadrupedBarrel } from "../../internal/quadruped-anatomy/posedQuadrupedBarrel";
import { ofQuadrupedCarriage } from "../../internal/quadruped-placement/ofQuadrupedCarriage";
import type { IArchetypeCaptureInstant } from "./capture-subjects/IArchetypeCaptureInstant";
import type { IArchetypeCaptureMember } from "./capture-subjects/IArchetypeCaptureMember";
import type { ArchetypeCaptureSubjectFactory } from "./capture-subjects/ArchetypeCaptureSubjectFactory";
import type { IArchetypeCaptureSubject } from "./capture-subjects/IArchetypeCaptureSubject";
import { requireArchetypeFixture } from "../../internal/seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../../internal/seeded-parameters/readArchetypeOperation";

/**
 * Draw canonical dog and saddle-horse authored rest cycles.
 *
 * The two-second transitions, one-second hold and preferred distal carriage
 * are authored presentation choices. Each tail keeps its
 * carriage and drapes over the floor where the floor reaches it.
 * Ordinary producers build the dog with its authored collar/lead and the
 * short-stirrup saddle horse. Its torso pitch aligns the trunk/rear capsule
 * axes for floor support; it is not a measured horse rest angle. Their rest
 * samples supply geometry, contacts and terminal goals. Each clip is planned when its subject
 * is selected, so a fold the joints' ranges refuse fails that subject alone,
 * not the catalog that lists every other subject beside it.
 *
 * @returns Dog/horse rest subjects with declared goals, current geometry and
 *   cycle events.
 */
export function archetypeCaptureRest(): Readonly<
  Record<string, ArchetypeCaptureSubjectFactory>
> {
  const params: Omit<
    AutoMovieArchetypeQuadrupedRestPlan.IParams,
    "parts" | "contacts" | "folded"
  > = {
    floorY: 0,
    loweringSeconds: 2,
    restingSeconds: 1,
    risingSeconds: 2,
    restPitch: 0,
    windows: {
      body: { startShare: 0, endShare: 1 },
      fore: { startShare: 0, endShare: 1 },
      hind: { startShare: 0, endShare: 1 },
    },
  };
  return {
    "rest-dog": (): IArchetypeCaptureSubject => {
      const dog: Extract<ReturnType<typeof AutoMovieArchetypeDog.create>, IAutoMovieResult.ISuccess<unknown>>["value"] =
        requireArchetypeFixture(AutoMovieArchetypeDog.create({
          ...AutoMovieArchetypeDog.REFERENCE,
          cohort: "pet",
          tempo: 0,
          collar: {
            width: 0.02,
            thickness: 0.003,
            leadLength: 0.6,
            leadRadius: 0.004,
          },
        }));
      const dogCarriers: ReturnType<typeof ofQuadrupedCarriage> =
        ofQuadrupedCarriage(dog, AutoMovieArchetypeQuadruped.species(dog));
      return subject(
        "dog",
        dog,
        (): AutoMovieArchetypeQuadrupedRestPlan.IClip<
          AutoMovieArchetypeDog.Affordance,
          AutoMovieArchetypeQuadrupedBody.Dimension
        > =>
          readArchetypeOperation(AutoMovieArchetypeQuadrupedRest.plan(dog, {
            ...params,
            ...dogCarriers,
            folded: {
              fore: { thirdDegrees: -120, fourthDegrees: -50, support: "projected" },
              hind: { thirdDegrees: -95, fourthDegrees: 80, support: "projected" },
            },
          })),
      );
    },
    "rest-horse": (): IArchetypeCaptureSubject => {
      const horse: Extract<ReturnType<typeof AutoMovieArchetypeHorse.create>, IAutoMovieResult.ISuccess<unknown>>["value"] =
        requireArchetypeFixture(AutoMovieArchetypeHorse.create({
          tack: "saddle",
          withersHeight: AutoMovieArchetypeEquine.JENSEN.withers,
          stirrupDrop: AutoMovieArchetypeHorse.BANDS.stirrupDrop.minimum,
          tempo: 0,
        }));
      const front: IAutoMovieVector3 = axisEnd(horse, "trunk");
      const rear: IAutoMovieVector3 = axisEnd(horse, "hindquarters");
      const carriers: ReturnType<typeof ofQuadrupedCarriage> =
        ofQuadrupedCarriage(horse, AutoMovieArchetypeQuadruped.species(horse));
      return subject(
        "horse",
        horse,
        (): AutoMovieArchetypeQuadrupedRestPlan.IClip<
          AutoMovieArchetypeEquine.Affordance,
          AutoMovieArchetypeEquine.Dimension
        > =>
          readArchetypeOperation(AutoMovieArchetypeQuadrupedRest.plan(horse, {
            ...params,
            ...carriers,
            folded: {
              fore: { thirdDegrees: -110, fourthDegrees: 5, support: "projected" },
              hind: { thirdDegrees: -105, fourthDegrees: 55, support: "projected" },
            },
            restPitch:
              (Math.atan2(front.y - rear.y, front.z - rear.z) * 180) / Math.PI,
          })),
      );
    },
  };
}

/*
 * Barrel-axis low end supplies a geometric torso-support pitch, without a
 * species pose preset.
 */
function axisEnd(
  animal: AutoMovieArchetype,
  id: "trunk" | "hindquarters",
): IAutoMovieVector3 {
  return posedQuadrupedBarrel(animal, id).to;
}

/*
 * Preserve one sample for both drawing and its independently observable
 * terminal goals. The clip belongs to that subject's prepared sampling state.
 */
function subject<Id extends string, Dimension extends string>(
  name: string,
  animal: AutoMovieArchetype<Id, Dimension>,
  plan: () => AutoMovieArchetypeQuadrupedRestPlan.IClip<Id, Dimension>,
): IArchetypeCaptureSubject {
  const clip: AutoMovieArchetypeQuadrupedRestPlan.IClip<Id, Dimension> = plan();
  return {
    members: [
      {
        name,
        reference: animal,
        at: (
          seconds: number,
        ): ReturnType<IArchetypeCaptureMember["at"]> => {
          const sample: AutoMovieArchetypeQuadrupedRestPlan.ISample<
            Id,
            Dimension
          > = clip.sample(seconds);
          return {
            archetype: sample.animal,
            goals: new Map(
              [...sample.feet].map(
                ([limb, point]: [
                  AutoMovieArchetypeQuadrupedBody.Limb,
                  IAutoMovieVector3,
                ]): [
                  AutoMovieArchetypeQuadrupedBody.Bone,
                  IAutoMovieVector3,
                ] => [AutoMovieArchetypeQuadrupedBody.BONES[limb][3]!, point],
              ),
            ),
          };
        },
      },
    ],
    get duration(): number {
      return clip.duration;
    },
    get instants(): readonly IArchetypeCaptureInstant[] {
      return Object.entries(clip.events).map(
        ([label, time]: [string, number]): IArchetypeCaptureInstant => ({
          time,
          label,
        }),
      );
    },
  };
}
