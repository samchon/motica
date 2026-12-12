import {
  IAutoMovieModel,
  IAutoMovieModelPart,
  IAutoMovieNode,
  IAutoMoviePropArticulation,
  type IAutoMovieValueDriver,
  type IAutoMovieViolationCollector,
} from "@automovie/interface";

import { aimVectorFinding } from "../scene-graph/resolve/applyAim";
import {
  iterativeIKChainFinding,
  iterativeIKIterationFinding,
} from "../scene-graph/resolve/applyIterativeIK";
import { bindProfile } from "../scene-graph/resolve/bindProfile";
import { orderAuthoredValueDrivers } from "../scene-graph/resolve/orderValueDrivers";
import { copyInfluenceFinding } from "../scene-graph/resolve/prepareApplyCopy";
import { drivenDriverFindings } from "../scene-graph/resolve/prepareApplyDriven";
import { profileSemanticKeys } from "../scene-graph/resolve/profileSemanticKeys";
import { worldDriverInfluenceFinding } from "../scene-graph/resolve/validateInfluence";
import type { IDeclaredNode } from "./IDeclaredNode";

/**
 * Gate the prop's declared joints, and what each of them carries.
 *
 * The model is here for the `mesh` payload. An articulation node is an
 * IAutoMovieNode, so it can name the piece of the prop that rides it,
 * and that reference is the whole of how a declared joint becomes a part that
 * visibly moves: without it a hinge turns an empty frame while the leaf stands
 * still, which is a shot that validates clean and shows nothing. The reference
 * resolves inside this prop's own model, because a prop's moving part is a part
 * of the prop; two joints may not claim the same part, since a part rides one
 * frame.
 */
export function gateArticulation(
  articulation: IAutoMoviePropArticulation,
  model: IAutoMovieModel,
  out: IAutoMovieViolationCollector,
): void {
  const path: string = "$input.articulation";
  const parts: string[] = model.parts.map(
    (part: IAutoMovieModelPart): string => part.id,
  );
  articulation.nodes.forEach((node: IAutoMovieNode, i: number): void => {
    if (node.mesh === null) return;
    const np: string = `${path}.nodes[${i}].mesh`;
    if (!parts.includes(node.mesh)) {
      out.push(
        "type",
        np,
        `articulation node "${node.id}" drives mesh "${node.mesh}", which is not a part of this prop's model`,
        node.mesh,
      );
      return;
    }
    const first: number = articulation.nodes.findIndex(
      (other: IAutoMovieNode): boolean => other.mesh === node.mesh,
    );
    if (first < i)
      out.push(
        "type",
        np,
        `part "${node.mesh}" is already driven by ${path}.nodes[${first}]; a part rides one joint`,
        node.mesh,
      );
  });
  if (articulation.nodes.length === 0)
    out.push(
      "type",
      `${path}.nodes`,
      "an articulation needs at least one joint node",
      articulation.nodes,
    );

  const byId: Map<string, IDeclaredNode> = new Map();
  articulation.nodes.forEach((node: IAutoMovieNode, i: number): void => {
    const np: string = `${path}.nodes[${i}]`;
    const existing: IDeclaredNode | undefined = byId.get(node.id);
    if (existing !== undefined) {
      out.push(
        "type",
        `${np}.id`,
        `articulation node id "${node.id}" is duplicated; first declared at ${path}.nodes[${existing.index}].id`,
        node.id,
      );
      return;
    }
    byId.set(node.id, { node, index: i });
  });

  articulation.nodes.forEach((node: IAutoMovieNode, i: number): void => {
    if (node.parent !== null && !byId.has(node.parent))
      out.push(
        "type",
        `${path}.nodes[${i}].parent`,
        `parent "${node.parent}" is not a declared articulation node`,
        node.parent,
      );
  });
  const completed: string[] = [];
  const cycleAt: Map<string, string> = new Map();
  for (const id of byId.keys()) {
    if (completed.includes(id)) continue;
    const trail: string[] = [];
    const active: Map<string, number> = new Map();
    let cursor: string | null = id;
    while (
      cursor !== null &&
      byId.has(cursor) &&
      !completed.includes(cursor) &&
      !active.has(cursor)
    ) {
      active.set(cursor, trail.length);
      trail.push(cursor);
      cursor = byId.get(cursor)!.node.parent;
    }
    const cycleStart: number | undefined =
      cursor === null ? undefined : active.get(cursor);
    const repeated: string | undefined =
      cursor === null
        ? undefined
        : cycleStart === undefined
          ? cycleAt.get(cursor)
          : cursor;
    trail.forEach((node: string, index: number): void => {
      if (repeated !== undefined)
        cycleAt.set(
          node,
          cycleStart !== undefined && index >= cycleStart ? node : repeated,
        );
      completed.push(node);
    });
  }
  for (const [id, entry] of byId) {
    const repeated: string | undefined = cycleAt.get(id);
    if (repeated !== undefined)
      out.push(
        "type",
        `${path}.nodes[${entry.index}].parent`,
        `articulation parent chain of "${id}" is cyclic at "${repeated}"`,
        repeated,
      );
  }

  const profile: IAutoMoviePropArticulation["profile"] = articulation.profile;
  const binding: IAutoMoviePropArticulation["binding"] = articulation.binding;
  const prior: number = out.items.length;
  if (binding.profile !== profile.id)
    out.push(
      "type",
      `${path}.binding.profile`,
      `binding targets profile "${binding.profile}" but the declared profile is "${profile.id}"`,
      binding.profile,
    );

  for (const [key, mapped] of Object.entries(binding.boneMap)) {
    const bp: string = `${path}.binding.boneMap["${key}"]`;
    if (!byId.has(mapped))
      out.push(
        "type",
        bp,
        `boneMap maps "${key}" to "${mapped}", which is not a declared articulation node`,
        mapped,
      );
  }

  for (const key of profileSemanticKeys(profile))
    if (
      !Object.hasOwn(binding.boneMap, key) ||
      binding.boneMap[key] === undefined
    )
      out.push(
        "type",
        `${path}.binding.boneMap`,
        `profile "${profile.id}" references "${key}" but the binding does not map it`,
        key,
      );

  const canBind: boolean = out.items.length === prior;
  const driversPath: string = `${path}.profile.drivers`;
  for (const [index, driver] of profile.drivers.entries()) {
    const source: string = `${driversPath}[${index}]`;
    if (driver.type === "driven") {
      out.items.push(...drivenDriverFindings(driver, source));
      continue;
    }
    if (driver.type === "copy") {
      const finding = copyInfluenceFinding(`${source}.influence`, driver.influence);
      if (finding !== null) out.items.push(finding);
      continue;
    }
    if (driver.type !== "aim" && driver.type !== "ik") continue;
    const label: string = driver.type === "aim"
      ? "aim"
      : driver.solver === "twoBone" ? "two-bone IK" : "iterative IK";
    const finding = worldDriverInfluenceFinding(
      label,
      `${source}.influence`,
      driver.influence,
    );
    if (finding !== null) out.items.push(finding);
    if (driver.type === "aim") {
      for (const axis of ["aimAxis", "upAxis", "worldUp"] as const) {
        const vector = aimVectorFinding(axis, `${source}.${axis}`, driver[axis]);
        if (vector !== null) out.items.push(vector);
      }
    } else if (driver.solver !== "twoBone") {
      const iterations = iterativeIKIterationFinding(`${source}.iterations`, driver.iterations);
      const chain = iterativeIKChainFinding(`${source}.chain`, driver.chain);
      if (iterations !== null) out.items.push(iterations);
      if (chain !== null) out.items.push(chain);
    }
  }
  if (!canBind) return;

  const values: IAutoMovieValueDriver[] = [];
  const indices: number[] = [];
  for (const [index, driver] of bindProfile({ profile, binding }).drivers.entries()) {
    if (driver.type !== "copy" && driver.type !== "driven") continue;
    indices.push(index);
    values.push(driver);
  }
  const ordered = orderAuthoredValueDrivers(values, driversPath, indices);
  if (!ordered.success) out.items.push(...ordered.errors);
}
