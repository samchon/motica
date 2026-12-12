import { AutoMovieEngineKinematics } from "@automovie/engine";
import type {
  AutoMovieHumanSkinPreparationStageName,
  AutoMovieQuaternionTuple,
  AutoMovieSkinJoint,
  AutoMovieVector3Tuple,
  IAutoMovieBone,
  IAutoMovieConstructionRealization,
  IAutoMovieExpressionJoint,
  IAutoMovieHelperBone,
  IAutoMovieHumanPreparedSkin,
  IAutoMovieHumanPreparedSkinEye,
  IAutoMovieHumanPreparedSkinMouthPart,
  IAutoMovieHumanSegmentFrame,
  IAutoMovieHumanSkinDiscardSummary,
  IAutoMovieHumanSkinPreparationStage,
  IAutoMovieHumanSkinWeightBinding,
  IAutoMovieMesh,
  IAutoMovieMeshMorphTarget,
  IAutoMovieMeshPhysicalVertices,
  IAutoMovieModel,
  IAutoMovieModelPart,
  IAutoMovieResolvedBone,
  IAutoMovieSkeleton,
  IAutoMovieVisemeJoint,
} from "@automovie/interface";

import type { IHumanBodyRig } from "../body-rig/IHumanBodyRig";
import { deriveHumanBodyRig } from "../body-rig/deriveHumanBodyRig";
import { deriveHumanBodyStrain } from "../body-rig/deriveHumanBodyStrain";
import { shareHumanBodySkinWeights } from "../body-rig/shareHumanBodySkinWeights";
import type { IHumanBodyWeightBinding } from "../body-weights/IHumanBodyWeightBinding";
import { transferHumanBodyWeights } from "../body-weights/transferHumanBodyWeights";
import { HUMAN_EYE_TURN } from "../eye-rig/HUMAN_EYE_TURN";
import type { IHumanLidRig } from "../eye-rig/IHumanLidRig";
import { deriveHumanLidMargins } from "../eye-rig/deriveHumanLidMargins";
import { deriveHumanLidRig } from "../eye-rig/deriveHumanLidRig";
import { paintHumanEyeGlobe } from "../eye-rig/paintHumanEyeGlobe";
import { prepareHumanLidTargets } from "../eye-rig/prepareHumanLidTargets";
import { weighHumanLids } from "../eye-rig/weighHumanLids";
import type { IHumanFaceUnitsFollowers } from "../face-units/IHumanFaceUnitsFollowers";
import type { IHumanFaceUnitsRegion } from "../face-units/IHumanFaceUnitsRegion";
import type { IHumanRigidMotion } from "../face-units/IHumanRigidMotion";
import { carryHumanFaceUnitLids } from "../face-units/carryHumanFaceUnitLids";
import { fitHumanFaceUnitJaw } from "../face-units/fitHumanFaceUnitJaw";
import { followHumanMouthRims } from "../face-units/followHumanMouthRims";
import { prepareHumanFaceUnitRegion } from "../face-units/prepareHumanFaceUnitRegion";
import { prepareHumanFaceUnitTargets } from "../face-units/prepareHumanFaceUnitTargets";
import { splitHumanFaceUnitJaw } from "../face-units/splitHumanFaceUnitJaw";
import { prepareHumanImplicitContact } from "../self-contact/prepareHumanImplicitContact";
import { HUMAN_MOUTH_LINING_OWNERS } from "./HUMAN_MOUTH_LINING_OWNERS";
import type { IHumanDerivedSkinRig } from "./IHumanDerivedSkinRig";
import type { IHumanJawRig } from "./IHumanJawRig";
import type { IHumanMouthLiningField } from "./IHumanMouthLiningField";
import type { IHumanTongueBinding } from "./IHumanTongueBinding";
import type { IHumanTongueRest } from "./IHumanTongueRest";
import type { IHumanTongueRig } from "./IHumanTongueRig";
import type { IPrepareHumanSkinOptions } from "./IPrepareHumanSkinOptions";
import { buildHumanSkinCorrectives } from "./buildHumanSkinCorrectives";
import { chainCoincidentHumanSkinVertices } from "./chainCoincidentHumanSkinVertices";
import { deriveHumanJawRig } from "./deriveHumanJawRig";
import { deriveHumanSkinSkeleton } from "./deriveHumanSkinSkeleton";
import { deriveHumanTongueRig } from "./deriveHumanTongueRig";
import { deriveHumanVisemeJaws } from "./deriveHumanVisemeJaws";
import { fillHumanMouthLining } from "./fillHumanMouthLining";
import { groupCoincidentHumanSkinVertices } from "./groupCoincidentHumanSkinVertices";
import { humanVisemeJoints } from "./humanVisemeJoints";
import { prepareHumanJawTargets } from "./prepareHumanJawTargets";
import { prepareHumanJawRedistribution } from "./prepareHumanJawRedistribution";
import { prepareHumanLipContact } from "./prepareHumanLipContact";
import { prepareHumanPhysicalVertices } from "./prepareHumanPhysicalVertices";
import { prepareHumanSkinTargetShape } from "./prepareHumanSkinTargetShape";
import { prepareHumanSkinWeightEvaluator } from "./prepareHumanSkinWeightEvaluator";
import { readHumanMouthRimSides } from "./readHumanMouthRimSides";
import { restoreHumanSkin } from "./restoreHumanSkin";
import { smoothHumanSkinWeights } from "./smoothHumanSkinWeights";
import { solveHumanVisemeTongues } from "./solveHumanVisemeTongues";
import { swapSkinJointSide } from "./swapSkinJointSide";
import { truncateAndNormalizeWeights } from "./truncateAndNormalizeWeights";

/**
 * Prepare an immutable skinned realistic Human from a realized neutral skin
 * mesh and its anatomical segment frames.
 *
 * Every per-vertex table is a flat typed or number array indexed by vertex,
 * owner or palette joint; objects are built only where an API returns one.
 * Each stage's wall-clock time is recorded in `stages`.
 */
export function prepareHumanSkin(
  mesh: Pick<
    IAutoMovieConstructionRealization.IMesh,
    "positions" | "indices" | "coordinates" | "owners"
  >,
  frames: ReadonlyMap<string, IAutoMovieHumanSegmentFrame>,
  options: IPrepareHumanSkinOptions,
): IAutoMovieHumanPreparedSkin {
  const revision: string = options.revision ?? "default";
  const skeletonId: string = options.skeletonId ?? "human-realistic";
  const method: "linear" | "dual-quaternion" =
    options.method ?? "dual-quaternion";
  const includeCorrectives: boolean =
    options.bodyRig !== true && options.correctives !== false;
  const stages: IAutoMovieHumanSkinPreparationStage[] = [];
  let clock: number = performance.now();
  function lap(stage: AutoMovieHumanSkinPreparationStageName): void {
    const now: number = performance.now();
    const elapsed: number = now - clock;
    stages.push({ stage, milliseconds: elapsed });
    if (options.onStage === undefined) clock = now;
    else {
      options.onStage({ stage, milliseconds: elapsed });
      clock = performance.now();
    }
  }

  const { mouth, faceLandmarks } = options;
  const eye: IAutoMovieHumanSegmentFrame | undefined = frames.get("eye");
  if (eye === undefined)
    throw new Error('prepareHumanSkin: missing segment frame "eye".');
  const jaw: IHumanJawRig = deriveHumanJawRig(eye.origin, mouth);
  const rig: IHumanDerivedSkinRig = deriveHumanSkinSkeleton(
    frames,
    jaw,
    skeletonId,
  );
  const resolveRest = AutoMovieEngineKinematics.prepareResolvePose(
    rig.skeleton,
    rig.jointAxes,
    rig.restFrames,
  );
  const restBones: readonly IAutoMovieResolvedBone[] = resolveRest({
    skeleton: skeletonId,
    root: null,
    joints: [],
  });
  // The tongue's helpers ride the jaw, as MetaHuman's tongue joints ride
  // FACIAL_C_TeethLower.
  const jawRest: IAutoMovieResolvedBone = restBones.find(
    (b: IAutoMovieResolvedBone): boolean => b.bone === "jaw",
  )!;
  const jawFrame = {
    position: [
      jawRest.worldPosition.x,
      jawRest.worldPosition.y,
      jawRest.worldPosition.z,
    ],
    rotation: [
      jawRest.worldRotation.x,
      jawRest.worldRotation.y,
      jawRest.worldRotation.z,
      jawRest.worldRotation.w,
    ] as AutoMovieQuaternionTuple,
  };
  const tongue: IHumanTongueRig = deriveHumanTongueRig(
    mouth.tongue,
    jaw.headTurn,
    jawFrame,
  );
  const body: IHumanBodyRig | undefined = options.bodyRig
    ? deriveHumanBodyRig({
        bones: rig.skeleton.bones,
        restBones,
        jointAxes: rig.jointAxes,
        restFrames: rig.restFrames,
        positions: mesh.positions,
        indices: mesh.indices,
      })
    : undefined;
  // The lids' helpers join once the skin shows where the lids meet.
  const helpers: IAutoMovieHelperBone[] = [
    ...(rig.skeleton.helpers ?? []),
    ...tongue.helpers,
    ...(body?.helpers ?? []),
  ];
  lap("skeleton");

  const vertexCount: number = mesh.positions.length / 3;
  const ownerCount: number = mesh.owners.length;

  // Normalize station coordinate `a` into [0, 1] per surface owner.
  const ownerStationMin: Float64Array = new Float64Array(ownerCount).fill(
    Infinity,
  );
  const ownerStationMax: Float64Array = new Float64Array(ownerCount).fill(
    -Infinity,
  );
  for (let v: number = 0; v < vertexCount; ++v) {
    const oi: number = mesh.coordinates[3 * v]!;
    const a: number = mesh.coordinates[3 * v + 1]!;
    if (a < ownerStationMin[oi]!) ownerStationMin[oi] = a;
    if (a > ownerStationMax[oi]!) ownerStationMax[oi] = a;
  }
  const coordinates: Float64Array = new Float64Array(3 * vertexCount);
  for (let v: number = 0; v < vertexCount; ++v) {
    const oi: number = mesh.coordinates[3 * v]!;
    const span: number = ownerStationMax[oi]! - ownerStationMin[oi]!;
    coordinates[3 * v] = oi;
    coordinates[3 * v + 1] =
      span > 1e-9
        ? (mesh.coordinates[3 * v + 1]! - ownerStationMin[oi]!) / span
        : 0;
    coordinates[3 * v + 2] = mesh.coordinates[3 * v + 2]!;
  }
  lap("coordinates");

  // The evaluator still assigns roll weights. Keep those slots last so
  // their families can absorb them without moving the other bindings.
  const palette: AutoMovieSkinJoint[] = [
    ...rig.skeleton.bones.map((bone: IAutoMovieBone): AutoMovieSkinJoint => bone.bone),
    ...(body?.helpers ?? []).map(
      (helper: IAutoMovieHelperBone): AutoMovieSkinJoint => helper.bone,
    ),
  ];
  const sharedPalette: number = palette.length;
  for (const helper of rig.rollHelpers) palette.push(helper.name);
  const paletteIndex: Map<AutoMovieSkinJoint, number> = new Map(
    palette.map(
      (j: AutoMovieSkinJoint, i: number): [AutoMovieSkinJoint, number] => [
        j,
        i,
      ],
    ),
  );

  const boneIndices: number[] = new Array<number>(vertexCount * 4);
  const weights: number[] = new Array<number>(vertexCount * 4);
  const ownerMaxDiscard: Float64Array = new Float64Array(ownerCount);
  const ownerSumDiscard: Float64Array = new Float64Array(ownerCount);
  const ownerVertCount: Int32Array = new Int32Array(ownerCount);

  // Evaluate shape-invariant weights directly into packed arrays.
  const evaluateAtPoint = prepareHumanSkinWeightEvaluator(rig, mouth);
  for (let v: number = 0; v < vertexCount; ++v) {
    const oi: number = mesh.coordinates[3 * v]!;
    const b: IAutoMovieHumanSkinWeightBinding = evaluateAtPoint(
      mesh.owners[oi]!,
      [
        mesh.positions[3 * v]!,
        mesh.positions[3 * v + 1]!,
        mesh.positions[3 * v + 2]!,
      ],
    );
    const off: number = v * 4;
    boneIndices[off] = paletteIndex.get(b.joints[0])!;
    boneIndices[off + 1] = paletteIndex.get(b.joints[1])!;
    boneIndices[off + 2] = paletteIndex.get(b.joints[2])!;
    boneIndices[off + 3] = paletteIndex.get(b.joints[3])!;
    weights[off] = b.weights[0];
    weights[off + 1] = b.weights[1];
    weights[off + 2] = b.weights[2];
    weights[off + 3] = b.weights[3];
    if (b.discardedMass > ownerMaxDiscard[oi]!)
      ownerMaxDiscard[oi] = b.discardedMass;
    ownerSumDiscard[oi] = ownerSumDiscard[oi]! + b.discardedMass;
    ownerVertCount[oi] = ownerVertCount[oi]! + 1;
  }
  lap("weights");

  // Smooth body weights on a 10-micrometre grid. Opposite lip rims can
  // share one of those cells when the mouth closes. Use the engine's
  // nanometre topology for physical aliases, jaw weights and facial motion
  // to keep the two sides of the fissure independent.
  const micro: Int32Array = groupCoincidentHumanSkinVertices(
    mesh.positions,
    1e5,
  );
  const nano: Int32Array = groupCoincidentHumanSkinVertices(
    mesh.positions,
    1e9,
  );
  // Sum each group's weights per palette joint, in vertex then slot order, into
  // one reused accumulator; `touched` keeps first-touch order.
  const accumulated: Float64Array = new Float64Array(palette.length);
  const touched: number[] = [];
  for (const group of chainCoincidentHumanSkinVertices(micro)) {
    for (const vi of group) {
      const off: number = vi * 4;
      for (let k: number = 0; k < 4; ++k) {
        const w: number = weights[off + k]!;
        if (w > 0) {
          const j: number = boneIndices[off + k]!;
          if (accumulated[j] === 0) touched.push(j);
          accumulated[j] = accumulated[j]! + w;
        }
      }
    }
    const shared: IAutoMovieHumanSkinWeightBinding =
      truncateAndNormalizeWeights(
        touched.map((j: number): [AutoMovieSkinJoint, number] => [
          palette[j]!,
          accumulated[j]!,
        ]),
      );
    for (const j of touched) accumulated[j] = 0;
    touched.length = 0;
    const j0: number = paletteIndex.get(shared.joints[0])!;
    const j1: number = paletteIndex.get(shared.joints[1])!;
    const j2: number = paletteIndex.get(shared.joints[2])!;
    const j3: number = paletteIndex.get(shared.joints[3])!;
    for (const vi of group) {
      const off: number = vi * 4;
      boneIndices[off] = j0;
      boneIndices[off + 1] = j1;
      boneIndices[off + 2] = j2;
      boneIndices[off + 3] = j3;
      weights[off] = shared.weights[0];
      weights[off + 1] = shared.weights[1];
      weights[off + 2] = shared.weights[2];
      weights[off + 3] = shared.weights[3];
    }
  }
  lap("weld");

  // Geodesic mesh-graph harmonic smoothing across sewn collars (trunk<->root.arm<->arm,
  // trunk<->band.leg<->leg, hand<->finger.*, knee, elbow) with Dirichlet locks on rigid
  // appendages and the lining, which the lining's fill sets.
  smoothHumanSkinWeights({
    vertexCount,
    positions: mesh.positions,
    indices: mesh.indices,
    coordinates: mesh.coordinates,
    owners: mesh.owners,
    coincident: micro,
    jointCount: palette.length,
    boneIndices,
    weights,
    pelvisOriginMetres: rig.jointPositions.get("hips")!,
    kept: HUMAN_MOUTH_LINING_OWNERS,
  });
  lap("smoothing");

  // The registered surface uses the same rest normals as the drawn skin.
  const positions: number[] = Array.from(mesh.positions);
  const indices: number[] = Array.from(mesh.indices);
  const normals: number[] = computeSmoothNormals(positions, indices);
  lap("normals");

  if (body !== undefined) {
    const binding: IHumanBodyWeightBinding = {
      positions,
      normals,
      indices,
      jointPositions: rig.jointPositions,
      coincident: micro,
      palette,
      paletteIndex,
      boneIndices,
      weights,
    };
    transferHumanBodyWeights(binding);
    lap("bodyTransfer");
    shareHumanBodySkinWeights({ ...binding, share: body.share });
    palette.length = sharedPalette;
    lap("bodyWeights");
  }

  // Share the globe in the bone's rest frame between the lids and the model.
  const eyeMeshes: IAutoMovieHumanPreparedSkinEye[] = (
    options.eyePieces ?? []
  ).map((
    piece: NonNullable<IPrepareHumanSkinOptions["eyePieces"]>[number],
  ): IAutoMovieHumanPreparedSkinEye => {
    const bone: "leftEye" | "rightEye" = piece.name.endsWith(".mirror")
      ? "leftEye"
      : "rightEye";
    const mesh: IAutoMovieMesh = rigidMesh(piece, rig.jointPositions.get(bone)!);
    return {
      bone,
      name: piece.name,
      mesh: { ...mesh, colors: paintHumanEyeGlobe(mesh.positions) },
    };
  });
  lap("eyes");

  // HM08's face bound to the skin, and its head and jaw weights carried onto
  // the face, as MPFB2 carries a proxy's weights from its base mesh.
  const crease: Map<number, number> = new Map();
  const rimSides: Int8Array = readHumanMouthRimSides(
    mesh.indices,
    mesh.coordinates,
    mesh.owners,
    crease,
  );
  const lipContact: (z: number) => number = prepareHumanLipContact(
    mesh.positions,
    rimSides,
    mouth,
  );
  const region: IHumanFaceUnitsRegion = prepareHumanFaceUnitRegion({
    positions: mesh.positions,
    coordinates: mesh.coordinates,
    owners: mesh.owners,
    palette,
    boneIndices,
    weights,
    rimSides,
    lipContact,
    landmarks: faceLandmarks,
  });
  splitHumanFaceUnitJaw(region, palette, nano, boneIndices, weights);

  // Each eye's lids turn about its globe, as MetaHuman's eyelid joints do,
  // and take MPFB2's orbicularis shares of the head weight.
  const lids: IHumanLidRig | null =
    eyeMeshes.length === 0
      ? null
      : deriveHumanLidRig({
          positions: mesh.positions,
          ...deriveHumanLidMargins(mesh),
          ...carryHumanFaceUnitLids(region, vertexCount, micro),
          eyes: (["leftEye", "rightEye"] as const).flatMap(
            (bone: "leftEye" | "rightEye"): Parameters<typeof deriveHumanLidRig>[0]["eyes"] => {
              const globe: IAutoMovieHumanPreparedSkinEye | undefined =
                eyeMeshes.find(
                  (piece: IAutoMovieHumanPreparedSkinEye): boolean =>
                    piece.bone === bone,
                );
              if (globe === undefined) return [];
              return [{
                bone,
                rest: rig.skeleton.bones.find(
                  (b: IAutoMovieBone): boolean => b.bone === bone,
                )!.rest,
                centre: rig.jointPositions.get(bone)!,
                globe: globe.mesh.positions,
              }];
            },
          ),
          head: restBones.find((b: IAutoMovieResolvedBone): boolean => b.bone === "head")!
            .worldRotation,
        });
  if (lids !== null) {
    for (const helper of lids.helpers) {
      paletteIndex.set(helper.bone, palette.length);
      palette.push(helper.bone);
    }
    weighHumanLids(lids, palette, boneIndices, weights, mesh, nano);
  }
  const skeleton: IAutoMovieSkeleton = {
    ...rig.skeleton,
    helpers: [...helpers, ...(lids?.helpers ?? [])],
    ...(body === undefined ? {} : { drivers: body.drivers }),
  };
  lap("faceBinding");

  // Jaw weights and posed displacements share one harmonic solve operator
  // between the moving lip rims and the mucosa bound to each jaw.
  const liningField: IHumanMouthLiningField | null = fillHumanMouthLining({
    crease,
    positions: mesh.positions,
    indices: mesh.indices,
    coordinates: mesh.coordinates,
    owners: mesh.owners,
    coincident: nano,
    mouth,
    boneIndices,
    weights,
  });
  lap("lining");

  const physicalVertices: IAutoMovieMeshPhysicalVertices | undefined =
    prepareHumanPhysicalVertices(nano);
  const discardedWeightStats: Record<
    string,
    IAutoMovieHumanSkinDiscardSummary
  > = {};
  for (let oi: number = 0; oi < ownerCount; ++oi) {
    const n: number = ownerVertCount[oi]!;
    if (n === 0) continue;
    discardedWeightStats[mesh.owners[oi]!] = {
      max: ownerMaxDiscard[oi]!,
      mean: ownerSumDiscard[oi]! / n,
      vertexCount: n,
    };
  }
  lap("physical");

  const targets: IAutoMovieMeshMorphTarget[] = includeCorrectives
    ? buildHumanSkinCorrectives(positions, rig, {
        joints: palette,
        boneIndices,
        weights,
      })
    : [];
  if (includeCorrectives) lap("correctives");

  // MakeHuman's face targets, carried from HM08 onto the face; the jaw
  // channels' turn the jaw joint, and their targets keep what the turn leaves.
  const shape = prepareHumanSkinTargetShape({ positions, normals, indices });
  const followers: IHumanFaceUnitsFollowers = followHumanMouthRims({
    positions,
    indices,
    coincident: nano,
    lining: region.lining,
    rims: region.rims,
    mouth,
  });
  const carried: IAutoMovieMeshMorphTarget[] = prepareHumanFaceUnitTargets(
    region,
    followers,
    nano,
    shape,
  );
  const jawPalette: number = paletteIndex.get("jaw")!;
  const jawWeights: Float64Array = new Float64Array(vertexCount);
  for (let k: number = 0; k < 4 * vertexCount; ++k)
    if (boneIndices[k] === jawPalette)
      jawWeights[k >> 2] = jawWeights[k >> 2]! + weights[k]!;
  const motions: Map<string, IHumanRigidMotion> = new Map();
  for (const channel of jaw.channels) {
    const motion: IHumanRigidMotion | null = fitHumanFaceUnitJaw(
      region,
      channel.channel,
    );
    if (motion !== null) motions.set(channel.channel, motion);
  }
  // The visemes' jaws: each visemes02 target's lower teeth, whose turn the
  // jaw joint takes and whose target keeps what the turn leaves; the tongue
  // closes each consonant's contact under its viseme's jaw.
  for (const unit of region.units.targets)
    if (unit.pack === "visemes02" && unit.name !== "viseme_sil") {
      const motion: IHumanRigidMotion | null = fitHumanFaceUnitJaw(
        region,
        unit.name,
      );
      if (motion !== null) motions.set(unit.name, motion);
    }
  const visemeJaws: IHumanJawRig.IMotion[] = deriveHumanVisemeJaws(
    jaw,
    (name: string): IHumanRigidMotion | null => motions.get(name) ?? null,
  );
  const visemeJoints: IAutoMovieVisemeJoint[] = humanVisemeJoints(
    visemeJaws,
    solveHumanVisemeTongues({
      rig: tongue,
      tongue: mouth.tongue,
      mouth,
      jaw: jawFrame,
      jaws: visemeJaws,
    }),
    tongue.motions,
  );
  // The lids' and the gaze's motion is the lid helpers' and their
  // correctives; the lid channels' targets keep the face beyond the lids.
  const lidTargets: IAutoMovieMeshMorphTarget[] =
    lids === null
      ? []
      : prepareHumanLidTargets({
          rig: lids,
          positions,
          palette,
          boneIndices,
          weights,
          method,
          head: restBones.find((b: IAutoMovieResolvedBone): boolean => b.bone === "head")!,
          eyes: restBones,
          resolve: resolveRest,
          follow: AutoMovieEngineKinematics.prepareResolveHelperFollow(
            skeleton,
            rig.jointAxes,
            rig.restFrames,
          ),
          skeleton,
          carried,
          shape,
        });
  targets.push(
    ...carried.filter(
      (t: IAutoMovieMeshMorphTarget): boolean =>
        !motions.has(t.name) && !lids?.sides.some(
          (side: IHumanLidRig.ISide): boolean =>
            LID_TARGETS.test(t.name) &&
            t.name.endsWith(side.eye === "leftEye" ? "Left" : "Right"),
        ),
    ),
    ...lidTargets,
    ...prepareHumanJawTargets({
      jaw: { ...jaw, channels: [...jaw.channels, ...visemeJaws] },
      method,
      positions,
      indices,
      jawWeights,
      redistributeJaw: prepareHumanJawRedistribution(
        paletteIndex.get("head")!, jawPalette, boneIndices, weights,
      ),
      carried,
      motions,
      liningField,
      lining: region.lining,
      rimSides,
      lipContact,
      mouth,
      followers,
      shape,
    }),
  );
  const expressionJoints: IAutoMovieExpressionJoint[] = jaw.channels.map(
    (channel: IHumanJawRig.IChannel): IAutoMovieExpressionJoint => ({
      channel: channel.channel,
      joint: "jaw",
      flexion: channel.flexion,
      abduction: channel.abduction,
      twist: channel.twist,
    }),
  );
  expressionJoints.push(...tongue.expressionJoints, ...(lids?.expressionJoints ?? []));
  lap("faceUnits");

  // The upper teeth and gum follow the skull. The lower arch follows the
  // jaw, and the tongue blends the jaw with its own helpers. A jaw channel
  // slides the lower pieces by the motion left after the joint turn.
  const slides: IMouthSlide[] = [...jaw.channels, ...visemeJaws]
    .filter(
      (channel: IHumanJawRig.IMotion): boolean =>
        Math.hypot(...channel.residual) > SIGNIFICANT_SHIFT_METRES,
    )
    .map(
      (channel: IHumanJawRig.IMotion): IMouthSlide => {
        // The target shifts the rest place by R^-1 r, which the joint's turn
        // R carries to the residual slide r.
        const [x, y, z, w] = channel.rotation;
        return {
          name: channel.channel,
          shift: rotate([-x, -y, -z, w], channel.residual),
        };
      },
    );
  let tongueRest: IHumanTongueRest | undefined;
  const mouthMeshes: IAutoMovieHumanPreparedSkinMouthPart[] = (
    options.mouthPieces ?? []
  ).map((
    piece: NonNullable<IPrepareHumanSkinOptions["mouthPieces"]>[number],
  ): IAutoMovieHumanPreparedSkinMouthPart => {
    const bone: "head" | "jaw" = piece.name.endsWith(".upper") ? "head" : "jaw";
    let binding: IHumanTongueBinding | null = null;
    if (piece.name === "mouth.tongue") {
      tongueRest = {
        mouth,
        thickness: (mouth.tongue.dorsum - mouth.tongue.floor) / 1000,
      };
      // A wave one thickness long keeps half its amplitude, as on the body.
      // See docs/sources/posed-surface-strain.md#body-length-scale.
      binding = {
        weigh: tongue.weigh,
        radius: tongueRest.thickness / (2 * Math.PI),
      };
    }
    return {
      bone,
      name: piece.name,
      material: piece.name.startsWith("mouth.teeth.")
        ? "human.enamel"
        : piece.name.startsWith("mouth.gum.")
          ? "human.gingiva"
          : "human.tongue",
      mesh: skinnedMesh(
        piece,
        bone,
        method,
        bone === "jaw" ? slides : [],
        binding,
      ),
    };
  });
  // The lining, the band behind the rim and the oral sac, is mucosa: its
  // vertices tint the skin material and every other vertex stays white.
  const lining: Uint8Array = new Uint8Array(ownerCount);
  mesh.owners.forEach((name: string, oi: number): void => {
    if (HUMAN_MOUTH_LINING_OWNERS.has(name)) lining[oi] = 1;
  });
  let colors: number[] | null = null;
  for (let v: number = 0; v < vertexCount; ++v) {
    if (lining[mesh.coordinates[3 * v]!] === 0) continue;
    colors ??= new Array<number>(3 * vertexCount).fill(1);
    colors[3 * v] = MUCOSA_TINT[0];
    colors[3 * v + 1] = MUCOSA_TINT[1];
    colors[3 * v + 2] = MUCOSA_TINT[2];
  }
  lap("mouth");

  const bodyMesh: IAutoMovieMesh = {
    positions,
    normals,
    uvs: null,
    ...(colors === null ? {} : { colors }),
    indices,
    ...(physicalVertices === undefined ? {} : { physicalVertices }),
    skin: {
      joints: palette,
      rollHelpers: body === undefined ? rig.rollHelpers : [],
      boneIndices,
      weights,
      method,
    },
    ...(targets.length === 0 ? {} : { targets }),
  };

  // Implicit skinning's contact: the single-joint contacts baked as driven
  // targets, the multi-joint ones resolved per pose.
  if (options.contact !== false) {
    const observe: ((part: string) => void) | undefined =
      options.onContactProgress;
    const implicit = prepareHumanImplicitContact({
      mesh: bodyMesh,
      onProgress:
        observe === undefined
          ? undefined
          : (part: string): void => {
              const start: number = performance.now();
              observe(part);
              clock += performance.now() - start;
            },
      skeleton,
      restBones,
      jointAxes: rig.jointAxes,
      restFrames: rig.restFrames,
      coordinates: mesh.coordinates,
      owners: mesh.owners,
      lining: HUMAN_MOUTH_LINING_OWNERS,
    });
    if (implicit.targets.length > 0)
      bodyMesh.targets = [...(bodyMesh.targets ?? []), ...implicit.targets];
    if (implicit.contact !== null) bodyMesh.contact = implicit.contact;
    lap("contact");
  }

  // Bake each contact in isolation. Reconstruct the whole driven surface
  // once per pose, including poses with contact disabled.
  if (body !== undefined) {
    bodyMesh.skin!.strain = deriveHumanBodyStrain(
      rig, body, bodyMesh.skin!, positions, indices,
    );
    lap("bodyStrain");
  }

  const parts: IAutoMovieModelPart[] = [
    {
      id: "body",
      name: "body",
      geometry: { type: "mesh", mesh: bodyMesh },
      material: "human.skin",
      attachedBone: null,
      transform: null,
    },
    ...eyeMeshes.map(
      (eye: IAutoMovieHumanPreparedSkinEye): IAutoMovieModelPart => ({
        id: eye.name,
        name: eye.name,
        geometry: { type: "mesh", mesh: eye.mesh },
        material: "human.eye",
        attachedBone: eye.bone,
        transform: null,
      }),
    ),
    ...mouthMeshes.map(
      (part: IAutoMovieHumanPreparedSkinMouthPart): IAutoMovieModelPart => ({
        id: part.name,
        name: part.name,
        geometry: { type: "mesh", mesh: part.mesh },
        material: part.material,
        attachedBone: null,
        transform: null,
      }),
    ),
  ];

  const model: IAutoMovieModel = {
    id: `human.skin.${revision}`,
    name: `human.skin.${revision}`,
    origin: "generated",
    asset: null,
    parts,
    skeleton,
    expressionJoints,
    ...(visemeJoints.length === 0 ? {} : { visemeJoints }),
    // The gaze turns the eyes over MetaHuman's ranges.
    lookAt: {
      type: "bone",
      horizontalInner: HUMAN_EYE_TURN.inner,
      horizontalOuter: HUMAN_EYE_TURN.outer,
      verticalDown: HUMAN_EYE_TURN.down,
      verticalUp: HUMAN_EYE_TURN.up,
    },
    body: null,
    materials: [
      {
        id: "human.skin",
        name: "human.skin",
        baseColor: { r: 0.85, g: 0.72, b: 0.64, a: 1, hex: null },
        metallic: 0,
        roughness: 0.75,
        emissive: null,
        opacity: 1,
        baseColorTexture: null,
        doubleSided: false,
      },
      {
        id: "human.eye",
        name: "human.eye",
        baseColor: { r: 0.94, g: 0.94, b: 0.95, a: 1, hex: null },
        metallic: 0,
        roughness: 0.15,
        emissive: null,
        opacity: 1,
        baseColorTexture: null,
        doubleSided: false,
      },
      ...(mouthMeshes.length === 0 ? [] : MOUTH_MATERIALS),
    ],
  };

  function incisorShift(
    channel: IHumanJawRig.IChannel["channel"],
    axis: 0 | 1 | 2,
  ): number {
    return (
      jaw.channels.find(
        (c: IHumanJawRig.IChannel): boolean => c.channel === channel,
      )?.incisorShift[axis] ?? 0
    );
  }

  const prepared: IAutoMovieHumanPreparedSkin = restoreHumanSkin({
    revision,
    stages,
    skeleton,
    jointAxes: rig.jointAxes,
    restFrames: rig.restFrames,
    restBones,
    model,
    bodyMesh,
    eyeMeshes,
    mouthMeshes,
    coordinates,
    owners: mesh.owners,
    jaw: {
      reach: jaw.reach * 1000,
      protrusion: incisorShift("jawForward", 0) * 1000,
      lateral:
        ((incisorShift("jawRight", 2) - incisorShift("jawLeft", 2)) / 2) *
        1000,
    },
    tongueMotions: tongue.motions,
    discardedWeightStats,
  }, tongueRest);
  lap("model");
  return prepared;
}
/**
 * The carried lid and gaze targets the lid helpers and their correctives
 * replace.
 */
const LID_TARGETS: RegExp = /^eye(Blink|Wide|Squint|Look(Up|Down|In|Out))(Left|Right)$/;

/**
 * Vertex tint that turns the skin material into oral mucosa, linear RGB.
 *
 * Own: chosen by eye so the tinted skin reads as the red-pink of the lining.
 */
const MUCOSA_TINT: readonly [number, number, number] = [0.78, 0.42, 0.45];

/**
 * Enamel, gingiva and tongue materials of the mouth parts.
 *
 * Own: base colours and roughness chosen by eye toward a glossy near-white
 * enamel, a coral gum and a wet red-pink tongue; none is a measured
 * reflectance.
 */
const MOUTH_MATERIALS: IAutoMovieModel["materials"] = [
  {
    id: "human.enamel",
    name: "human.enamel",
    baseColor: { r: 0.92, g: 0.9, b: 0.84, a: 1, hex: null },
    metallic: 0,
    roughness: 0.25,
    emissive: null,
    opacity: 1,
    baseColorTexture: null,
    doubleSided: false,
  },
  {
    id: "human.gingiva",
    name: "human.gingiva",
    baseColor: { r: 0.78, g: 0.42, b: 0.44, a: 1, hex: null },
    metallic: 0,
    roughness: 0.4,
    emissive: null,
    opacity: 1,
    baseColorTexture: null,
    doubleSided: false,
  },
  {
    id: "human.tongue",
    name: "human.tongue",
    baseColor: { r: 0.74, g: 0.38, b: 0.4, a: 1, hex: null },
    metallic: 0,
    roughness: 0.35,
    emissive: null,
    opacity: 1,
    baseColorTexture: null,
    doubleSided: false,
  },
];

/** A jaw channel's slide of the lower mouth parts. */
interface IMouthSlide {
  /** The channel, which names the target. */
  name: string;

  /** The rest-space shift, metres. */
  shift: number[];
}

/**
 * MPFB2 drops shifts below `SIGNIFICANT_SHIFT_MINIMUM`, 0.0001 HM08 units,
 * 1e-5 m (mpfb2 d9648f3, `src/mpfb/services/faceservice.py`).
 */
const SIGNIFICANT_SHIFT_METRES: number = 1e-5;

/**
 * A mouth piece's rest mesh skinned to its bone, or to the joints `tongue.weigh`
 * gives each vertex, with smooth normals and a target per slide that shifts
 * every vertex alike.
 */
function skinnedMesh(
  piece: {
    readonly positions: readonly number[];
    readonly indices: readonly number[];
  },
  bone: "head" | "jaw",
  method: "linear" | "dual-quaternion",
  slides: readonly IMouthSlide[],
  tongue: IHumanTongueBinding | null,
): IAutoMovieMesh {
  const positions: number[] = Array.from(piece.positions);
  const indices: number[] = Array.from(piece.indices);
  const count: number = positions.length / 3;
  const joints: AutoMovieSkinJoint[] = [bone];
  const boneIndices: number[] = new Array<number>(4 * count).fill(0);
  const weights: number[] = new Array<number>(4 * count).fill(0);
  for (let v: number = 0; v < count; ++v) {
    if (tongue === null) {
      weights[4 * v] = 1;
      continue;
    }
    const binding: IAutoMovieHumanSkinWeightBinding =
      truncateAndNormalizeWeights(
        tongue.weigh(positions.slice(3 * v, 3 * v + 3)),
        bone,
        swapSkinJointSide,
      );
    for (let k: number = 0; k < 4; ++k) {
      let index: number = joints.indexOf(binding.joints[k]);
      if (index === -1) index = joints.push(binding.joints[k]) - 1;
      boneIndices[4 * v + k] = index;
      weights[4 * v + k] = binding.weights[k];
    }
  }
  return {
    positions,
    normals: computeSmoothNormals(positions, indices),
    uvs: null,
    indices,
    skin: {
      joints, boneIndices, weights, method,
      // One screening length across the tongue, including its jaw share.
      // See docs/sources/tongue-polar-interpolation.md.
      ...(tongue === null ? {} : {
        strain: { maximum: 2, radii: new Array<number>(joints.length).fill(tongue.radius) },
      }),
    },
    ...(slides.length === 0
      ? {}
      : {
          targets: slides.map(
            (slide: IMouthSlide): IAutoMovieMeshMorphTarget => ({
              name: slide.name,
              positions: Array.from(
                { length: 3 * count },
                (_, k: number): number => slide.shift[k % 3]!,
              ),
              normals: null,
            }),
          ),
        }),
  };
}

/** Turn a vector by a unit quaternion `[x, y, z, w]`. */
function rotate(
  q: readonly [number, number, number, number],
  p: readonly number[],
): number[] {
  const [x, y, z, w] = q;
  const tx: number = 2 * (y * p[2]! - z * p[1]!);
  const ty: number = 2 * (z * p[0]! - x * p[2]!);
  const tz: number = 2 * (x * p[1]! - y * p[0]!);
  return [
    p[0]! + w * tx + (y * tz - z * ty),
    p[1]! + w * ty + (z * tx - x * tz),
    p[2]! + w * tz + (x * ty - y * tx),
  ];
}

/** A rigid piece's mesh about its bone's rest origin, with smooth normals. */
function rigidMesh(
  piece: {
    readonly positions: readonly number[];
    readonly indices: readonly number[];
  },
  origin: AutoMovieVector3Tuple,
): IAutoMovieMesh {
  const local: number[] = new Array<number>(piece.positions.length);
  for (let v: number = 0; v < piece.positions.length; v += 3) {
    local[v] = piece.positions[v]! - origin[0];
    local[v + 1] = piece.positions[v + 1]! - origin[1];
    local[v + 2] = piece.positions[v + 2]! - origin[2];
  }
  const indices: number[] = Array.from(piece.indices);
  return {
    positions: local,
    normals: computeSmoothNormals(local, indices),
    uvs: null,
    indices,
    skin: null,
  };
}

function computeSmoothNormals(
  positions: readonly number[],
  indices: readonly number[],
): number[] {
  const normals: Float64Array = new Float64Array(positions.length);
  for (let i: number = 0; i < indices.length; i += 3) {
    const ia: number = indices[i]! * 3;
    const ib: number = indices[i + 1]! * 3;
    const ic: number = indices[i + 2]! * 3;
    const abx: number = positions[ib]! - positions[ia]!;
    const aby: number = positions[ib + 1]! - positions[ia + 1]!;
    const abz: number = positions[ib + 2]! - positions[ia + 2]!;
    const acx: number = positions[ic]! - positions[ia]!;
    const acy: number = positions[ic + 1]! - positions[ia + 1]!;
    const acz: number = positions[ic + 2]! - positions[ia + 2]!;
    const nx: number = aby * acz - abz * acy;
    const ny: number = abz * acx - abx * acz;
    const nz: number = abx * acy - aby * acx;
    normals[ia] = normals[ia]! + nx;
    normals[ia + 1] = normals[ia + 1]! + ny;
    normals[ia + 2] = normals[ia + 2]! + nz;
    normals[ib] = normals[ib]! + nx;
    normals[ib + 1] = normals[ib + 1]! + ny;
    normals[ib + 2] = normals[ib + 2]! + nz;
    normals[ic] = normals[ic]! + nx;
    normals[ic + 1] = normals[ic + 1]! + ny;
    normals[ic + 2] = normals[ic + 2]! + nz;
  }
  const out: number[] = new Array<number>(positions.length);
  for (let v: number = 0; v < positions.length; v += 3) {
    const nx: number = normals[v]!;
    const ny: number = normals[v + 1]!;
    const nz: number = normals[v + 2]!;
    const len: number = Math.hypot(nx, ny, nz);
    if (len > 1e-12) {
      out[v] = nx / len;
      out[v + 1] = ny / len;
      out[v + 2] = nz / len;
    } else {
      out[v] = 0;
      out[v + 1] = 1;
      out[v + 2] = 0;
    }
  }
  return out;
}
