import {
  AutoMovieEngineGeometry,
  type AutoMovieEngineImplicitSkinning,
  AutoMovieEngineKinematics,
  AutoMovieEngineSkinning,
} from "@automovie/engine";
import type {
  AutoMovieViseme,
  IAutoMovieHumanOralAnatomy,
  IAutoMovieHumanPreparedSkin,
  IAutoMovieHumanPreparedSkinMouthPart,
  IAutoMovieMesh,
  IAutoMovieMeshMorphTarget,
  IAutoMovieMotionSample,
  IAutoMoviePose,
  IAutoMovieResolvedBone,
} from "@automovie/interface";

import { HUMAN_VISEME_TONGUE_CONTACTS } from "./HUMAN_VISEME_TONGUE_CONTACTS";
import type { IHumanVisemeTongueContact } from "./IHumanVisemeTongueContact";
import { applyHumanSkinDisplacement } from "./applyHumanSkinDisplacement";
import { fitHumanTongueContact } from "./fitHumanTongueContact";
import { prepareHumanSkinTargetShape } from "./prepareHumanSkinTargetShape";
import { humanSpeechLining } from "./humanSpeechLining";
import { humanVisemeTongueLandmarks } from "./humanVisemeTongueLandmarks";

/**
 * Bake tongue contact on the seven consonants after preparing the rig.
 *
 * The pose solver moves a landmark. Its neighbouring surface may still
 * cross the palate. Engwall 2001, section 5, constrains the articulated
 * tongue to the mouth boundary (docs/sources/engwall-2001-tongue-contact.md).
 * Use ordered sections as in VocalTractLab and read the lower crowns for
 * dental contact. Store the constrained positions on the tongue's speech
 * targets before any instance reads them. All other parts stay unchanged.
 *
 * @param prepared Skin carrying the fitted jaw and helper motions.
 * @param mouth Oral landmarks in millimetres.
 * @param tongue Bound tongue mesh receiving the speech targets.
 * @param project Reconstruction shared with the posed surface.
 * @param radius Contact support in metres, one rest thickness of the tongue.
 */
export function prepareHumanTongueContacts(
  prepared: IAutoMovieHumanPreparedSkin,
  mouth: IAutoMovieHumanOralAnatomy,
  tongue: IAutoMovieMesh,
  project: AutoMovieEngineImplicitSkinning.IProjectMeshContact,
  radius: number,
): void {
  const lining: IAutoMovieMesh = humanSpeechLining(prepared);
  const { skeleton, model, jointAxes, restFrames, restBones }: IAutoMovieHumanPreparedSkin = prepared;
  const resolve: ReturnType<typeof AutoMovieEngineKinematics.prepareResolvePose> =
    AutoMovieEngineKinematics.prepareResolvePose(skeleton, jointAxes, restFrames);
  const express: ReturnType<typeof AutoMovieEngineKinematics.prepareResolveExpressionJoints> =
    AutoMovieEngineKinematics.prepareResolveExpressionJoints(
      skeleton, model.expressionJoints ?? [], model.visemeJoints ?? [],
    );
  const follow: ReturnType<typeof AutoMovieEngineKinematics.prepareResolveHelperFollow> =
    AutoMovieEngineKinematics.prepareResolveHelperFollow(skeleton, jointAxes, restFrames);
  const neutral: IAutoMovieMotionSample = {
    pose: { skeleton: skeleton.id, root: null, joints: [] }, expression: null,
  };
  function reader(mesh: IAutoMovieMesh): (
    pose: IAutoMoviePose, bones: readonly IAutoMovieResolvedBone[], name: string,
    reconstruct?: AutoMovieEngineImplicitSkinning.IProjectMeshContact,
  ) => Float64Array {
    const skin: ReturnType<typeof AutoMovieEngineSkinning.prepareSkinMeshInto> =
      AutoMovieEngineSkinning.prepareSkinMeshInto(mesh, restBones, skeleton.helpers, jointAxes);
    const output: Float64Array = new Float64Array(mesh.positions.length);
    const targets: IAutoMovieMeshMorphTarget[] = [...(mesh.targets ?? [])];
    const morph: ReturnType<typeof AutoMovieEngineSkinning.prepareMorphTargetWeights> =
      AutoMovieEngineSkinning.prepareMorphTargetWeights(targets);
    return (
      pose: IAutoMoviePose, bones: readonly IAutoMovieResolvedBone[], name: string,
      reconstruct?: AutoMovieEngineImplicitSkinning.IProjectMeshContact,
    ): Float64Array => {
      const weights: (number | undefined)[] = morph(pose);
      const displacement: AutoMovieEngineImplicitSkinning.IDisplacement | undefined =
        reconstruct?.(bones, weights, pose.helpers);
      const index: number = targets.findIndex((t: IAutoMovieMeshMorphTarget): boolean => t.name === name);
      if (index >= 0) weights[index] = 1;
      skin(bones, output, weights, pose.helpers);
      if (displacement) applyHumanSkinDisplacement(output, displacement);
      return output;
    };
  }
  const surface: ReturnType<typeof reader> = reader(lining);
  const articulate: ReturnType<typeof reader> = reader(tongue);
  const lower: IAutoMovieMesh | undefined = prepared.mouthMeshes.find(
    (p: IAutoMovieHumanPreparedSkinMouthPart): boolean => p.name === "mouth.teeth.lower",
  )?.mesh;
  const incisors: ReturnType<typeof reader> | undefined =
    lower === undefined ? undefined : reader(lower);
  const carried: Float64Array = new Float64Array(tongue.positions.length);
  const jacobian: ReturnType<typeof AutoMovieEngineSkinning.prepareSkinJacobians> =
    AutoMovieEngineSkinning.prepareSkinJacobians(tongue, restBones, skeleton.helpers, jointAxes);
  const shape: ReturnType<typeof prepareHumanSkinTargetShape> = prepareHumanSkinTargetShape({
    positions: tongue.positions, normals: tongue.normals!, indices: tongue.indices!,
  });
  const vertices: number[] = Array.from(
    { length: tongue.positions.length / 3 }, (_: unknown, i: number): number => i,
  );
  const matrices: Float64Array = new Float64Array(9 * vertices.length);
  const { points, places }: ReturnType<typeof humanVisemeTongueLandmarks> =
    humanVisemeTongueLandmarks(mouth.tongue, mouth);
  const targets: IAutoMovieMeshMorphTarget[] = [...(tongue.targets ?? [])];
  for (const [viseme, contact] of Object.entries(HUMAN_VISEME_TONGUE_CONTACTS) as [
    AutoMovieViseme, IHumanVisemeTongueContact,
  ][]) {
    const name: string = `viseme_${viseme}`;
    const pose: IAutoMoviePose = follow(express(neutral, { [viseme]: 1 }).pose);
    const bones: readonly IAutoMovieResolvedBone[] = resolve(pose);
    const posed: Float64Array = surface(pose, bones, name);
    const index: number = targets.findIndex((t: IAutoMovieMeshMorphTarget): boolean => t.name === name);
    // The reader borrows one output buffer. Retain the rigid jaw sample
    // before reading the same mesh with the articulated helper chain.
    carried.set(articulate({ ...pose, helpers: [] }, bones, name));
    const fitted: IAutoMovieMeshMorphTarget = fitHumanTongueContact({
      tongue, name, shape, vertices, original: targets[index],
      carried, tip: contact.point === "tip",
      teeth: contact.place === "edge" ? incisors?.(pose, bones, name) : undefined,
      posed: articulate(pose, bones, name, project),
      matrices: jacobian(bones, vertices, matrices, pose.helpers),
      point: points[contact.point], target: places[contact.place],
      radius,
      query: AutoMovieEngineGeometry.createSignedMeshQuery(
        { positions: Array.from(posed), indices: lining.indices, normals: null, uvs: null, skin: null },
        { boundary: "open" },
      ),
    });
    if (index < 0) targets.push(fitted);
    else targets[index] = fitted;
  }
  tongue.targets = targets;
}
