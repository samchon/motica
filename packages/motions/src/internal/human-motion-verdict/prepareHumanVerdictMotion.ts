import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanAuditMotion,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanVerdicts,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { prepareHumanGroundFrame } from "../floor-contact-audit/prepareHumanGroundFrame";
import { personContactSupport } from "../law/personContactSupport";
import type { IHumanVerdictPlayed } from "./IHumanVerdictPlayed";

/**
 * The performance as the motion the audits read.
 */
export function prepareHumanVerdictMotion(
  performance: IAutoMovieMotionHumanVerdicts.IPerformance,
  played: readonly IHumanVerdictPlayed[],
): IAutoMovieMotionHumanAuditMotion {
  function person(subject: string): IHumanVerdictPlayed {
    return played.find((entry): boolean => entry.subject === subject)!;
  }
  return {
    end: performance.end,
    segments: (
      subject: string,
    ): readonly IAutoMovieMotionHumanAuditMotion.ISpan[] => person(subject).audit,
    support: (
      support: IAutoMovieMotionHumanContactWindow.ISupport,
    ): ((t: number) => IAutoMovieRigidTransform) => {
      if (support.kind === "ground") {
        const frame: IAutoMovieRigidTransform = prepareHumanGroundFrame(support);
        return (): IAutoMovieRigidTransform => ({
          position: { ...frame.position },
          rotation: { ...frame.rotation },
        });
      }
      // A contact on a moving part rides the part's frame, not the prop's.
      if (support.kind === "prop") {
        const { subject, point }: typeof support = support;
        if (point === undefined || performance.site === undefined) return performance.prop(subject);
        const read: ReturnType<typeof performance.site> = performance.site(subject, point);
        return (t: number): IAutoMovieRigidTransform => {
          const observed: ReturnType<typeof read> = read(t);
          // The audit measures the displayed frame, including a retained
          // articulation. A published contact must identify a displayed site.
          if (observed.value === null)
            throw new Error(`Published support ${subject}.${point} has no frame at ${t} s`);
          return observed.value;
        };
      }
      const destination: ReturnType<typeof personContactSupport> =
        personContactSupport(support);
      const bone: AutoMovieHumanoidBone =
        destination.type === "bone"
          ? destination.bone
          : performance.performers.find(
              (
                p: IAutoMovieMotionHumanVerdicts.IPerformance["performers"][number],
              ): boolean => p.subject === support.subject,
            )!.body.surfaces.regions[destination.region].bone;
      const place: number = AutoMovieEngineBoneIndex[bone];
      const carried: (t: number) => IAutoMovieResolvedBones =
        performance.bones(support.subject);
      return (t: number): IAutoMovieRigidTransform =>
        AutoMovieEngineRigidTransform.bone(carried(t)[place]!);
    },
    water: (subject: string): ((t: number) => boolean) => person(subject).water,
    bones: performance.bones.bind(performance),
  };
}
