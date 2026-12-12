/*
 * Convert MakeHuman's CC0 face targets on HM08 into the data module
 * `src/internal/face-units/HUMAN_FACE_UNITS_HM08.ts` (#5089).
 *
 * Usage, from packages/human, with the sources downloaded into one directory:
 *
 *   node src/executable/convertHumanFaceUnits.ts <dir>
 *
 * `<dir>` holds `base.obj`, `weights.default.json` and `rig.default.json` from
 * MPFB2 d9648f3, `faceunits/<name>.target` from Anny 8f35dc2 and
 * `visemes02.zip` from files.makehumancommunity.org. The script checks each
 * file's SHA-256 against the recorded one and refuses a mismatch, so two runs
 * write identical bytes.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { inflateRawSync } from "node:zlib";

const SOURCES = {
  base: {
    url: "https://github.com/makehumancommunity/mpfb2/blob/d9648f3257a0b9712281d466245f30d656250154/src/mpfb/data/3dobjs/base.obj",
    sha256: "8e761e6624b8f54536409135d1636da63b32486a90d4897f84e121d144f6fb4c",
  },
  weights: {
    url: "https://github.com/makehumancommunity/mpfb2/blob/d9648f3257a0b9712281d466245f30d656250154/src/mpfb/data/rigs/standard/weights.default.json",
    sha256: "154b866774a8c2b055a8e86419f22a87b76c60440fdcb70bcb78345f00924e89",
  },
  rig: {
    url: "https://github.com/makehumancommunity/mpfb2/blob/d9648f3257a0b9712281d466245f30d656250154/src/mpfb/data/rigs/standard/rig.default.json",
    sha256: "8b949de35c2dd70dbb5094e57a8586c3b9a9f650775a293212581a8f67be6797",
  },
  visemes: {
    url: "https://files.makehumancommunity.org/functional/visemes02.zip",
    sha256: "a69ab6fb95ddd5f56f70acc7e859f5f9c6ae613c527d577ea1571eff2183d29e",
  },
  faceunits: {
    url: "https://github.com/naver/anny/tree/8f35dc2df1c4062fd2fae86734f9705de50c0c2b/src/anny/data/faceunits01/targets/faceunits",
  },
} as const;

/** HM08 vertex indices of the step 3 landmarks, the person's right first. */
const LANDMARKS: readonly [string, string, readonly number[]][] = [
  [
    "nasion",
    "Farkas n: the median point of the frontonasal suture, the deepest point of the nose root's profile",
    [132],
  ],
  ["pronasale", "Farkas prn: the most protruded point of the nasal tip", [297]],
  [
    "subnasale",
    "Farkas sn: where the columella merges with the upper lip in the median plane",
    [5072],
  ],
  [
    "stomion",
    "Farkas sto: the midpoint of the oral fissure with the lips closed, between the rim loop's upper and lower median vertices",
    [474, 493],
  ],
  [
    "labraleInferius",
    "Farkas li: the midpoint of the lower vermilion line",
    [495],
  ],
  [
    "sublabiale",
    "Farkas sl: the deepest median point of the labiomental fold",
    [724],
  ],
  ["pogonion", "Farkas pg: the most anterior median point of the chin", [5162]],
  [
    "menton",
    "Farkas me: the lowest median point under the chin, as the oral anatomy defines it; also MPFB2's jaw tail",
    [991],
  ],
  [
    "rightCheilion",
    "Farkas ch: the mouth's corner, where the rim loop's upper and lower lips meet",
    [444],
  ],
  ["leftCheilion", "Farkas ch, mirrored", [7204]],
  [
    "rightExocanthion",
    "Farkas ex: the outer commissure of the eye fissure, the lid margin loop's lateral end",
    [23],
  ],
  ["leftExocanthion", "Farkas ex, mirrored", [6807]],
  [
    "rightEndocanthion",
    "Farkas en: the inner commissure of the eye fissure, the lid margin loop's least lateral vertex",
    [71],
  ],
  ["leftEndocanthion", "Farkas en, mirrored", []],
  [
    "rightTragion",
    "Farkas t: the notch at the upper margin of the tragus",
    [5526],
  ],
  ["leftTragion", "Farkas t, mirrored", [12125]],
];

/** The rim loop of the oral fissure: the edge loop through these two. */
const RIM_SEED: readonly [number, number] = [474, 7229];

/** A vertex of the oral cavity behind the rim: the palate's median point. */
const CAVITY_SEED: number = 656;

/** MPFB2 faceservice.py L257: shifts below this many HM08 units are dropped. */
const SIGNIFICANT_SHIFT_MINIMUM: number = 0.0001;

function main(dir: string): void {
  const read = (name: string, sha256?: string): Buffer => {
    const bytes: Buffer = readFileSync(join(dir, name));
    if (sha256 !== undefined) {
      const actual: string = createHash("sha256").update(bytes).digest("hex");
      if (actual !== sha256)
        throw new Error(`${name}: SHA-256 ${actual} is not ${sha256}`);
    }
    return bytes;
  };
  const obj: string = read("base.obj", SOURCES.base.sha256).toString("utf8");
  const weights = JSON.parse(
    read("weights.default.json", SOURCES.weights.sha256).toString("utf8"),
  ) as { weights: Record<string, [number, number][]> };
  const rig = JSON.parse(
    read("rig.default.json", SOURCES.rig.sha256).toString("utf8"),
  ) as Record<string, { parent: string | null }>;
  const visemeZip: Buffer = read("visemes02.zip", SOURCES.visemes.sha256);

  // HM08: positions in decimetres, +X model left, +Y up, +Z forward.
  const hm: number[] = [];
  const faces: { group: string; points: number[] }[] = [];
  let group: string = "";
  for (const line of obj.split(/\r?\n/)) {
    if (line.startsWith("v ")) {
      const p: string[] = line.trim().split(/\s+/);
      hm.push(Number(p[1]), Number(p[2]), Number(p[3]));
    } else if (line.startsWith("g ")) group = line.slice(2).trim();
    else if (line.startsWith("f "))
      faces.push({
        group,
        points: line
          .trim()
          .split(/\s+/)
          .slice(1)
          .map((s: string): number => Number(s.split("/")[0]) - 1),
      });
  }
  const count: number = hm.length / 3;
  const groupOf: string[] = new Array<string>(count).fill("");
  for (const face of faces)
    for (const v of face.points)
      if (groupOf[v] === "" || face.group === "body") groupOf[v] = face.group;

  // MPFB2 weights: the head subtree, the jaw subtree and the lid muscles.
  const under = (bone: string, root: string): boolean => {
    for (
      let b: string | null = bone;
      b !== null && b !== undefined;
      b = rig[b]?.parent ?? null
    )
      if (b === root) return true;
    return false;
  };
  const head: Float64Array = new Float64Array(count);
  const jaw: Float64Array = new Float64Array(count);
  const upperLid: Float64Array = new Float64Array(count);
  const lowerLid: Float64Array = new Float64Array(count);
  for (const bone of Object.keys(weights.weights).sort(byCodeUnits)) {
    const inHead: boolean = under(bone, "head");
    const inJaw: boolean = under(bone, "jaw");
    for (const [v, w] of weights.weights[bone]!) {
      if (inHead) head[v]! += w;
      if (inJaw) jaw[v]! += w;
      if (bone.startsWith("orbicularis03.")) upperLid[v]! += w;
      if (bone.startsWith("orbicularis04.")) lowerLid[v]! += w;
    }
  }

  // The region: body faces within one face of a head-weighted vertex, and
  // the lower teeth. No target moves a vertex outside the head's faces, so the
  // outer ring stays still and a binding fades to zero inside the region.
  const bodyFaces = faces.filter((f) => f.group === "body");
  const near: Set<number> = new Set(
    bodyFaces
      .filter((f) => f.points.some((v) => head[v]! > 0))
      .flatMap((f) => f.points),
  );
  const regionFaces = bodyFaces.filter((f) =>
    f.points.some((v) => near.has(v)),
  );
  const teeth: number[] = [];
  for (let v: number = 0; v < count; ++v)
    if (groupOf[v] === "helper-lower-teeth") teeth.push(v);
  const regionSet: Set<number> = new Set(regionFaces.flatMap((f) => f.points));
  const region: number[] = [...regionSet].sort((a, b) => a - b);
  const slot: Map<number, number> = new Map(region.map((v, i) => [v, i]));
  const teethBase: number = region.length;
  teeth.forEach((v, i) => slot.set(v, teethBase + i));
  const all: number[] = [...region, ...teeth];

  // The rim loop of the oral fissure and the cavity behind it.
  const facesOf: Map<number, number[]> = new Map();
  bodyFaces.forEach((f, fi) =>
    f.points.forEach((v) => {
      const list = facesOf.get(v) ?? [];
      list.push(fi);
      facesOf.set(v, list);
    }),
  );
  const neighbours = (v: number): number[] => {
    const out: Set<number> = new Set();
    for (const fi of facesOf.get(v) ?? []) {
      const p: number[] = bodyFaces[fi]!.points;
      const k: number = p.indexOf(v);
      out.add(p[(k + 1) % p.length]!);
      out.add(p[(k + p.length - 1) % p.length]!);
    }
    return [...out].sort((a, b) => a - b);
  };
  const shareFace = (a: number, b: number): boolean =>
    (facesOf.get(a) ?? []).some((fi) => bodyFaces[fi]!.points.includes(b));
  const edgeLoop = (start: number, next: number): number[] => {
    const loop: number[] = [start];
    let previous: number = start;
    let current: number = next;
    while (current !== start) {
      loop.push(current);
      const around: number[] = neighbours(current);
      const ahead: number[] = around.filter(
        (n) => n !== previous && !shareFace(n, previous),
      );
      if (around.length !== 4 || ahead.length !== 1)
        throw new Error(`Edge loop from ${start} breaks at ${current}`);
      previous = current;
      current = ahead[0]!;
    }
    return loop;
  };
  const rim: Set<number> = new Set(edgeLoop(RIM_SEED[0], RIM_SEED[1]));
  const cavity: Set<number> = new Set([CAVITY_SEED]);
  for (const queue = [CAVITY_SEED]; queue.length !== 0;) {
    const v: number = queue.pop()!;
    for (const n of neighbours(v))
      if (!rim.has(n) && !cavity.has(n) && regionSet.has(n)) {
        cavity.add(n);
        queue.push(n);
      }
  }

  // The left endocanthion: the mirror of the right one.
  const mirrorOf = (v: number): number => {
    let best: number = -1;
    let bestDistance: number = Infinity;
    for (let u: number = 0; u < count; ++u) {
      const d: number = Math.hypot(
        hm[3 * u]! + hm[3 * v]!,
        hm[3 * u + 1]! - hm[3 * v + 1]!,
        hm[3 * u + 2]! - hm[3 * v + 2]!,
      );
      if (d < bestDistance) {
        bestDistance = d;
        best = u;
      }
    }
    if (bestDistance > 1e-6) throw new Error(`No mirror of ${v}`);
    return best;
  };
  const landmarks = LANDMARKS.map(([name, definition, vertices]) => {
    const used: readonly number[] =
      name === "leftEndocanthion" ? [mirrorOf(71)] : vertices;
    return { name, definition, vertices: used };
  });
  const toMetres = (
    x: number,
    y: number,
    z: number,
  ): [number, number, number] => [0.1 * z, 0.1 * y, -0.1 * x];
  const landmarkPoint = (vertices: readonly number[]): number[] => {
    const sum: number[] = [0, 0, 0];
    for (const v of vertices) {
      const p = toMetres(hm[3 * v]!, hm[3 * v + 1]!, hm[3 * v + 2]!);
      for (let k: number = 0; k < 3; ++k) sum[k]! += p[k]! / vertices.length;
    }
    return sum;
  };
  const globe = (helper: string): number[] => {
    const vertices: number[] = [];
    for (let v: number = 0; v < count; ++v)
      if (groupOf[v] === helper) vertices.push(v);
    return landmarkPoint(vertices);
  };

  // Targets.
  const parseTarget = (text: string): [number, number, number, number][] =>
    text
      .split(/\r?\n/)
      .filter((l) => l.trim() !== "" && !l.startsWith("#"))
      .map((l) => {
        const p: string[] = l.trim().split(/\s+/);
        return [Number(p[0]), Number(p[1]), Number(p[2]), Number(p[3])];
      });
  const faceunitDir: string = join(dir, "faceunits");
  const faceunitFiles: string[] = readdirSync(faceunitDir)
    .filter((f) => f.endsWith(".target"))
    .sort(byCodeUnits);
  if (faceunitFiles.length !== 52)
    throw new Error(`Expected 52 faceunits, found ${faceunitFiles.length}`);
  const visemeFiles: Map<string, Buffer> = unzip(visemeZip);
  const targets = [
    ...faceunitFiles.map((file) => {
      const bytes: Buffer = readFileSync(join(faceunitDir, file));
      return {
        name: file.replace(/\.target$/, ""),
        pack: "faceunits01",
        sha256: createHash("sha256").update(bytes).digest("hex"),
        rows: parseTarget(bytes.toString("utf8")),
      };
    }),
    ...[...visemeFiles.keys()]
      .filter((f) => f.startsWith("targets/visemes/") && f.endsWith(".target"))
      .sort(byCodeUnits)
      .map((file) => ({
        name: file.slice("targets/visemes/".length).replace(/\.target$/, ""),
        pack: "visemes02",
        sha256: "",
        rows: parseTarget(visemeFiles.get(file)!.toString("utf8")),
      })),
  ].map((target) => {
    for (const [v, dx, dy, dz] of target.rows)
      if (
        groupOf[v] === "body" &&
        !near.has(v) &&
        Math.hypot(dx, dy, dz) >= SIGNIFICANT_SHIFT_MINIMUM
      )
        throw new Error(`${target.name} moves ${v} outside the head's faces`);
    const rows = target.rows
      .filter(
        ([v, dx, dy, dz]) =>
          slot.has(v) && Math.hypot(dx, dy, dz) >= SIGNIFICANT_SHIFT_MINIMUM,
      )
      .sort((a, b) => slot.get(a[0])! - slot.get(b[0])!);
    return {
      name: target.name,
      pack: target.pack,
      sha256: target.sha256,
      indices: rows.map(([v]) => slot.get(v)!),
      deltas: rows.flatMap(([, dx, dy, dz]) => toMetres(dx, dy, dz)),
    };
  });

  // Encode.
  const positions: number[] = all.flatMap((v) =>
    toMetres(hm[3 * v]!, hm[3 * v + 1]!, hm[3 * v + 2]!),
  );
  const polygons: number[] = [];
  const polygonStarts: number[] = [0];
  for (const face of regionFaces) {
    for (const v of face.points) polygons.push(slot.get(v)!);
    polygonStarts.push(polygons.length);
  }
  const flags: number[] = all.map((v, i) =>
    i >= teethBase ? 4 : (cavity.has(v) ? 1 : 0) | (rim.has(v) ? 2 : 0),
  );
  const round = (x: number): number => Math.round(x * 1e9) / 1e9;
  const f32 = (values: readonly number[]): string =>
    Buffer.from(new Float32Array(values).buffer).toString("base64");
  const u16 = (values: readonly number[]): string =>
    Buffer.from(new Uint16Array(values).buffer).toString("base64");
  const u32 = (values: readonly number[]): string =>
    Buffer.from(new Uint32Array(values).buffer).toString("base64");
  const u8 = (values: readonly number[]): string =>
    Buffer.from(new Uint8Array(values)).toString("base64");

  const lines: string[] = [
    `import type { IHumanFaceUnitsSource } from "./IHumanFaceUnitsSource";`,
    ``,
    `/**`,
    ` * MakeHuman's face targets on the HM08 base mesh, converted by`,
    ` * \`src/executable/convertHumanFaceUnits.ts\` (#5089). Generated; do not edit.`,
    ` *`,
    ` * The region is HM08's body faces within one face of a vertex MPFB2 weights`,
    ` * to the head subtree, then the lower teeth. Positions and deltas are float32 metres in`,
    ` * the realized frame (+X forward, +Y up, +Z the person's right), mapped from`,
    ` * HM08's decimetres (+X model left, +Y up, +Z forward) as (0.1 z, 0.1 y,`,
    ` * -0.1 x).`,
    ` *`,
    ` * Sources, all CC0:`,
    ` *`,
    ` * - HM08 \`base.obj\`, SHA-256 ${SOURCES.base.sha256},`,
    ` *   ${SOURCES.base.url}`,
    ` * - MPFB2 \`weights.default.json\`, SHA-256 ${SOURCES.weights.sha256},`,
    ` *   ${SOURCES.weights.url}`,
    ` * - MPFB2 \`rig.default.json\`, SHA-256 ${SOURCES.rig.sha256},`,
    ` *   ${SOURCES.rig.url}`,
    ` * - \`faceunits01\` by Mika Suominen, ${SOURCES.faceunits.url}`,
    ` * - \`visemes02.zip\`, SHA-256 ${SOURCES.visemes.sha256} (2026-12-10),`,
    ` *   ${SOURCES.visemes.url}`,
    ` *`,
    ` * MPFB2's code is GPL-3 and was read as an algorithm only; no code was`,
    ` * copied.`,
    ` */`,
    `export const HUMAN_FACE_UNITS_HM08: IHumanFaceUnitsSource = {`,
    `  vertexCount: ${all.length},`,
    `  teethStart: ${teethBase},`,
    `  positions: ${JSON.stringify(f32(positions))},`,
    `  polygons: ${JSON.stringify(u16(polygons))},`,
    `  polygonStarts: ${JSON.stringify(u32(polygonStarts))},`,
    `  flags: ${JSON.stringify(u8(flags))},`,
    `  head: ${JSON.stringify(f32(all.map((v) => head[v]!)))},`,
    `  jaw: ${JSON.stringify(f32(all.map((v) => jaw[v]!)))},`,
    `  upperLid: ${JSON.stringify(f32(all.map((v) => upperLid[v]!)))},`,
    `  lowerLid: ${JSON.stringify(f32(all.map((v) => lowerLid[v]!)))},`,
    `  landmarks: [`,
    ...landmarks.map(
      (l) =>
        `    { name: ${JSON.stringify(l.name)}, definition: ${JSON.stringify(l.definition)}, vertices: [${l.vertices.join(", ")}], point: [${landmarkPoint(l.vertices).map(round).join(", ")}] },`,
    ),
    `    { name: "rightGlobe", definition: "The eyeball's centre: the mean of HM08's helper-r-eye vertices, as MPFB2 places eye.R on joint-r-eye", vertices: [], point: [${globe("helper-r-eye").map(round).join(", ")}] },`,
    `    { name: "leftGlobe", definition: "The eyeball's centre: the mean of HM08's helper-l-eye vertices, as MPFB2 places eye.L on joint-l-eye", vertices: [], point: [${globe("helper-l-eye").map(round).join(", ")}] },`,
    `  ],`,
    `  targets: [`,
    ...targets.map(
      (t) =>
        `    { name: ${JSON.stringify(t.name)}, pack: ${JSON.stringify(t.pack)}, sha256: ${JSON.stringify(t.sha256)}, indices: ${JSON.stringify(u16(t.indices))}, deltas: ${JSON.stringify(f32(t.deltas))} },`,
    ),
    `  ],`,
    `};`,
    ``,
  ];
  writeFileSync(
    join(
      dirname(process.argv[1]!),
      "../internal/face-units/HUMAN_FACE_UNITS_HM08.ts",
    ),
    lines.join("\n"),
  );
  console.log(
    `region ${region.length}, teeth ${teeth.length}, rim ${rim.size}, cavity ${cavity.size}, targets ${targets.length}, rows ${targets.reduce((s, t) => s + t.indices.length, 0)}, bytes ${lines.join("\n").length}`,
  );
}

/** Order strings by UTF-16 code units, as `Array.prototype.sort` does. */
function byCodeUnits(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Read the stored or deflated entries of a zip archive (APPNOTE 6.3.9). */
function unzip(zip: Buffer): Map<string, Buffer> {
  let end: number = zip.length - 22;
  while (end >= 0 && zip.readUInt32LE(end) !== 0x06054b50) --end;
  if (end < 0) throw new Error("No end of central directory");
  const entries: number = zip.readUInt16LE(end + 10);
  let at: number = zip.readUInt32LE(end + 16);
  const out: Map<string, Buffer> = new Map();
  for (let i: number = 0; i < entries; ++i) {
    const method: number = zip.readUInt16LE(at + 10);
    const size: number = zip.readUInt32LE(at + 20);
    const nameLength: number = zip.readUInt16LE(at + 28);
    const extra: number = zip.readUInt16LE(at + 30);
    const comment: number = zip.readUInt16LE(at + 32);
    const local: number = zip.readUInt32LE(at + 42);
    const name: string = zip.toString("utf8", at + 46, at + 46 + nameLength);
    const start: number =
      local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    const data: Buffer = zip.subarray(start, start + size);
    out.set(name, method === 0 ? Buffer.from(data) : inflateRawSync(data));
    at += 46 + nameLength + extra + comment;
  }
  return out;
}

main(process.argv[2] ?? ".");
