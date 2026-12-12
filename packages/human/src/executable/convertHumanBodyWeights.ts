/**
 * Generate the CC0 body template from MPFB2.
 *
 * Run `node src/executable/convertHumanBodyWeights.ts` from packages/human.
 * Input bytes stay in memory and all three pins must match before writing.
 */
import type { AutoMovieHumanoidBone, AutoMovieVector3Tuple } from "@automovie/interface";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";

import type { IHumanBodyWeightSource } from "../internal/body-weights/IHumanBodyWeightSource";

const REVISION: string = "d9648f3257a0b9712281d466245f30d656250154";
const ROOT: string = `https://raw.githubusercontent.com/makehumancommunity/mpfb2/${REVISION}/src/mpfb/data/`;

interface IRigJointHead {
  strategy: string;
  cube_name?: string;
}

interface IRigJoint {
  head: IRigJointHead;
}

interface IWeights {
  license: string;
  weights: Record<string, [number, number][]>;
}

async function read(path: string, sha: string): Promise<string> {
  const response: Response = await fetch(ROOT + path);
  if (!response.ok) throw new Error(`${path} returned ${response.status}`);
  const bytes: Buffer = Buffer.from(await response.arrayBuffer());
  if (createHash("sha256").update(bytes).digest("hex") !== sha)
    throw new Error(`Unexpected MPFB2 input for ${path}`);
  return bytes.toString("utf8");
}

async function main(): Promise<void> {
  const [obj, rigText, weightsText] = await Promise.all([
    read("3dobjs/base.obj", "8e761e6624b8f54536409135d1636da63b32486a90d4897f84e121d144f6fb4c"),
    read("rigs/standard/rig.default.json", "8b949de35c2dd70dbb5094e57a8586c3b9a9f650775a293212581a8f67be6797"),
    read("rigs/standard/weights.default.json", "154b866774a8c2b055a8e86419f22a87b76c60440fdcb70bcb78345f00924e89"),
  ]);
  const rig: Record<string, IRigJoint> = JSON.parse(rigText);
  const source: IWeights = JSON.parse(weightsText);
  if (source.license !== "CC0") throw new Error("MPFB2 weights must be CC0.");
  const positions: number[] = [];
  const indices: number[] = [];
  const cubes: Map<string, Set<number>> = new Map();
  let group: string = "";
  let cube: Set<number> | undefined;
  let count: number = 0;
  for (const line of obj.split(/\r?\n/)) {
    if (line.startsWith("g ")) {
      group = line.slice(2).trim();
      cube = undefined;
      if (group.startsWith("joint-")) {
        cube = cubes.get(group) ?? new Set<number>();
        cubes.set(group, cube);
      }
    }
    if (line.startsWith("v ")) {
      // HM08 decimetres, +X left, +Y up, +Z forward.
      const [x, y, z] = line.trim().split(/\s+/).slice(1).map(Number);
      positions.push(z! / 10, y! / 10, -x! / 10);
    }
    if ((group === "body" || cube !== undefined) && line.startsWith("f ")) {
      const ids: number[] = line.trim().split(/\s+/).slice(1).map(
        (token: string): number => Number(token.split("/")[0]) - 1,
      );
      if (cube !== undefined) {
        for (const vertex of ids) cube.add(vertex);
        continue;
      }
      count = Math.max(count, Math.max(...ids) + 1);
      for (let i: number = 2; i < ids.length; ++i) indices.push(ids[0]!, ids[i-1]!, ids[i]!);
    }
  }
  const landmarks: IHumanBodyWeightSource["landmarks"] = {};
  const names: Map<string, AutoMovieHumanoidBone> = new Map();
  function mark(bone: AutoMovieHumanoidBone, ...sources: string[]): void {
    const point: AutoMovieVector3Tuple = [0, 0, 0];
    for (const name of sources) {
      // MPFB2 d9648f3, entities/rig.py get_best_location_from_strategy.
      // The CUBE strategy locates the joint on this very OBJ. The default
      // Blender position belongs to a different body shape.
      const head: IRigJointHead = rig[name]!.head;
      const corners: Set<number> | undefined = cubes.get(head.cube_name ?? "");
      if (head.strategy !== "CUBE" || corners?.size !== 8)
        throw new Error(`Missing eight-corner HM08 anchor for ${name}.`);
      for (const vertex of corners)
        for (let d: number = 0; d < 3; ++d)
          point[d] += positions[3 * vertex + d]! / (corners.size * sources.length);
      names.set(name, bone);
    }
    landmarks[bone] = point;
  }
  mark("hips", "spine05");
  mark("spine", "spine04");
  // The spine02 cube begins at 40.1% of the pelvis-to-neck span,
  // nearest to the Human chest station at 41%.
  mark("chest", "spine02");
  mark("upperChest", "spine01");
  mark("neck", "neck01");
  mark("head", "head");
  names.set("root", "hips");
  names.set("spine03", "spine");
  names.set("neck02", "neck");
  names.set("neck03", "neck");
  for (const side of ["left", "right"] as const) {
    const suffix: string = side === "left" ? ".L" : ".R";
    mark(`${side}Shoulder`, "clavicle"+suffix);
    mark(`${side}UpperArm`, "upperarm01"+suffix);
    mark(`${side}LowerArm`, "lowerarm01"+suffix);
    mark(`${side}Hand`, "wrist"+suffix);
    mark(`${side}UpperLeg`, "upperleg01"+suffix);
    mark(`${side}LowerLeg`, "lowerleg01"+suffix);
    mark(`${side}Foot`, "foot"+suffix);
    mark(`${side}Toes`, ...[1,2,3,4,5].map((i: number): string => `toe${i}-1${suffix}`));
    names.set("shoulder01"+suffix, `${side}Shoulder`);
    names.set("breast"+suffix, "upperChest");
    names.set("pelvis"+suffix, "hips");
    names.set("upperarm02"+suffix, `${side}UpperArm`);
    names.set("lowerarm02"+suffix, `${side}LowerArm`);
    names.set("upperleg02"+suffix, `${side}UpperLeg`);
    names.set("lowerleg02"+suffix, `${side}LowerLeg`);
    for (const [i, finger] of ["Thumb", "Index", "Middle", "Ring", "Little"].entries()) {
      const segments: string[] = i === 0 ? ["Metacarpal", "Proximal", "Distal"] : ["Proximal", "Intermediate", "Distal"];
      for (const [j, segment] of segments.entries())
        mark(`${side}${finger}${segment}` as AutoMovieHumanoidBone, `finger${i+1}-${j+1}${suffix}`);
    }
    for (const name of Object.keys(source.weights)) {
      if (!name.endsWith(suffix)) continue;
      if (name.startsWith("metacarpal")) names.set(name, `${side}Hand`);
      if (name.startsWith("toe")) names.set(name, `${side}Toes`);
    }
  }
  const palette: AutoMovieHumanoidBone[] = [...new Set(names.values())];
  const rows: Map<number, number>[] = Array.from({length: count}, (): Map<number, number> => new Map());
  for (const [name, entries] of Object.entries(source.weights)) {
    // Facial controls belong to the independently registered face.
    const slot: number = palette.indexOf(names.get(name) ?? "head");
    for (const [vertex, weight] of entries) {
      if (vertex >= count) continue;
      const row: Map<number, number> = rows[vertex]!;
      row.set(slot,(row.get(slot) ?? 0) + weight);
    }
  }
  const starts: number[] = [0];
  const slots: number[] = [];
  const weights: number[] = [];
  for (const row of rows) {
    if (row.size === 0) throw new Error("HM08 vertex without a binding.");
    for (const [slot, weight] of row) {
      slots.push(slot);
      weights.push(weight);
    }
    starts.push(slots.length);
  }
  const data: IHumanBodyWeightSource = {
    landmarks, palette,
    positions: Buffer.from(new Float32Array(positions.slice(0, 3 * count)).buffer).toString("base64"),
    indices: Buffer.from(new Uint16Array(indices).buffer).toString("base64"),
    starts: Buffer.from(new Uint32Array(starts).buffer).toString("base64"),
    slots: Buffer.from(slots).toString("base64"),
    weights: Buffer.from(new Float32Array(weights).buffer).toString("base64"),
  };
  const module: string = [
    'import type { IHumanBodyWeightSource } from "./IHumanBodyWeightSource";',
    "",
    "/**",
    " * MakeHuman Community, MPFB2 base.obj, rig.default.json and weights.default.json.",
    ` * CC0, LICENSE.md section C at revision ${REVISION}.`,
    " * Generated by src/executable/convertHumanBodyWeights.ts.",
    " */",
    `export const HUMAN_BODY_WEIGHTS_HM08: IHumanBodyWeightSource = ${JSON.stringify(data,null,2)};`,
    "",
  ].join("\n");
  writeFileSync("src/internal/body-weights/HUMAN_BODY_WEIGHTS_HM08.ts", module);
  console.log(`${count} vertices, ${indices.length/3} triangles, ${weights.length} weights, ${Buffer.byteLength(module)} module bytes`);
}

void main();
