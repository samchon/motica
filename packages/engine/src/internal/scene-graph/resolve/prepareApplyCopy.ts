import {
  IAutoMovieChannel,
  IAutoMovieCopyDriver,
  IAutoMovieNode,
  type IAutoMovieConstraintError,
  type IAutoMovieSampledChannel,
} from "@automovie/interface";

import { lerpChannelValues } from "../../animation-channels/lerpChannelValues";
import { prepareSlerpChannelValues } from "../../animation-channels/prepareSlerpChannelValues";
import { deferPreparation } from "./deferPreparation";
import { setChannel } from "./setChannel";

export function prepareApplyCopy(
  d: IAutoMovieCopyDriver,
  nodesById: Map<string, IAutoMovieNode>,
): (sampled: Map<string, IAutoMovieSampledChannel>) => void {
  const paths = ["translation", "rotation", "scale"] as const;
  const influence = d.influence;
  const admit = deferPreparation(() => validateCopyInfluence(influence));
  const writes = paths.filter((path) => d[path]).map((path) => {
    const key = `node:${d.owner}:${path}`;
    const owner = prepareReadTRS(d.owner, key, "owner", path, nodesById);
    const source = prepareReadTRS(
      d.source,
      `node:${d.source}:${path}`,
      "source",
      path,
      nodesById,
    );
    const channel: IAutoMovieChannel = { kind: "node", node: d.owner, path };
    const blend = path === "rotation"
      ? (a: number[], b: number[]) => prepareSlerpChannelValues(a, b)(influence)
      : (a: number[], b: number[]) => lerpChannelValues(a, b, influence);
    return (sampled: Map<string, IAutoMovieSampledChannel>): void =>
      setChannel(sampled, key, channel, blend(owner(sampled), source(sampled)));
  });
  return (sampled): void => {
    admit();
    for (const write of writes) write(sampled);
  };
}

function validateCopyInfluence(influence: number): void {
  const finding = copyInfluenceFinding("$input.influence", influence);
  if (finding !== null) throw new Error(finding.reason);
}

/** A copy operation requires a blend between the owner and source. */
export function copyInfluenceFinding(path: string, value: number): IAutoMovieConstraintError | null {
  if (value < 0 || value > 1)
    return {
      domain: "constraint",
      kind: "range",
      severity: "error",
      path,
      value,
      expected: "A blend influence from 0 to 1 inclusive.",
      reason: `copy driver influence must be between 0 and 1, but was ${value}`,
      fix: "Choose an influence from 0 to 1.",
    };
  return null;
}

/**
 * Current value of a node TRS channel: the sampled override, else rest pose.
 */
function prepareReadTRS(
  node: string,
  key: string,
  role: "owner" | "source",
  path: "translation" | "rotation" | "scale",
  nodesById: Map<string, IAutoMovieNode>,
): (sampled: Map<string, IAutoMovieSampledChannel>) => number[] {
  const nodeDef: IAutoMovieNode | undefined = nodesById.get(node);
  if (nodeDef === undefined)
    return (): never => {
    throw new Error(`copy driver ${role} node "${node}" was not provided`);
  };
  const rest = deferPreparation(() => {
    const t = nodeDef.transform;
    if (path === "translation")
      return [t.translation.x, t.translation.y, t.translation.z];
    if (path === "rotation")
      return [t.rotation.x, t.rotation.y, t.rotation.z, t.rotation.w];
    return [t.scale.x, t.scale.y, t.scale.z];
  });
  return (sampled) => {
    const hit = sampled.get(key);
    if (hit === undefined) return rest();
    validateCopySampledValue(role, path, hit.value);
    return hit.value;
  };
}

function validateCopySampledValue(
  role: "owner" | "source",
  path: "translation" | "rotation" | "scale",
  value: number[],
): void {
  const expected: 3 | 4 = COPY_SAMPLE_WIDTHS[path];
  if (value.length !== expected)
    throw new Error(
      `copy driver ${role} ${path} value must contain exactly ${expected} entries, but had ${value.length}`,
    );
}

const COPY_SAMPLE_WIDTHS: ICopySampleWidths = {
  translation: 3,
  rotation: 4,
  scale: 3,
} as const;

interface ICopySampleWidths {
  readonly translation: 3;
  readonly rotation: 4;
  readonly scale: 3;
}
