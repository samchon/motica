import type {
  IAutoMovieHelperBone,
  IAutoMovieMeshSkin,
  IAutoMovieSkinRollHelper,
} from "@automovie/interface";

/**
 * Split a skinned body and its parts into self-contact regions.
 *
 * A body vertex belongs to the region of the joint its largest weight binds,
 * the first of equal weights; a roll helper's vertex to the bone the helper
 * rolls, since a twist helper only shares out its bone's roll; a vertex of a
 * `lining` owner to `lining`. Each part's vertices, following the body's in
 * order, belong to the region of its name. Regions are numbered as the
 * skin's joints first meet them, then `lining`, then the parts.
 */
export function readHumanSelfContactRegions(input: {
  skin: Pick<
    IAutoMovieMeshSkin,
    "joints" | "rollHelpers" | "boneIndices" | "weights"
  >;
  helpers?: readonly Pick<IAutoMovieHelperBone, "bone" | "parent">[];
  owners: readonly string[];
  coordinates: ArrayLike<number>;
  lining: ReadonlySet<string>;
  parts: readonly { name: string; vertexCount: number }[];
}): { regions: string[]; vertexRegions: Int32Array } {
  const regions: string[] = [];
  const numbers: Map<string, number> = new Map();
  const number = (name: string): number => {
    let found: number | undefined = numbers.get(name);
    if (found === undefined) {
      found = regions.length;
      regions.push(name);
      numbers.set(name, found);
    }
    return found;
  };
  const rolled: Map<string, string> = new Map(
    (input.skin.rollHelpers ?? []).map(
      (helper: IAutoMovieSkinRollHelper): [string, string] => [
        helper.name,
        helper.parent,
      ],
    ),
  );
  // Skeleton helpers are parent-first. Follow them to the carrying body bone.
  for (const helper of input.helpers ?? [])
    rolled.set(helper.bone, rolled.get(helper.parent) ?? helper.parent);
  const jointRegions: number[] = input.skin.joints.map(
    (joint: string): number => number(rolled.get(joint) ?? joint),
  );
  const ownerLining: boolean[] = input.owners.map((owner: string): boolean =>
    input.lining.has(owner),
  );
  const lining: number = ownerLining.some(Boolean) ? number("lining") : -1;
  const bodyCount: number = input.coordinates.length / 3;
  const vertexRegions: Int32Array = new Int32Array(
    bodyCount +
      input.parts.reduce(
        (sum: number, part): number => sum + part.vertexCount,
        0,
      ),
  );
  for (let v: number = 0; v < bodyCount; ++v) {
    if (ownerLining[input.coordinates[3 * v]!] === true) {
      vertexRegions[v] = lining;
      continue;
    }
    let strongest: number = 0;
    for (let k: number = 1; k < 4; ++k)
      if (
        input.skin.weights[4 * v + k]! > input.skin.weights[4 * v + strongest]!
      )
        strongest = k;
    vertexRegions[v] =
      jointRegions[input.skin.boneIndices[4 * v + strongest]!]!;
  }
  let at: number = bodyCount;
  for (const part of input.parts) {
    vertexRegions.fill(number(part.name), at, at + part.vertexCount);
    at += part.vertexCount;
  }
  return { regions, vertexRegions };
}
