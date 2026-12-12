import type {
  IAutoMovieHumanBindBone,
  IAutoMovieHumanBonePlacement,
  IAutoMovieHumanCanonicalBody,
  IAutoMovieHumanSkeleton,
  IAutoMoviePose,
} from "@automovie/interface";

import { humanCanonicalBodyPrepareDisplay } from "./humanCanonicalBodyPrepareDisplay";

/**
 * Read rest bones and current placements in Human's registered frame, in
 * metres. The rest data always describe the canonical T-pose expressed in
 * that frame. An omitted pose yields the rest centres with identity placement
 * rotations. With a pose, the output rotates and places each rig-carried
 * joint before converting its world transform to the display frame.
 *
 * Render the records under REFLECTION to put them in the canonical scene.
 * Three.js reverses face winding for that reflected world matrix.
 *
 * @param body The canonical body returned by prepare.
 * @param pose A pose of the body's canonical skeleton, or omit it for the
 *   T-pose.
 * @returns Rest bones with their radii, tips and any stock heel planes, plus
 *   the current placements and the pose's chest compression when it has
 *   one.
 */
export function humanCanonicalBodyDisplay(
  body: IAutoMovieHumanCanonicalBody.IBody,
  pose?: IAutoMoviePose,
): Pick<IAutoMovieHumanSkeleton.IOutput, "bones" | "posed" | "compression"> {
  const prepared: IAutoMovieHumanCanonicalBody.IDisplay =
    humanCanonicalBodyPrepareDisplay(body);
  const posed: IAutoMovieHumanBonePlacement[] =
    pose === undefined
      ? prepared.bones.map(
          (b: IAutoMovieHumanBindBone): IAutoMovieHumanBonePlacement => ({
            bone: b.bone,
            position: { x: b.position[0], y: b.position[1], z: b.position[2] },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
          }),
        )
      : prepared.posed(pose);
  return {
    bones: prepared.bones,
    posed,
    ...(pose?.compression === undefined
      ? {}
      : { compression: pose.compression }),
  };
}
