import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineImplicitSkinning,
  AutoMovieEngineKinematics,
  AutoMovieEngineSkinning,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieBone,
  IAutoMovieHelperBone,
  IAutoMovieImplicitRegion,
  IAutoMovieJointAxes,
  IAutoMovieMesh,
  IAutoMovieMeshContact,
  IAutoMovieMeshMorphTarget,
  IAutoMovieMeshSkin,
  IAutoMoviePose,
  IAutoMovieResolvedBone,
  IAutoMovieRestFrame,
  IAutoMovieSkeleton,
} from "@automovie/interface";

import { readHumanSelfContactRegions } from "./readHumanSelfContactRegions";

/**
 * Prepare the skin's implicit contact (Vaillant et al. 2013): one field per
 * region a contact pair names, the single-joint contacts baked as sparse
 * in-between targets driven by their joint's flexion, and the multi-joint
 * contacts left to `IAutoMovieMesh.contact`, resolved per pose.
 *
 * A body vertex belongs to the region of the humanoid bone its largest weight
 * binds, a helper's weight counting for the humanoid bone it hangs from; the
 * mouth's lining belongs to none.
 *
 * Own: the pairs are the contacts `f1@contact-matrix` declares (#5093). The
 * elbow, the knee, the hip and the head each fold two regions together by one
 * joint's flexion, so their contact is a function of that angle and is baked;
 * the arm on the torso, the limbs on each other and the hand on the face
 * depend on several joints and are resolved per pose. Each baked contact is
 * sampled from extension to the joint's flexion limit until linear
 * interpolation between samples stays within `TOLERANCE`.
 *
 * @param input.mesh The body mesh, skinned, with its rest normals and the
 *   targets preparation gave it so far.
 * @param input.onProgress Reports entry to region selection, field fitting,
 *   each joint's binding and baking, then selection of dynamic pairs.
 * @returns The contact to store on the mesh, null when no pair has fields,
 *   and the baked targets to append to the mesh's.
 */
export function prepareHumanImplicitContact(input: {
  mesh: IAutoMovieMesh;
  skeleton: IAutoMovieSkeleton;
  restBones: readonly IAutoMovieResolvedBone[];
  jointAxes: Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>>;
  restFrames: Partial<Record<AutoMovieHumanoidBone, IAutoMovieRestFrame>>;
  coordinates: ArrayLike<number>;
  owners: readonly string[];
  lining: ReadonlySet<string>;
  onProgress?: (part: string) => void;
}): {
  contact: IAutoMovieMeshContact | null;
  targets: IAutoMovieMeshMorphTarget[];
} {
  const { mesh, skeleton, restBones } = input;
  const skin: IAutoMovieMeshSkin | null = mesh.skin;
  if (skin === null || mesh.normals === null)
    throw new Error("Implicit contact needs a skinned mesh with normals.");
  input.onProgress?.("regions");
  // A mesh without indices lists its triangles as consecutive vertex triples.
  const triangles: ArrayLike<number> =
    mesh.indices ??
    Int32Array.from(
      { length: mesh.positions.length / 3 },
      (_, v: number): number => v,
    );
  const normals: readonly number[] = mesh.normals;
  const helpers: readonly IAutoMovieHelperBone[] = skeleton.helpers ?? [];
  const bones: Map<AutoMovieHumanoidBone, IAutoMovieBone> = new Map(
    skeleton.bones.map(
      (b: IAutoMovieBone): [AutoMovieHumanoidBone, IAutoMovieBone] => [
        b.bone,
        b,
      ],
    ),
  );
  // The pairs by bone, kept where the skeleton has both bones.
  const declared = declarePairs(skeleton);
  const names: AutoMovieHumanoidBone[] = [];
  const numbers: Map<AutoMovieHumanoidBone, number> = new Map();
  for (const pair of [
    ...declared.baked.flatMap((b) => b.pairs),
    ...declared.resolved,
  ])
    for (const bone of pair)
      if (!numbers.has(bone)) {
        numbers.set(bone, names.length);
        names.push(bone);
      }

  // Each vertex's region.
  const measured: ReturnType<typeof readHumanSelfContactRegions> =
    readHumanSelfContactRegions({
      skin,
      helpers,
      owners: input.owners,
      coordinates: input.coordinates,
      lining: input.lining,
      parts: [],
    });
  const regionIndices: number[] = measured.regions.map(
    (name: string): number => numbers.get(name as AutoMovieHumanoidBone) ?? -1,
  );
  const vertexRegions: number[] = Array.from(
    measured.vertexRegions,
    (region: number): number => regionIndices[region]!,
  );

  // Each region's area, for its sample count.
  const area: Float64Array = new Float64Array(names.length);
  const p: number[] = mesh.positions;
  for (let t: number = 0; t < triangles.length; t += 3) {
    const a: number = triangles[t]!;
    const b: number = triangles[t + 1]!;
    const c: number = triangles[t + 2]!;
    const ux: number = p[3 * b]! - p[3 * a]!;
    const uy: number = p[3 * b + 1]! - p[3 * a + 1]!;
    const uz: number = p[3 * b + 2]! - p[3 * a + 2]!;
    const wx: number = p[3 * c]! - p[3 * a]!;
    const wy: number = p[3 * c + 1]! - p[3 * a + 1]!;
    const wz: number = p[3 * c + 2]! - p[3 * a + 2]!;
    const third: number =
      Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) / 6;
    for (const v of [a, b, c]) {
      const r: number = vertexRegions[v]!;
      if (r >= 0) area[r] = area[r]! + third;
    }
  }

  // Each region's field.
  input.onProgress?.("fields");
  const members: number[][] = names.map((): number[] => []);
  vertexRegions.forEach((r: number, v: number): void => {
    if (r >= 0) members[r]!.push(v);
  });
  const restOf = (bone: AutoMovieHumanoidBone): IAutoMovieResolvedBone =>
    restBones.find((b: IAutoMovieResolvedBone): boolean => b.bone === bone)!;
  const fields: (IAutoMovieImplicitRegion | null)[] = names.map(
    (
      bone: AutoMovieHumanoidBone,
      r: number,
    ): IAutoMovieImplicitRegion | null => {
      const { segment, joined } = carrierSegment(bone, members[r]!);
      return AutoMovieEngineImplicitSkinning.fitRegion(
        p,
        normals,
        members[r]!,
        segment,
        joined,
        Math.max(
          MIN_SAMPLES,
          Math.min(MAX_SAMPLES, Math.round(area[r]! / SPACING ** 2)),
        ),
      );
    },
  );
  const fitted = (
    pair: readonly [AutoMovieHumanoidBone, AutoMovieHumanoidBone],
  ): boolean =>
    fields[numbers.get(pair[0])!] !== null &&
    fields[numbers.get(pair[1])!] !== null;
  const indexPair = (
    pair: readonly [AutoMovieHumanoidBone, AutoMovieHumanoidBone],
  ): [number, number] => [numbers.get(pair[0])!, numbers.get(pair[1])!];

  // Regions without a field resolve nothing; a placeholder keeps the indices.
  const regions: IAutoMovieImplicitRegion[] = fields.map(
    (field: IAutoMovieImplicitRegion | null): IAutoMovieImplicitRegion =>
      field ?? {
        centres: [],
        alphas: [],
        betas: [],
        radius: 0,
        bounds: [0, 0, 0, 0, 0, 0],
      },
  );
  const base: Omit<IAutoMovieMeshContact, "pairs"> = {
    regions,
    carriers: names,
    vertexRegions: vertexRegions.map((r: number): number =>
      r >= 0 && fields[r] !== null ? r : -1,
    ),
    clearance: CLEARANCE,
  };

  // The baked contacts, each sampled as the instance poses the skin.
  const follow = AutoMovieEngineKinematics.prepareResolveHelperFollow(
    skeleton,
    input.jointAxes,
    input.restFrames,
  );
  const resolve = AutoMovieEngineKinematics.prepareResolvePose(
    skeleton,
    input.jointAxes,
    input.restFrames,
  );
  const readMorphs = AutoMovieEngineSkinning.prepareMorphTargetWeights(
    mesh.targets ?? [],
  );
  const targets: IAutoMovieMeshMorphTarget[] = [];
  for (const baked of declared.baked) {
    const pairs: [number, number][] = baked.pairs.filter(fitted).map(indexPair);
    const limit: number | undefined = bones.get(baked.bone)?.constraint?.flexion
      ?.max;
    if (pairs.length === 0 || limit === undefined || !(limit > 0)) continue;
    input.onProgress?.(`bind.${baked.bone}`);
    const project: AutoMovieEngineImplicitSkinning.IProjectMeshContact =
      AutoMovieEngineImplicitSkinning.prepareMeshContact(
        { ...mesh, contact: { ...base, pairs } },
        restBones,
        helpers,
        input.jointAxes,
      ).instantiate();
    input.onProgress?.(`bake.${baked.bone}`);
    const kept = AutoMovieEngineImplicitSkinning.bakeInBetweens({
      from: 0,
      to: limit,
      tolerance: TOLERANCE,
      limit: SAMPLES,
      sample: (angle: number) => {
        const placed: IAutoMoviePose = follow({
          skeleton: skeleton.id,
          root: null,
          joints: [
            { bone: baked.bone, flexion: angle, abduction: null, twist: null },
          ],
        });
        const posed: readonly IAutoMovieResolvedBone[] = resolve(placed);
        const { vertices, positions } = project(
          posed,
          readMorphs(placed),
          placed.helpers,
        );
        return { vertices, shifts: positions };
      },
    });
    kept.forEach((sample, k: number): void => {
      // Keep the original knots, including a neighbour that drops out entirely.
      // MPFB2 d9648f3, faceservice.py: SIGNIFICANT_SHIFT_MINIMUM is 0.0001
      // decimetres. All Human corrective targets store shifts in metres.
      const indices: number[] = [];
      const positions: number[] = [];
      for (let i: number = 0; i < sample.vertices.length; ++i) {
        const x: number = sample.shifts[3 * i]!;
        const y: number = sample.shifts[3 * i + 1]!;
        const z: number = sample.shifts[3 * i + 2]!;
        if (Math.hypot(x, y, z) <= 1e-5) continue;
        indices.push(sample.vertices[i]!);
        positions.push(x, y, z);
      }
      if (indices.length === 0) return;
      const points = [
        ...(k > 0 ? [{ source: kept[k - 1]!.angle, output: 0 }] : []),
        { source: sample.angle, output: 1 },
        ...(k + 1 < kept.length
          ? [{ source: kept[k + 1]!.angle, output: 0 }]
          : []),
      ];
      targets.push({
        name: `contact.${baked.bone}.${k}`,
        indices,
        positions,
        normals: null,
        driver: { bone: baked.bone, axis: "flexion", curve: { points } },
      });
    });
  }

  input.onProgress?.("pairs");
  const resolved: [number, number][] = declared.resolved
    .filter(fitted)
    .map(indexPair);
  return {
    contact: resolved.length === 0 ? null : { ...base, pairs: resolved },
    targets,
  };

  /**
   * Own: the bone's segment runs from its rest joint to the mean of its
   * children's, both ends joined; a leaf's runs on along its parent's
   * direction to its region's farthest vertex, that end free.
   */
  function carrierSegment(
    bone: AutoMovieHumanoidBone,
    vertices: readonly number[],
  ): { segment: number[] | null; joined: [boolean, boolean] } {
    const start = restOf(bone).worldPosition;
    const parent: AutoMovieHumanoidBone | null =
      bones.get(bone)?.parent ?? null;
    const children: IAutoMovieResolvedBone[] = skeleton.bones
      .filter((b: IAutoMovieBone): boolean => b.parent === bone)
      .map((b: IAutoMovieBone): IAutoMovieResolvedBone => restOf(b.bone));
    if (children.length > 0) {
      const end: number[] = [0, 0, 0];
      for (const child of children) {
        end[0] = end[0]! + child.worldPosition.x / children.length;
        end[1] = end[1]! + child.worldPosition.y / children.length;
        end[2] = end[2]! + child.worldPosition.z / children.length;
      }
      if (
        Math.hypot(end[0]! - start.x, end[1]! - start.y, end[2]! - start.z) > 0
      )
        return {
          segment: [start.x, start.y, start.z, ...end],
          joined: [parent !== null, true],
        };
    }
    if (parent === null) return { segment: null, joined: [false, false] };
    const from = restOf(parent).worldPosition;
    const axis: number[] = [
      start.x - from.x,
      start.y - from.y,
      start.z - from.z,
    ];
    const length: number = Math.hypot(axis[0]!, axis[1]!, axis[2]!);
    if (!(length > 0)) return { segment: null, joined: [false, false] };
    let reach: number = 0;
    for (const v of vertices)
      reach = Math.max(
        reach,
        ((p[3 * v]! - start.x) * axis[0]! +
          (p[3 * v + 1]! - start.y) * axis[1]! +
          (p[3 * v + 2]! - start.z) * axis[2]!) /
          length,
      );
    if (!(reach > 0)) return { segment: null, joined: [false, false] };
    return {
      segment: [
        start.x,
        start.y,
        start.z,
        start.x + (reach * axis[0]!) / length,
        start.y + (reach * axis[1]!) / length,
        start.z + (reach * axis[2]!) / length,
      ],
      joined: [true, false],
    };
  }
}

/** The contact pairs by bone, baked by one joint's flexion or resolved per pose. */
function declarePairs(skeleton: Pick<IAutoMovieSkeleton, "bones">): {
  baked: {
    bone: AutoMovieHumanoidBone;
    pairs: [AutoMovieHumanoidBone, AutoMovieHumanoidBone][];
  }[];
  resolved: [AutoMovieHumanoidBone, AutoMovieHumanoidBone][];
} {
  const present: Set<AutoMovieHumanoidBone> = new Set(
    skeleton.bones.map((b: IAutoMovieBone): AutoMovieHumanoidBone => b.bone),
  );
  const both = (
    pair: [AutoMovieHumanoidBone, AutoMovieHumanoidBone],
  ): boolean => present.has(pair[0]) && present.has(pair[1]);
  const sides = ["left", "right"] as const;
  const baked: {
    bone: AutoMovieHumanoidBone;
    pairs: [AutoMovieHumanoidBone, AutoMovieHumanoidBone][];
  }[] = [
    ...sides.flatMap(
      (side) =>
        [
          {
            bone: `${side}LowerArm` as const,
            pairs: [[`${side}LowerArm`, `${side}UpperArm`]],
          },
          {
            bone: `${side}LowerLeg` as const,
            pairs: [[`${side}LowerLeg`, `${side}UpperLeg`]],
          },
          {
            bone: `${side}UpperLeg` as const,
            pairs: [
              [`${side}UpperLeg`, "hips"],
              [`${side}UpperLeg`, "spine"],
            ],
          },
        ] as {
          bone: AutoMovieHumanoidBone;
          pairs: [AutoMovieHumanoidBone, AutoMovieHumanoidBone][];
        }[],
    ),
    {
      bone: "head",
      pairs: [
        ["head", "neck"],
        ["jaw", "neck"],
      ],
    },
  ];
  const hand = (side: "left" | "right"): AutoMovieHumanoidBone[] =>
    skeleton.bones
      .map((b: IAutoMovieBone): AutoMovieHumanoidBone => b.bone)
      .filter(
        (bone: AutoMovieHumanoidBone): boolean =>
          bone === `${side}Hand` ||
          (bone.startsWith(side) &&
            /(Thumb|Index|Middle|Ring|Little)/.test(bone)),
      );
  const resolved: [AutoMovieHumanoidBone, AutoMovieHumanoidBone][] = [
    ...sides.flatMap(
      (side): [AutoMovieHumanoidBone, AutoMovieHumanoidBone][] => {
        const other = side === "left" ? "right" : "left";
        const torso: AutoMovieHumanoidBone[] = ["chest", "upperChest", "spine"];
        const reach: AutoMovieHumanoidBone[] = [
          `${side}LowerArm`,
          ...hand(side),
        ];
        return [
          // The arm on the torso in adduction.
          ...[...torso, `${side}Shoulder` as const].map(
            (region): [AutoMovieHumanoidBone, AutoMovieHumanoidBone] => [
              `${side}UpperArm`,
              region,
            ],
          ),
          // The forearm and the hand across the chest, onto the other arm and
          // onto the face.
          ...reach.flatMap(
            (part): [AutoMovieHumanoidBone, AutoMovieHumanoidBone][] =>
              [
                ...torso,
                `${other}Shoulder` as const,
                `${other}UpperArm` as const,
                "head" as const,
                "jaw" as const,
              ].map(
                (region): [AutoMovieHumanoidBone, AutoMovieHumanoidBone] => [
                  part,
                  region,
                ],
              ),
          ),
        ];
      },
    ),
    // The legs on each other.
    ["leftUpperLeg", "rightUpperLeg"],
    ["leftLowerLeg", "rightLowerLeg"],
    ["leftUpperLeg", "rightLowerLeg"],
    ["leftLowerLeg", "rightUpperLeg"],
    // The chin on the chest.
    ["head", "upperChest"],
    ["jaw", "upperChest"],
  ];
  return {
    baked: baked
      .map((b) => ({ bone: b.bone, pairs: b.pairs.filter(both) }))
      .filter((b): boolean => present.has(b.bone) && b.pairs.length > 0),
    resolved: resolved.filter(both),
  };
}

/**
 * Own: each side stops half the contact tolerance short of the crease, so the
 * two sides stay within `REFINEMENT` of each other and read as touching.
 */
const CLEARANCE: number = AutoMovieEngineFilmTolerance.REFINEMENT / 2;

/**
 * Own: baked in-betweens interpolate the contact within half the clearance,
 * inside the `REFINEMENT` the issue allows, so interpolation cannot carry
 * either side across the crease.
 */
const TOLERANCE: number = CLEARANCE / 2;

/** Own: at most this many in-betweens per baked joint. */
const SAMPLES: number = 24;

/**
 * Own: one field centre per 15 mm square of region area, between the paper's
 * order of 50 centres for a small region and a cap that keeps each dense fit
 * near a tenth of a second.
 */
const SPACING: number = 0.015;
const MIN_SAMPLES: number = 24;
const MAX_SAMPLES: number = 150;
