import { AutoMovieEngineSolidVector } from "@automovie/engine";
import type {
  AutoMovieVector2Tuple,
  AutoMovieVector3Tuple,
  IAutoMovieHumanBreastConnection,
  IAutoMovieHumanConicLoft,
  IAutoMovieHumanF1,
  IAutoMovieHumanF1NativeLaw,
  IAutoMovieHumanF1NativeRoot,
  IAutoMovieHumanNativeProjectionPath,
  IAutoMovieHumanSegmentFrame,
  IAutoMovieLoftRelief,
  IAutoMovieLoftSectionFrame,
  IAutoMovieViewAxis,
  IAutoMovieViewPart,
} from "@automovie/interface";

import type { AutoMovieHumanF1BreastProjection } from "../../../generation/AutoMovieHumanF1BreastProjection";
import type { AutoMovieHumanNativeFamily } from "../../../generation/AutoMovieHumanNativeFamily";
import type { AutoMovieHumanPathRuns } from "../../../generation/AutoMovieHumanPathRuns";
import { HUMAN_F1_NATIVE_CALIBRATION_ARM } from "../../calibration/f1-native-calibration/HUMAN_F1_NATIVE_CALIBRATION_ARM";
import { HUMAN_F1_NATIVE_CALIBRATION_EXTREMITIES } from "../../calibration/f1-native-calibration/HUMAN_F1_NATIVE_CALIBRATION_EXTREMITIES";
import { HUMAN_F1_NATIVE_CALIBRATION_RAIL } from "../../calibration/f1-native-calibration/HUMAN_F1_NATIVE_CALIBRATION_RAIL";
import { HUMAN_F1_NATIVE_CALIBRATION_WALL } from "../../calibration/f1-native-calibration/HUMAN_F1_NATIVE_CALIBRATION_WALL";
import { humanF1NativeCalibrationRatio } from "../../calibration/f1-native-calibration/humanF1NativeCalibrationRatio";
import { humanF1NativeCalibrationSame } from "../../calibration/f1-native-calibration/humanF1NativeCalibrationSame";
import { humanF1NativeCalibrationTranslated } from "../../calibration/f1-native-calibration/humanF1NativeCalibrationTranslated";
import { humanF1SegmentLengthsStretch } from "../../calibration/f1-segment-lengths/humanF1SegmentLengthsStretch";
import { humanNativeFeatureLawResolve } from "../../calibration/native-feature-law/humanNativeFeatureLawResolve";
import { humanF1BreastProjectionAttachment } from "../../chest/f1-breast-projection/humanF1BreastProjectionAttachment";
import { humanF1BreastProjectionPlace } from "../../chest/f1-breast-projection/humanF1BreastProjectionPlace";
import { humanF1BreastProjectionReliefs } from "../../chest/f1-breast-projection/humanF1BreastProjectionReliefs";
import { humanConicLoftAxis } from "../../conic/conic-loft/humanConicLoftAxis";
import { humanConicLoftMirror } from "../../conic/conic-loft/humanConicLoftMirror";
import { humanConicLoftSource } from "../../conic/conic-loft/humanConicLoftSource";
import { humanNativeFamilyCreate } from "../../conic/native-family/humanNativeFamilyCreate";
import { humanNativeSourceLawCreate } from "../../conic/native-source-law/humanNativeSourceLawCreate";
import type { IHumanEyeConstructionParams } from "../../head/eye-construction/IHumanEyeConstructionParams";
import { readHumanEyeChamberLandmarks } from "../../head/eye-construction/readHumanEyeChamberLandmarks";
import { humanPathRunsIdentity } from "../../kinematics/path-runs/humanPathRunsIdentity";
import { humanSegmentFrameToLocal } from "../../kinematics/segment-frame/humanSegmentFrameToLocal";
import { humanSegmentFrameUnit } from "../../kinematics/segment-frame/humanSegmentFrameUnit";
import { buildHumanF1NativeRoots } from "../../root-attachment/f1-native-roots/buildHumanF1NativeRoots";
import { humanNativeScaleProfileCreate } from "../../shape-curves/native-scale-profile/humanNativeScaleProfileCreate";
import { scaleHumanCrotchProfile } from "../../trunk-connections/crotch-split/scaleHumanCrotchProfile";
import { humanF1TrunkLengthMap } from "../../trunk/f1-trunk-length/humanF1TrunkLengthMap";
import { humanF1TrunkLengthPreimage } from "../../trunk/f1-trunk-length/humanF1TrunkLengthPreimage";
import { humanF1TrunkLengthReliefs } from "../../trunk/f1-trunk-length/humanF1TrunkLengthReliefs";
import { humanF1NativePathCreate } from "../f1-native-path/humanF1NativePathCreate";
import { humanF1NativePathTrunk } from "../f1-native-path/humanF1NativePathTrunk";
import { humanF1PlacementFrame } from "../f1-placement/humanF1PlacementFrame";
import { HUMAN_F1_PLACING_POINTS } from "../f1-placing/HUMAN_F1_PLACING_POINTS";
import { buildHumanWallScaleProfile } from "../native-scaling/buildHumanWallScaleProfile";
import { computeHumanEyeChamberShift } from "../native-scaling/computeHumanEyeChamberShift";
import { reflectHumanViewAxis } from "../native-scaling/reflectHumanViewAxis";
import type { IHumanNostrilAdvanceParams } from "../nostril-advance/IHumanNostrilAdvanceParams";
import { humanNostrilAdvanceMm } from "../nostril-advance/humanNostrilAdvanceMm";
import type { HumanF1NativeBuildRequest } from "./HumanF1NativeBuildRequest";
import type { HumanF1NativeBuildResult } from "./HumanF1NativeBuildResult";

/**
 * Build the shared original source definitions and dependent complete
 * assembly without lofting.
 */
export function buildHumanF1Native(
  request: HumanF1NativeBuildRequest,
  original: IAutoMovieHumanF1.IAssembly,
  bone: IAutoMovieHumanF1.IAssembly,
  originals: ReadonlyMap<string, IAutoMovieViewPart>,
  zero: IFields,
  rootCalibrations: Map<string, IAutoMovieHumanF1NativeRoot.ICalibration>,
  projectionOwner: IAutoMovieHumanNativeProjectionPath.IProjectionOwner,
  breastProjection: AutoMovieHumanF1BreastProjection.IPrepared,
  eyeParams: IHumanEyeConstructionParams,
  nostrilAdvance: IHumanNostrilAdvanceParams,
): HumanF1NativeBuildResult {
  const fields: HumanF1NativeBuildRequest["fields"] = request.fields;
  const groups: Record<string, Record<string, ISize>> = request.scope ===
  "all"
    ? {
        wall: request.fields.wall,
        roots: request.fields.roots,
        arm: request.fields.arm,
        leg: request.fields.leg,
        extremities: request.fields.extremities,
      }
    : { wall: fields.wall, roots: fields.roots };
  for (const [group, entries] of Object.entries(groups))
    for (const [name, value] of Object.entries(entries))
      if (value.depth <= 0 || value.breadth <= 0)
        throw new Error(
          "positive native calipers required at " + group + "." + name,
        );
  if (fields.breastProjection <= 0)
    throw new Error("breastProjection must be positive");
  // Lengths enter through each family's course in material stations (NativeCourse).
  const trunkAxis: IAutoMovieViewAxis.IAxis = humanConicLoftAxis(
    original.body.trunk,
  );
  // The person's trunk course in f1's material stations: the trunk's length stretches it between the hip centres and suprasternale.
  // How far the pelvis moved: a person's legs stand the figure on the floor (`AutoMovieHumanF1SegmentLengths.stand`).
  const rootMove: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(
    humanF1PlacementFrame("pelvis", bone.frames).origin,
    humanF1PlacementFrame("pelvis").origin,
  );
  const unmoved: boolean = rootMove.every((x: number): boolean => x === 0);
  const trunkMap: AutoMovieHumanPathRuns.IMap =
    humanF1TrunkLengthMap(bone.frames, bone.point("axisCrown"));
  const trunkPath: IAutoMovieViewAxis.IAxis =
    humanF1NativePathTrunk(bone.body.trunk, bone.frames);
  const trunkFrame: IAutoMovieLoftSectionFrame = trunkAxis.at(0);
  const tangent: AutoMovieVector3Tuple = humanSegmentFrameUnit(
    AutoMovieEngineSolidVector.cross(trunkFrame.v, trunkFrame.u),
  );
  function stationOf(point: AutoMovieVector3Tuple): number {
    return AutoMovieEngineSolidVector.dot(
      AutoMovieEngineSolidVector.sub(point, trunkFrame.origin),
      tangent,
    );
  }
  const sites: (readonly [number, AutoMovieVector2Tuple])[] = HUMAN_F1_NATIVE_CALIBRATION_WALL.map(
    ([name, station]: readonly [keyof IFields["wall"], number]): readonly [
      number,
      AutoMovieVector2Tuple,
    ] => [station, humanF1NativeCalibrationRatio(fields.wall[name], zero.wall[name])],
  );
  // At the shoulder's joint the trunk is as broad as the joints stand apart: its wall there is the girdle's, not the chest's tissue.
  // MakeHuman's weight targets hold it so: from the average to the greatest weight the trunk's side moves 4.5 to 6 % at the chest and
  // 0.3 to 0.8 % at the joint's height, and the joint not at all.
  function shoulderJointZ(
    frames: IAutoMovieHumanF1.IAssembly["frames"],
  ): number {
    return humanF1PlacementFrame("humerus", frames).origin[2];
  }
  const shoulder: number = stationOf(
    humanF1PlacementFrame("humerus", original.frames)
      .origin as AutoMovieVector3Tuple,
  );
  const wall: (station: number) => AutoMovieVector2Tuple =
    buildHumanWallScaleProfile(
      sites,
      shoulder,
      shoulderJointZ(bone.frames) / shoulderJointZ(original.frames),
    );
  /**
   * Retained wall-only datum prior for the ear and original fill datums.
   */
  function skinPoint(point: AutoMovieVector3Tuple): AutoMovieVector3Tuple {
    const station: number = stationOf(point);
    const frame: IAutoMovieLoftSectionFrame = trunkAxis.at(station);
    const [a, b]: AutoMovieVector2Tuple = wall(station);
    const local: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(
      point,
      frame.origin,
    );
    return AutoMovieEngineSolidVector.add(
      point,
      AutoMovieEngineSolidVector.add(
        AutoMovieEngineSolidVector.scale(
          frame.u,
          (a - 1) * AutoMovieEngineSolidVector.dot(local, frame.u),
        ),
        AutoMovieEngineSolidVector.scale(
          frame.v,
          (b - 1) * AutoMovieEngineSolidVector.dot(local, frame.v),
        ),
      ),
    );
  }
  /**
   * The same wall-only prior for a datum placed at the person: its material station is the trunk map's preimage of its station on the
   * person's path, and the wall's ratio there scales it in the person's section.
   */
  function personSkinPoint(
    point: AutoMovieVector3Tuple,
  ): AutoMovieVector3Tuple {
    if (trunkMap === humanPathRunsIdentity && unmoved) return skinPoint(point);
    const origin: AutoMovieVector3Tuple = trunkPath.at(0).origin;
    const along: AutoMovieVector3Tuple = humanSegmentFrameUnit(
      AutoMovieEngineSolidVector.sub(trunkPath.at(1).origin, origin),
    );
    const station: number = humanF1TrunkLengthPreimage(
      trunkMap,
      AutoMovieEngineSolidVector.dot(
        AutoMovieEngineSolidVector.sub(point, origin),
        along,
      ),
    );
    const frame: IAutoMovieLoftSectionFrame = trunkPath.at(station);
    const [a, b]: AutoMovieVector2Tuple = wall(station);
    const local: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(
      point,
      frame.origin,
    );
    return AutoMovieEngineSolidVector.add(
      point,
      AutoMovieEngineSolidVector.add(
        AutoMovieEngineSolidVector.scale(
          frame.u,
          (a - 1) * AutoMovieEngineSolidVector.dot(local, frame.u),
        ),
        AutoMovieEngineSolidVector.scale(
          frame.v,
          (b - 1) * AutoMovieEngineSolidVector.dot(local, frame.v),
        ),
      ),
    );
  }
  const maps: Map<string, ICreateMapsEntry> = new Map();
  function identity(s: number): number {
    return s;
  }
  const generated: Map<
    keyof typeof bone.body,
    IAutoMovieHumanConicLoft.IFamily
  > = new Map();
  function family(
    name: keyof typeof bone.body,
  ): IAutoMovieHumanConicLoft.IFamily {
    const result: IAutoMovieHumanConicLoft.IFamily | undefined =
      generated.get(name);
    if (result === undefined)
      throw new Error("native requested source absent: " + name);
    return result;
  }
  // Bilateral reflection across z = 0 delegated to `reflectHumanViewAxis`.
  /**
   * Generate one family and register its original physical station map in
   * this invocation.
   */
  function make(
    prior: IAutoMovieHumanConicLoft.IFamily,
    placed: IAutoMovieHumanConicLoft.IFamily,
    scales: (s: number) => AutoMovieVector2Tuple,
    axis: IAutoMovieViewAxis.IAxis,
    protection: AutoMovieHumanNativeFamily.ISpec["protection"] = [],
    forward: (s: number) => number = identity,
    featureScale: (net: IAutoMovieLoftRelief) => AutoMovieVector2Tuple = (
      net: IAutoMovieLoftRelief,
    ): AutoMovieVector2Tuple =>
      scales((net.stations.start + net.stations.end) / 2),
    resolvedFeatures?: IAutoMovieLoftRelief[],
  ): IAutoMovieHumanConicLoft.IFamily {
    maps.set(prior.name, { forward });
    const features: IAutoMovieLoftRelief[] =
      resolvedFeatures ??
      humanNativeFeatureLawResolve(
        prior.reliefs ?? [],
        placed.reliefs ?? [],
        featureScale,
        forward,
      );
    const result: IAutoMovieHumanConicLoft.IFamily =
      humanNativeFamilyCreate({
        original: prior,
        bone: placed,
        originals,
        axis,
        scale: scales,
        station: forward,
        features,
        protection,
      });
    return result;
  }
  /**
   * Resolve actual complete original root targets with the same fixed feature
   * scope.
   */
  function targets(
    prior: IAutoMovieHumanConicLoft.IFamily,
    axis: IAutoMovieViewAxis.IAxis,
    scale: AutoMovieVector2Tuple,
    features: IAutoMovieLoftRelief[],
  ): ReadonlyMap<string, IAutoMovieViewPart> {
    const source: IAutoMovieViewPart | undefined = originals.get(prior.name);
    if (source === undefined)
      throw new Error("actual native target source absent: " + prior.name);
    const sources: Map<string, IAutoMovieViewPart> = new Map([
      [prior.name, humanNativeSourceLawCreate(source, axis, scale, features)],
    ]);
    // Section symmetry is not tree replication: the central nose/trunk
    // have one source, while a symmetric limb can still own a figure twin.
    const mirror: IAutoMovieViewPart | undefined = originals.get(
      prior.name + ".mirror",
    );
    if (mirror !== undefined)
      sources.set(
        prior.name + ".mirror",
        humanNativeSourceLawCreate(
          mirror,
          reflectHumanViewAxis(axis),
          scale,
          humanConicLoftMirror(
            { ...prior, reliefs: features },
            prior.name + ".mirror",
          ).reliefs ?? [],
        ),
      );
    return sources;
  }
  function measured(
    prior: IAutoMovieHumanConicLoft.IFamily,
    axis: IAutoMovieViewAxis.IAxis,
    features: IAutoMovieLoftRelief[],
    sites: readonly (readonly [number, AutoMovieVector2Tuple])[],
  ): AutoMovieHumanNativeFamily.ISpec["protection"] {
    return sites.map(([station, scale]) => ({
      sources: targets(prior, axis, scale, features),
      requirement: { type: "junction", station },
    }));
  }
  const crown: IAutoMovieHumanConicLoft.ITip | null | undefined =
    original.body.trunk.tips?.[1];
  const crownStation: number =
    crown === undefined || crown === null
      ? original.body.trunk.knots[original.body.trunk.knots.length - 1]!
      : crown.tip;
  const headNets: readonly string[] = [
    "trunk.head",
    "trunk.crown",
    "trunk.face",
    "trunk.nasal-sidewalls",
    "trunk.mouth",
    "trunk.eyes",
    "trunk.chin",
  ];
  /**
   * Each named trunk feature keeps its declared anatomical field owner.
   */
  function trunkFeature(net: IAutoMovieLoftRelief): AutoMovieVector2Tuple {
    if (headNets.includes(net.name))
      return humanF1NativeCalibrationRatio(
        fields.wall.headSkin,
        zero.wall.headSkin,
      );
    if (
      net.name.startsWith("trunk.crotch") ||
      net.name === "trunk.fork" ||
      net.name === "trunk.low"
    )
      return humanF1NativeCalibrationRatio(
        fields.wall.hipSkin,
        zero.wall.hipSkin,
      );
    if (net.name === "trunk.collar")
      return humanF1NativeCalibrationRatio(
        fields.wall.neckSkin,
        zero.wall.neckSkin,
      );
    if (net.name.startsWith("trunk.fold"))
      return humanF1NativeCalibrationRatio(
        fields.wall.underbustWall,
        zero.wall.underbustWall,
      );
    if (net.name.startsWith("trunk.chest"))
      return humanF1NativeCalibrationRatio(
        fields.wall.bustWall,
        zero.wall.bustWall,
      );
    if (net.name.startsWith("trunk.shoulder"))
      return humanF1NativeCalibrationRatio(
        fields.roots.arm,
        zero.roots.arm,
      );
    if (net.name === "trunk.navel")
      return humanF1NativeCalibrationRatio(
        fields.wall.omphalionWall,
        zero.wall.omphalionWall,
      );
    throw new Error(
      "native trunk feature has no anatomical field owner: " + net.name,
    );
  }
  const trunkFeatures: IAutoMovieLoftRelief[] =
    humanNativeFeatureLawResolve(
      original.body.trunk.reliefs ?? [],
      bone.body.trunk.reliefs ?? [],
      trunkFeature,
      identity,
    );
  // The neck's oblique top: two reliefs along the path carry the map's level ramp to the head's underside.
  trunkFeatures.push(...humanF1TrunkLengthReliefs(bone.frames));
  // The breast's projection: the trunk round the breast's loop takes the mound's axial scale about the chest wall.
  trunkFeatures.push(
    ...humanF1BreastProjectionReliefs(
      breastProjection,
      fields.breastProjection / zero.breastProjection,
      AutoMovieEngineSolidVector.sub(
        bone.body.breast.centres[1]! as AutoMovieVector3Tuple,
        bone.body.breast.centres[0]! as AutoMovieVector3Tuple,
      ),
    ),
  );
  const trunkProtection: AutoMovieHumanNativeFamily.ISpec["protection"] = [
    ...measured(
      original.body.trunk,
      trunkPath,
      trunkFeatures,
      HUMAN_F1_NATIVE_CALIBRATION_WALL.map(
        ([name, s]: readonly [keyof IFields["wall"], number]): readonly [
          number,
          AutoMovieVector2Tuple,
        ] => [
          s,
          humanF1NativeCalibrationRatio(
            fields.wall[name],
            zero.wall[name],
          ),
        ],
      ),
    ),
    ...(humanF1NativeCalibrationSame(
      fields.wall.headSkin,
      zero.wall.headSkin,
    )
      ? [
          {
            sources: originals,
            requirement: {
              type: "interval" as const,
              domain: [
                HUMAN_F1_NATIVE_CALIBRATION_WALL.at(-1)![1],
                crownStation,
              ] as const,
            },
          },
        ]
      : []),
  ];
  generated.set(
    "trunk",
    make(
      original.body.trunk,
      bone.body.trunk,
      wall,
      trunkPath,
      trunkProtection,
      identity,
      trunkFeature,
      trunkFeatures,
    ),
  );
  const {
    rootPorts,
    rootPrepared,
    rootLoop,
    nativeSeed,
    seedControls,
  }: ReturnType<typeof buildHumanF1NativeRoots> =
    buildHumanF1NativeRoots({
      request,
      original,
      bone,
      originals,
      zero,
      rootCalibrations,
      projectionOwner,
      breastProjection,
      family,
      maps,
      generated,
      rootMove,
      targets,
      measured,
    });
  if (request.scope === "tapes")
    return {
      scope: "tapes",
      trunk: family("trunk"),
      breast: family("breast"),
    };
  const mammary: ReturnType<typeof rootLoop> = rootLoop("breast", 1);
  let nativeAttachment: IAutoMovieHumanF1.IAssembly["nativeAttachment"];
  if (
    !humanF1NativeCalibrationSame(fields.wall.bustWall, zero.wall.bustWall) ||
    !humanF1NativeCalibrationSame(fields.wall.underbustWall, zero.wall.underbustWall) ||
    !humanF1NativeCalibrationSame(fields.roots.breast, zero.roots.breast)
  ) {
    const trunk: ReturnType<typeof family> = family("trunk");
    const breast: ReturnType<typeof family> = family("breast");
    const port: IAutoMovieHumanF1NativeRoot.IRootSpec = rootPorts.get(breast.name)!;
    nativeAttachment = humanF1BreastProjectionAttachment(
      {
        trunk: originals.get(trunk.name)!,
        breast: originals.get(breast.name)!,
        loop: original.roots.breast[0],
        rail: HUMAN_F1_NATIVE_CALIBRATION_RAIL.breast,
      },
      {
        trunk: humanConicLoftSource(trunk),
        breast: humanConicLoftSource(breast),
        loop: mammary,
        rail: port.railDistances[0]!,
      },
      HUMAN_F1_NATIVE_CALIBRATION_WALL.find(([name]) => name === "underbustWall")![1],
    );
    const { advance, wall }: IAutoMovieHumanBreastConnection.IAttachmentPlan =
      nativeAttachment.value;
    if (nativeAttachment.success && (wall.length !== 0 || advance !== 0)) {
      const host: IAutoMovieHumanConicLoft.IFamily = {
        ...trunk,
        reliefs: [...(trunk.reliefs ?? []), ...wall],
      };
      const mound = humanF1BreastProjectionPlace(
        breast,
        port.railDistances[0]!,
        advance,
      );
      generated.set("trunk", host);
      generated.set("breast", mound);
      const parent: IAutoMovieViewPart = humanConicLoftSource(host);
      for (const child of [
        mound,
        humanConicLoftMirror(mound, mound.name + ".mirror"),
      ]) {
        const previous = rootPorts.get(child.name)!;
        rootPorts.set(
          child.name,
          rootPrepared.get(child.name)!.resolve(humanConicLoftSource(child), {
            parent,
            loop: previous.loop,
            stationAdvance: Math.max(0, advance),
          }),
        );
      }
    }
  }
  const fullFields: IFields = request.fields;
  const handScale: AutoMovieVector2Tuple =
    humanF1NativeCalibrationRatio(
      fullFields.extremities.hand,
      zero.extremities.hand,
    );
  const handProfile: (station: number) => AutoMovieVector2Tuple =
    humanNativeScaleProfileCreate([
      [
        HUMAN_F1_NATIVE_CALIBRATION_ARM.at(-1)![1],
        humanF1NativeCalibrationRatio(fullFields.arm.wrist, zero.arm.wrist),
      ],
      [HUMAN_F1_NATIVE_CALIBRATION_EXTREMITIES.hand, handScale],
    ]);
  const handFeatures: IAutoMovieLoftRelief[] =
    humanNativeFeatureLawResolve(
      original.body.hand.reliefs ?? [],
      bone.body.hand.reliefs ?? [],
      (net: IAutoMovieLoftRelief): AutoMovieVector2Tuple =>
        handProfile((net.stations.start + net.stations.end) / 2),
      identity,
    );
  const handPath: IAutoMovieViewAxis.IAxis =
    humanF1NativePathCreate(original.body.hand, bone.body.hand);
  generated.set(
    "hand",
    make(
      original.body.hand,
      bone.body.hand,
      handProfile,
      handPath,
      measured(original.body.hand, handPath, handFeatures, [
        [
          HUMAN_F1_NATIVE_CALIBRATION_ARM.at(-1)![1],
          humanF1NativeCalibrationRatio(fullFields.arm.wrist, zero.arm.wrist),
        ],
        [HUMAN_F1_NATIVE_CALIBRATION_EXTREMITIES.hand, handScale],
      ]),
      identity,
      (net: IAutoMovieLoftRelief): AutoMovieVector2Tuple =>
        handProfile((net.stations.start + net.stations.end) / 2),
      handFeatures,
    ),
  );
  const headScale: AutoMovieVector2Tuple =
    humanF1NativeCalibrationRatio(fields.wall.headSkin, zero.wall.headSkin);
  function headGroup(
    prior: IAutoMovieHumanConicLoft.IFamily,
    placed: IAutoMovieHumanConicLoft.IFamily,
  ): IAutoMovieHumanConicLoft.IFamily {
    return make(
      prior,
      placed,
      (): AutoMovieVector2Tuple => headScale,
      humanF1NativeCalibrationTranslated(
        humanConicLoftAxis(placed),
        AutoMovieEngineSolidVector.sub(
          skinPoint(original.body.ear.centres[0]!),
          original.body.ear.centres[0]!,
        ),
      ),
    );
  }
  generated.set("ear", headGroup(original.body.ear, bone.body.ear));
  const nostrilScale: AutoMovieVector2Tuple =
    humanF1NativeCalibrationRatio(fullFields.roots.nose, zero.roots.nose);
  const [noseDepth, noseBreadth]: AutoMovieVector2Tuple = nostrilScale;
  const noseDepthExcess: number = Math.max(0, noseDepth - noseBreadth);
  const cutterAxis: IAutoMovieViewAxis.IAxis = rootPrepared
    .get(original.body.nose.name)!
    .cutterAxis(humanConicLoftAxis(original.nostril));
  // Provisional two-mode anterior translation (`humanNostrilAdvanceMm`): keeps
  // the nostril bore inside the projecting alar floor and clear of the
  // posterior nose-port band across nasal caliper sweeps.
  const advance: number = humanNostrilAdvanceMm(
    noseDepth,
    noseBreadth,
    nostrilAdvance,
  );
  const nostril: IAutoMovieHumanConicLoft.IFamily = make(
    original.nostril,
    bone.nostril,
    (): AutoMovieVector2Tuple => nostrilScale,
    humanF1NativeCalibrationTranslated(
      cutterAxis,
      AutoMovieEngineSolidVector.scale(
        humanF1PlacementFrame("head", bone.frames).axes[0],
        advance,
      ),
    ),
  );
  const digits: IAutoMovieHumanF1.IDigit[] = bone.digits.map(
    (
      digit: IAutoMovieHumanF1.IDigit,
      k: number,
    ): IAutoMovieHumanF1.IDigit => {
      const scale: AutoMovieVector2Tuple =
        digit.limb === "arm"
          ? humanF1NativeCalibrationRatio(
              fullFields.extremities.finger,
              zero.extremities.finger,
            )
          : humanF1NativeCalibrationRatio(
              fullFields.extremities.toe,
              zero.extremities.toe,
            );
      // The foot's own spread carries a toe's sections with its joint (`AutoMovieHumanF1SegmentLengths.stretch`).
      const section: IAutoMovieLoftSectionFrame =
        humanConicLoftAxis(digit.family).at(
          digit.family.knots[1]!,
        );
      const foot: IAutoMovieHumanSegmentFrame =
        humanF1PlacementFrame("foot", bone.frames);
      function carried(direction: readonly number[]): number {
        return digit.limb === "arm"
          ? 1
          : humanF1SegmentLengthsStretch(
              fullFields.lengths,
              humanSegmentFrameToLocal(
                foot,
                AutoMovieEngineSolidVector.add(
                  foot.origin,
                  direction as AutoMovieVector3Tuple,
                ),
              ),
            );
      }
      const size: AutoMovieVector2Tuple = [
        scale[0] * carried(section.u),
        scale[1] * carried(section.v),
      ];
      return {
        ...digit,
        family: make(
          original.digits[k]!.family,
          digit.family,
          (): AutoMovieVector2Tuple => size,
          humanF1NativePathCreate(
            original.digits[k]!.family,
            digit.family,
          ),
        ),
      };
    },
  );
  const body: typeof bone.body = {
    trunk: family("trunk"),
    arm: family("arm"),
    hand: family("hand"),
    leg: family("leg"),
    ear: family("ear"),
    nose: family("nose"),
    breast: family("breast"),
  };
  const roots: IAutoMovieHumanF1.IAssembly["roots"] = {
    arm: original.roots.arm,
    breast: [mammary, rootLoop("breast", -1)],
    nose: rootLoop("nose", 1),
    ear: original.roots.ear,
  };
  // The seam's along coordinate belongs to the AP chord, not the trunk's
  // station map. Its normalized original controls use that same root depth;
  // its new vertical rise is an explicit total-tissue geometric-mean prior.
  const hip: AutoMovieVector2Tuple = humanF1NativeCalibrationRatio(
    fields.wall.hipSkin,
    zero.wall.hipSkin,
  );
  const crotchProfile: IAutoMovieHumanF1.IAssembly["crotchProfile"] =
    scaleHumanCrotchProfile(original.crotchProfile, hip[0], hip[1]);
  // Conservative posterior-bound rigid orbit transport: evaluate cranial-wall
  // tissue displacement at both anterior chamber landmarks (`apex` and `lens`)
  // and take the lesser forward component along head +X. Under head depth
  // expansion this anchors to the deeper `lens` shift; under head depth
  // contraction it pulls back with `apex`, preventing corneal protrusion
  // through the eyelid in either direction.
  // Provisional limitation: pure rigid translation driven by trunk-axis
  // head-skin radial scaling does not yet couple to IPD, orbital bone
  // landmarks, or exophthalmometry.
  const [apex, lens]: readonly [AutoMovieVector3Tuple, AutoMovieVector3Tuple] =
    readHumanEyeChamberLandmarks(bone, eyeParams);
  const forward: AutoMovieVector3Tuple = humanF1PlacementFrame(
    "head",
    bone.frames,
  ).axes[0];
  const eyeShift: AutoMovieVector3Tuple = computeHumanEyeChamberShift(
    apex,
    lens,
    personSkinPoint,
    forward,
  );
  const eye: IAutoMovieHumanSegmentFrame = humanF1PlacementFrame(
    "eye",
    bone.frames,
  );
  const frames: Map<string, IAutoMovieHumanSegmentFrame> = new Map(
    bone.frames,
  ).set("eye", {
    ...eye,
    origin: AutoMovieEngineSolidVector.add(eye.origin, eyeShift),
  });
  return {
    scope: "all",
    assembly: {
      frames,
      reference: bone.reference,
      direction: bone.direction,
      body,
      digits,
      nostril,
      roots,
      nativePorts: rootPorts,
      ...(nativeAttachment === undefined ? {} : { nativeAttachment }),
      nativeNoseDepthExcess: noseDepthExcess,
      nativeSeed,
      nativeSeedControls: seedControls,
      crotchProfile,
      families: [
        ...Object.values(body),
        ...digits.map(
          (
            digit: IAutoMovieHumanF1.IDigit,
          ): IAutoMovieHumanConicLoft.IFamily => digit.family,
        ),
        nostril,
      ],
      station: (name: string, from: number, length?: number): number => {
        const map: ICreateMap | undefined = maps.get(name);
        if (map === undefined)
          throw new Error("native material map absent for " + name);
        return length === undefined
          ? map.forward(from)
          : map.forward(from + length) - map.forward(from);
      },
      point: (name: string): AutoMovieVector3Tuple => {
        const point: AutoMovieVector3Tuple = bone.point(name);
        if (HUMAN_F1_PLACING_POINTS[name]?.frame === "eye")
          return AutoMovieEngineSolidVector.add(point, eyeShift);
        return name === "armpit" || name === "breastFan"
          ? personSkinPoint(point)
          : point;
      },
    },
  };
}

type IFields = IAutoMovieHumanF1NativeLaw.IFields;

type ISize = IAutoMovieHumanF1NativeLaw.ISize;

interface ICreateMapsEntry {
  forward: (s: number) => number;
}

interface ICreateMap {
  forward: (s: number) => number;
}
