import type {
  AutoMovieQuaternionTuple,
  AutoMovieVector3Tuple,
} from "@automovie/interface";

import type { IHumanRigidMotion } from "../face-units/IHumanRigidMotion";
import { humanSkeletonMathRotate } from "../kinematics/skeleton-math/humanSkeletonMathRotate";
import { HUMAN_SPOKEN_VISEMES } from "./HUMAN_SPOKEN_VISEMES";
import type { IHumanJawRig } from "./IHumanJawRig";
import { humanJawAngles } from "./humanJawAngles";

/**
 * The jaw's motion under each of Meta's visemes but `sil`, from the lower
 * teeth's motion in MakeHuman's `visemes02` target of its name.
 *
 * HM08's lower teeth move rigidly under a viseme's target, so their fitted
 * motion `H = (R, t)` (`fitHumanFaceUnitJaw`) is the jaw's. The jaw joint
 * turns by `R` about its pivot `p`, the clinical angles of `R`
 * (`humanJawAngles`), and leaves as `residual` the slide that turn misses of
 * `H`, `t - (p - R p)`, which the viseme's target carries on the skin and on
 * the lower mouth parts as a jaw channel's residual is carried (Derived).
 *
 * Reference: MakeHuman community, `visemes02` targets (CC0), the 15 visemes
 * of Meta's Oculus Lipsync (`viseme_sil` .. `viseme_U`).
 *
 * @param jaw The jaw: its pivot and lower incisors' edge.
 * @param fit The lower teeth's motion in a target, or `null` without it.
 * @returns Each viseme's jaw motion at weight 1, named `viseme_<name>`, in
 *   Meta's order.
 */
export function deriveHumanVisemeJaws(
  jaw: Pick<IHumanJawRig, "pivot" | "incisor">,
  fit: (name: string) => IHumanRigidMotion | null,
): IHumanJawRig.IMotion[] {
  const p: AutoMovieVector3Tuple = jaw.pivot;
  const motions: IHumanJawRig.IMotion[] = [];
  for (const viseme of HUMAN_SPOKEN_VISEMES) {
    const channel: string = `viseme_${viseme}`;
    const motion: IHumanRigidMotion | null = fit(channel);
    if (motion === null) continue;
    // The turn's sign so its scalar part is not negative, as the engine
    // aligns a joint's quaternion with the identity's.
    const sign: number = motion.rotation[3] < 0 ? -1 : 1;
    const rotation: AutoMovieQuaternionTuple = motion.rotation.map(
      (c: number): number => sign * c,
    ) as AutoMovieQuaternionTuple;
    const turned: AutoMovieVector3Tuple = humanSkeletonMathRotate(rotation, p);
    const residual: AutoMovieVector3Tuple = [
      motion.translation[0] - (p[0] - turned[0]),
      motion.translation[1] - (p[1] - turned[1]),
      motion.translation[2] - (p[2] - turned[2]),
    ];
    const arm: AutoMovieVector3Tuple = humanSkeletonMathRotate(rotation, [
      jaw.incisor[0] - p[0],
      jaw.incisor[1] - p[1],
      jaw.incisor[2] - p[2],
    ]);
    const [flexion, abduction, twist] = humanJawAngles(rotation);
    motions.push({
      channel,
      flexion,
      abduction,
      twist,
      rotation,
      residual,
      incisorShift: [
        arm[0] + p[0] + residual[0] - jaw.incisor[0],
        arm[1] + p[1] + residual[1] - jaw.incisor[1],
        arm[2] + p[2] + residual[2] - jaw.incisor[2],
      ],
    });
  }
  return motions;
}
