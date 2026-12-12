import { AutoMovieEngineSolidVector } from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionNode,
  IAutoMovieConstructionView,
  IAutoMovieGeometryError,
  IAutoMovieHumanBodyLane,
  IAutoMovieHumanBodyTree,
  IAutoMovieHumanHandAttachment,
  IAutoMovieHumanNamedSource,
  IAutoMovieHumanSourceDefinition,
  IAutoMovieHumanSourceRealization,
  IAutoMovieHumanTrunkBuild,
  IAutoMovieLoftContract,
  IAutoMovieResult,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { humanTrunkBuildDefine } from "../../trunk/trunk-build/humanTrunkBuildDefine";
import { humanTrunkBuildWithHead } from "../../trunk/trunk-build/humanTrunkBuildWithHead";
import { humanBodyTreeContext } from "../body-tree/humanBodyTreeContext";
import { humanBodyTreeJoin } from "../body-tree/humanBodyTreeJoin";
import { humanBodyTreeMassFold } from "../body-tree/humanBodyTreeMassFold";
import { humanBodyTreeSources } from "../body-tree/humanBodyTreeSources";

/**
 * Build the production source parts and tree, without realizing joins or
 * final skin.
 *
 * @evidence contracts/common.md#principled-implementation Runs the same anatomical source builders and fold declarations that create fully realizes.
 * @evidence contracts/common.md#clear-and-simple-design Returns one explicit production definition rather than a partial calibration.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Uses no alternative geometry, fixture, intermediate throw or fake successful body.
 * @evidence contracts/common.md#meaningful-documentation A null root and source diagnostics preserve construction failures; final joins have not run.
 * @evidence contracts/performance.md#efficient-algorithms Constructs each required source part once and assembles a linear-size tree.
 * @evidence contracts/performance.md#reuse-equivalent-work Source inspection and full production realization share this exact stage.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Returns call-owned definition records without caching a person or mesh.
 */
export function humanBodyLaneDefine(
  input: IAutoMovieHumanBodyLane.IInput,
): IAutoMovieResult<IAutoMovieHumanBodyLane.IDefinition, IAutoMovieGeometryError, null> {
  const preparedDiagnostics: number = input.diagnostics?.length ?? 0;
  const diagnostics: IAutoMovieLoftContract.IDiagnostic[] = [
    ...(input.diagnostics ?? []),
  ];
  const sources: IAutoMovieHumanNamedSource[] = [];
  const limits: IAutoMovieHumanBodyTree.ILimits = {
    ...LIMITS,
    gap: input.gap,
  };
  function view(
    name: string,
    result: IAutoMovieHumanSourceRealization,
  ): IAutoMovieConstructionView | null {
    sources.push({ name, result });
    diagnostics.push(...result.diagnostics);
    return result.view;
  }
  function original(
    name: string,
    definition: IAutoMovieHumanSourceDefinition,
  ): IAutoMovieConstructionView | null {
    return view(
      name,
      input.preparedSources?.get(name) ?? { ...definition, loft: null },
    );
  }
  function fold(
    part: IAutoMovieConstructionNode,
    partFace: string,
    hostFace: string,
    f: IAutoMovieHumanBodyLane.IFold,
    cap: number,
  ): IAutoMovieHumanBodyTree.IFold {
    return {
      part,
      partFace,
      hostFace,
      search: { phase: f.search.phi, from: f.search.from, to: f.search.to },
      radius: f.radius,
      cap: f.cap ?? cap,
    };
  }

  // Exterior domains stop at the shared regular neck. The retained source
  // support above it preserves the original lower polynomial, not a dome.
  const trunk: IAutoMovieHumanTrunkBuild.IOutput =
    input.preparedTrunk ??
    humanTrunkBuildDefine(
      humanTrunkBuildWithHead(
        input.trunk,
        input.head === undefined
          ? undefined
          : {
              part: input.head.source.massPart,
              crown: input.head.skeleton.crown,
            },
        diagnostics,
      ),
    );
  diagnostics.push(...trunk.diagnostics);
  sources.push(...trunk.sources);
  for (const [name, raw] of input.preparedSources ?? []) {
    const source: IAutoMovieHumanNamedSource | undefined =
      trunk.sources.filter((entry) => entry.name === name).at(-1);
    if (source === undefined || raw === source.result) continue;
    sources.push({ name, result: raw });
    diagnostics.push(
      ...raw.diagnostics.slice(source.result.diagnostics.length),
    );
  }
  let root: IAutoMovieConstructionNode | null = trunk.trunk;

  // Both originals already own the same whole regular boundary and jets.
  if (input.head !== undefined && root !== null && trunk.trunk !== null)
    root = {
      type: "continue",
      name: `continue.${input.head.face}.${trunk.trunk.name}`,
      host: root,
      hostFace: trunk.trunk.name,
      hostEnd: "top",
      part: input.head.root,
      partFace: input.head.face,
      partEnd: "bottom",
    };

  // The legs' rails stay either side of the perineum.
  const hips: [AutoMovieVector3Tuple, AutoMovieVector3Tuple] = [
    input.sides.left.leg.bones.hip,
    input.sides.right.leg.bones.hip,
  ];
  const perineum: number = AutoMovieEngineSolidVector.distance(hips[0], hips[1]) / 2;

  const handAttachments: IAutoMovieHumanHandAttachment.IConnection[] = [];
  for (const name of ["left", "right"] as const) {
    const side: IAutoMovieHumanBodyLane.ISide = input.sides[name];

    // A host and its digits: each web capped at half the gap to its
    // nearest neighbour's base.
    function branches<T extends IAutoMovieHumanBodyLane.IDigit | IAutoMovieHumanBodyLane.IToe>(
      host: IAutoMovieConstructionView | null,
      list: readonly T[],
      sourceOf: (branch: T) => IDefineBranchesSourceOfResult,
    ): IAutoMovieConstructionNode | null {
      let tree: IAutoMovieConstructionNode | null = host;
      for (const branch of list) {
        const source: ReturnType<typeof sourceOf> = sourceOf(branch);
        const digit: IAutoMovieConstructionView | null = original(
          source.name,
          branch.definition,
        );
        if (digit === null || tree === null || host === null) continue;
        const base: AutoMovieVector3Tuple = source.centres[0]!;
        let nearest: number = Infinity;
        for (const other of list)
          if (other !== branch)
            nearest = Math.min(nearest, AutoMovieEngineSolidVector.distance(base, sourceOf(other).centres[0]!));
        tree = humanBodyTreeJoin(
          tree,
          fold(
            digit,
            digit.name,
            host.name,
            branch.fold,
            nearest === Infinity ? branch.fold.radius : nearest / 2,
          ),
          limits,
        );
      }
      return tree;
    }

    // The leg on its foot and toes, then onto the trunk.
    const leg: IAutoMovieConstructionView | null = original(
      `leg.${name}`,
      side.leg.definition,
    );
    const foot: IAutoMovieConstructionView | null = original(
      side.foot.name,
      side.footDefinition,
    );
    const toes: IAutoMovieConstructionNode | null = branches(
      foot,
      side.toes,
      (branch: IAutoMovieHumanBodyLane.IToe): IAutoMovieHumanBodyLane.IToe["toe"] =>
        branch.toe,
    );
    if (leg !== null && root !== null && trunk.trunk !== null) {
      const lower: IAutoMovieConstructionNode =
        foot === null || toes === null
          ? leg
          : humanBodyTreeJoin(
              toes,
              fold(
                leg,
                leg.name,
                foot.name,
                side.leg.foot,
                side.leg.foot.radius,
              ),
              limits,
            );
      root = humanBodyTreeJoin(
        root,
        fold(lower, leg.name, trunk.trunk.name, side.leg.trunk, perineum),
        limits,
      );
    }

    // The arm with its hand onto the trunk.
    const placed = side.arm;
    if (!placed.success) return placed;
    const branchSource = side.fingers;
    if (!branchSource.success) return branchSource;
    for (const finger of branchSource.value)
      if (finger.digit.attachment !== undefined)
        handAttachments.push(finger.digit.attachment);
    const arm: IAutoMovieConstructionView | null = original(
      `arm.${name}`,
      placed.value.definition,
    );
    const fingers: IAutoMovieConstructionNode | null = branches(
      arm,
      branchSource.value,
      (
        branch: IAutoMovieHumanBodyLane.IDigit,
      ): IAutoMovieHumanBodyLane.IDigit["digit"] => branch.digit,
    );
    if (
      arm !== null &&
      fingers !== null &&
      root !== null &&
      trunk.trunk !== null
    )
      root = humanBodyTreeJoin(
        root,
        fold(
          fingers,
          arm.name,
          trunk.trunk.name,
          placed.value.trunk,
          placed.value.trunk.radius,
        ),
        limits,
      );
  }
  // Composite mass parents already contain the same leg originals here.
  for (const mass of trunk.masses) {
    if (root === null) break;
    const fold: IAutoMovieHumanBodyTree.IFold | null =
      humanBodyTreeMassFold(mass, sources, diagnostics);
    if (fold !== null) root = humanBodyTreeJoin(root, fold, limits);
  }
  const sourceParts: ReadonlyMap<string, IAutoMovieViewPart> =
    humanBodyTreeContext(input.head?.source.sources, sources);
  diagnostics.push(...(input.diagnostics?.slice(preparedDiagnostics) ?? []));
  root = humanBodyTreeSources(root, sourceParts, diagnostics);
  return {
    success: true,
    value: { root, limits, diagnostics, sources, handAttachments, sourceParts },
  };
}

/**
 * The joins' trace limits: 64 traced points and blend columns per fold; a
 * curve gap far under the sections' own representation error (about 0.01 mm);
 * and the least angle between the two skins, asin(0.01), under which that
 * error `e` moves the curve by `e / sin(alpha)` past 1 mm.
 */
const LIMITS: Omit<IAutoMovieHumanBodyTree.ILimits, "gap"> = {
  count: 64,
  tolerance: 1e-6,
  grazing: Math.asin(0.01),
};

interface IDefineBranchesSourceOfResult {
  name: string;
  centres: readonly AutoMovieVector3Tuple[];
}
