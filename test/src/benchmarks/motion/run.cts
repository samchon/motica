import type * as Archetypes from "@automovie/archetypes";
import type * as Engine from "@automovie/engine";
import type * as Gallery from "@automovie/gallery";
import type { IPlaygroundComposition } from "@automovie/gallery";
import type * as GalleryChecks from "@automovie/gallery/checks";
import type { checkSceneTakes } from "@automovie/gallery/checks";
import type * as GalleryCompute from "@automovie/gallery/compute";
import type {
  PlaygroundBodies,
  PlaygroundPerformance,
} from "@automovie/gallery/compute";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieError,
  IAutoMovieFormationDesign,
  IAutoMovieFormationSlotMotion,
  IAutoMovieHumanBindBone,
  IAutoMovieHumanBonePlacement,
  IAutoMovieHumanCanonicalBody,
  IAutoMovieHumanParameters,
  IAutoMovieHumanSkeleton,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanSegment,
  IAutoMoviePhysicalShape,
  IAutoMovieResolveContactEvents,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";
import type * as Motions from "@automovie/motions";
import type * as Render from "@automovie/render";
import type * as THREE from "three";

import type { StagedCrowdScenario } from "./StagedCrowdScenario";
import type { ICollisionSyncFrame } from "./ICollisionSyncFrame.cts";
import type { ownerCounters as IOwnerCounters } from "./ownerCounters.cts";
import type { presentation as IPresentationTools } from "./presentation.cts";

const assert: typeof import("node:assert/strict") = require(
  "node:assert/strict",
);
const { createHash }: typeof import("node:crypto") = require("node:crypto");
const fs: typeof import("node:fs") = require("node:fs");
const { Module, createRequire }: typeof import("node:module") = require(
  "node:module",
);
const os: typeof import("node:os") = require("node:os");
const path: typeof import("node:path") = require("node:path");
const { parseArgs }: typeof import("node:util") = require("node:util");

// Run from the repository root with PowerShell.
// pnpm --filter @automovie/test exec node (Join-Path $PWD 'test/src/benchmarks/motion/run.cts') --workload humans --actors '1,10,50,100,300' --seed 307
// Use --workload staged-crowd --actors '12,100,300' --density dense --browser for the animated formation.
// Use --workload collision-sync --actors '10,20' for the film host's persistent collision world per frame.
// The test workspace supplies esbuild. Sources retain their normal paths and
// the compiler keeps every output in memory.
const benchmarkRoot = path.resolve(__dirname, "../../../..");
const root = path.resolve(
  process.env.AUTOMOVIE_BENCHMARK_SOURCE_ROOT ?? benchmarkRoot,
);
const fromRoot = createRequire(path.join(root, "package.json"));
const fromRunner = createRequire(path.join(benchmarkRoot, "test/package.json"));
const bones: readonly AutoMovieHumanoidBone[] = [
  "hips",
  "head",
  "leftHand",
  "rightHand",
  "leftFoot",
  "rightFoot",
];
const origin = { x: 0, y: 0, z: 0 };
const fps = 60;

type SourceProbe = IOwnerCounters["source"];
type Density = Parameters<typeof StagedCrowdScenario.specifyStagedCrowd>[2];
type GroupMaterial = Parameters<typeof StagedCrowdScenario.specifyStagedCrowd>[3];
type Representation = Parameters<typeof StagedCrowdScenario.buildStagedCrowdPerformance>[1];
type View = "wide" | "moving";

interface ICompilableModule extends NodeJS.Module {
  _compile(code: string, filename: string): void;
}

interface IEsbuild {
  version: string;
  transformSync(content: string, options: { format: "cjs"; loader: "ts" | "tsx"; sourcefile: string; target: string }): { code: string };
  build(options: { absWorkingDir: string; entryPoints: string[]; bundle: boolean; platform: "browser"; target: string; write: false }): Promise<{ outputFiles: { text: string }[] }>;
}

interface ITiming {
  wallMs: number;
  cpuMs: number;
}

interface IFrameTiming extends ITiming {
  frames: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  heapUsedBeforeBytes: number;
  heapUsedAfterBytes: number;
}

interface IMeasured<Value> {
  value: Value;
  timing: ITiming;
}

interface ITestFixture {
  inputHash: string;
  run(): unknown;
}

interface IHumanSource {
  engine: typeof Engine;
  gallery: typeof Gallery;
  galleryCompute: typeof GalleryCompute;
  galleryChecks: typeof GalleryChecks | undefined;
  PlaygroundBodies: typeof PlaygroundBodies;
  PlaygroundPerformance: typeof PlaygroundPerformance;
}

interface IOfficeControlSource {
  engine: typeof Engine;
  motions: typeof Motions;
  PlaygroundBodies: typeof PlaygroundBodies;
}

interface IStagedSource {
  engine: typeof Engine;
  stagedCrowd: typeof StagedCrowdScenario;
  THREE: typeof THREE;
}

interface IFormationSource {
  engine: typeof Engine;
  render: typeof Render;
  archetypes: typeof Archetypes;
  THREE: typeof THREE;
}

type PolygonTrackDetailLevel = "full" | "body" | "distant";

type PolygonFixtureSkeleton = Pick<IAutoMovieHumanSkeleton.IOutput, "bones" | "posed">;

interface IInstancedPolygonTrackInput {
  readonly rate: number;
  readonly start: number;
  readonly frames: number;
  readonly duration?: number;
  readonly offsets: readonly number[];
  readonly order: readonly string[];
  readonly values: Float32Array;
}

interface IInstancedPolygonActor {
  readonly id: string;
  readonly geometryKey: string;
  readonly opening: PolygonFixtureSkeleton;
  readonly track: IInstancedPolygonTrackInput;
  readonly detailLevel?: PolygonTrackDetailLevel;
}

interface IInstancedTracksStats {
  readonly mode: "instanced" | "batched";
  readonly actors: number;
  readonly drawCalls: number;
  readonly pageCount: number;
  activePage: number;
  readonly bytesPerActorSecond: number;
  readonly totalTextureBytes: number;
  cpuPartWrites: number;
  pageSwaps: number;
}

interface IInstancedTracksHandle {
  readonly object: THREE.Group;
  readonly uniforms: { readonly automovieTrackTime: { value: number } };
  readonly stats: IInstancedTracksStats;
  update(seconds: number, sampleIndex?: number): void;
  dispose(): void;
}

interface IInstancedTracksApi {
  buildInstancedTracks(
    actors: readonly IInstancedPolygonActor[],
    options?: { readonly maxTextureSize?: number; readonly maxPageBytes?: number },
  ): IInstancedTracksHandle;
  selectTrackDetailLevel?(projectedPixels: number): PolygonTrackDetailLevel;
  filterTrackBones?<Bone extends string>(
    bones: readonly Bone[],
    level: PolygonTrackDetailLevel,
  ): { readonly bones: readonly Bone[]; readonly rateDivisor: number };
  evaluateTrackPose?(
    track: IInstancedPolygonTrackInput,
    seconds: number,
    sampleIndex?: number,
  ): {
    readonly root: {
      readonly position: readonly [number, number, number];
      readonly rotation: readonly [number, number, number, number];
      readonly compression: number;
    };
    readonly parts: readonly {
      readonly bone: string;
      readonly position: readonly [number, number, number];
      readonly rotation: readonly [number, number, number, number];
    }[];
  };
}

interface IInstancedTracksSource {
  engine: typeof Engine;
  render: typeof Render;
  createHumanPolygonFixture: () => PolygonFixtureSkeleton;
}

interface ICollisionSyncSource {
  render: typeof Render;
  THREE: typeof THREE;
  canonical: {
    prepare(
      params: IAutoMovieHumanParameters,
      options: IAutoMovieHumanCanonicalBody.IPrepareOptions,
    ): IAutoMovieHumanCanonicalBody.IBody;
    prepareDisplay(body: IAutoMovieHumanCanonicalBody.IBody): IAutoMovieHumanCanonicalBody.IDisplay;
    REFLECTION: readonly number[];
  };
  person: { params: IAutoMovieHumanParameters; mass: number };
  /** The persistent collision world's work since the last read, from the collision-sync probe. */
  collisionFrame: () => ICollisionSyncFrame;
}

interface IPackedDisplayTrack {
  readonly subject: string;
  readonly order: readonly AutoMovieHumanoidBone[];
  readonly frames: number;
  readonly offsets: readonly number[];
  readonly rate: number;
  readonly start: number;
  readonly values: Float64Array | Float32Array;
}

interface IPackedDisplayResult {
  readonly tracks: readonly IPackedDisplayTrack[];
  readonly bytes: number;
}

interface IPackedDisplaySource {
  engine: typeof Engine;
  motions: typeof Motions;
  prepareMotionBody: () => IAutoMovieMotionHumanBody;
  HumanPerformanceState?: new (input: {
    readonly seed: string;
    readonly performers: readonly IAutoMovieMotionHumanPerformer[];
    readonly composition: IAutoMovieMotionHumanPerformance.IInput["composition"];
  }) => { readonly end: number };
  preparePackedHumanDisplay?: (
    state: { readonly end: number },
    end: number,
    demand: {
      readonly people: readonly { readonly subject: string; readonly order: readonly AutoMovieHumanoidBone[] }[];
      readonly rate: number;
      readonly start: number;
      readonly frames: number;
      readonly offsets?: readonly number[];
      readonly precision?: "float64" | "float32";
    },
  ) => IPackedDisplayResult;
}

interface ICpuProfileCallFrame {
  functionName: string;
  url: string;
  lineNumber: number;
  columnNumber: number;
}

interface ICpuProfileNode {
  id: number;
  callFrame: ICpuProfileCallFrame;
  hitCount?: number;
}

interface ICpuProfile {
  nodes: ICpuProfileNode[];
  samples?: number[];
  timeDeltas?: number[];
}

interface ICpuHotspot {
  name: string;
  file: string;
  line: number;
  selfMs: number;
  selfPct: number;
  samples: number;
}

interface IBrowserOptions {
  density: Density;
  trace: boolean;
  onlyView?: View;
}

interface IWorkloadOptions {
  density: Density;
  groupMaterial: GroupMaterial;
  representation: Representation | "both";
  browser: boolean;
  trace: boolean;
  profile: boolean;
}

function loadSources(observe?: SourceProbe): (name: string) => unknown {
  const { transformSync }: IEsbuild = fromRunner("esbuild");
  const compile = (content: string, file: string): string => transformSync(
    content,
    {
      format: "cjs",
      loader: file.endsWith(".tsx") ? "tsx" : "ts",
      sourcefile: file,
      target: "node22",
    },
  ).code;
  const headVirtualRoots: readonly string[] = [
    path.join(benchmarkRoot, "test", "src", "benchmarks", "motion"),
    path.join(benchmarkRoot, "test", "src", "support"),
  ];
  const virtualGalleryEntry = path.join(root, "gallery", "src", "index.ts");
  const virtualGalleryEntries = new Map<string, string>([
    ["@automovie/gallery", virtualGalleryEntry],
    [
      "@automovie/gallery/compute",
      path.join(root, "gallery", "src", "compute.ts"),
    ],
    [
      "@automovie/gallery/checks",
      path.join(root, "gallery", "src", "checks.ts"),
    ],
  ]);
  const legacyGalleryModules: readonly (readonly string[])[] = [
    ["website", "src", "baked", "BakedTake.ts"],
    ["website", "src", "playground", "package", "PlaygroundBodies.ts"],
    ["website", "src", "playground", "package", "PlaygroundChain.ts"],
    ["website", "src", "playground", "package", "PlaygroundPerformance.ts"],
    ["website", "src", "scenes", "SCENE_FPS.ts"],
    ["website", "src", "scenes", "SceneTake.ts"],
    ["website", "src", "scenes", "data", "SCENES_COMBAT.ts"],
    ["website", "src", "takes", "package", "TakeCompute.ts"],
    ["website", "build", "checkSceneTakes.ts"],
    ["website", "build", "sceneChecks.ts"],
  ];
  const isWithin = (base: string, target: string): boolean => {
    const rel = path.relative(base, target);
    return rel === "" || (!rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel));
  };
  const resolveHeadFallback = (virtualTarget: string): string | undefined => {
    const rel = path.relative(root, virtualTarget);
    if (rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) return undefined;
    const candidateBase = path.join(benchmarkRoot, rel);
    if (!headVirtualRoots.some((dir) => isWithin(dir, candidateBase))) return undefined;
    for (const suffix of [
      "",
      ".ts",
      ".tsx",
      ".cts",
      `${path.sep}index.ts`,
      `${path.sep}index.tsx`,
    ]) {
      const candidate = candidateBase + suffix;
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile())
        return path.join(root, path.relative(benchmarkRoot, candidate));
    }
    return undefined;
  };
  if (root !== benchmarkRoot) {
    const moduleInternals = Module as typeof Module & {
      _resolveFilename(
        request: string,
        parent: NodeJS.Module | undefined,
        isMain: boolean,
        options?: unknown,
      ): string;
    };
    const originalResolve = moduleInternals._resolveFilename;
    moduleInternals._resolveFilename = (
      request: string,
      parent: NodeJS.Module | undefined,
      isMain: boolean,
      options?: unknown,
    ): string => {
      const galleryEntry = virtualGalleryEntries.get(request);
      if (galleryEntry !== undefined) {
        return fs.existsSync(galleryEntry) ? galleryEntry : virtualGalleryEntry;
      }
      try {
        return originalResolve.call(moduleInternals, request, parent, isMain, options);
      } catch (error: unknown) {
        if ((error as NodeJS.ErrnoException).code === "MODULE_NOT_FOUND") {
          if (request.startsWith("@automovie/")) {
            const pkgEntry = path.join(root, "packages", request.slice("@automovie/".length), "src", "index.ts");
            if (fs.existsSync(pkgEntry)) return pkgEntry;
          }
          if (request === "lz-string") {
            return createRequire(path.join(benchmarkRoot, "gallery/package.json")).resolve("lz-string");
          }
          if (request === "three") {
            return fromRunner.resolve("three");
          }
          if (
            parent?.filename !== undefined &&
            request.startsWith(".") &&
            isWithin(root, parent.filename)
          ) {
            const fallback = resolveHeadFallback(path.resolve(path.dirname(parent.filename), request));
            if (fallback !== undefined) return fallback;
          }
        }
        throw error;
      }
    };
  }
  for (const extension of [".ts", ".tsx"]) {
    const native = require.extensions[extension];
    require.extensions[extension] = (module: NodeJS.Module, file: string): void => {
      const relative = path.relative(root, file);
      if (
        relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative) ||
        relative.split(path.sep).includes("node_modules")
      ) {
        assert(native, `No installed TypeScript loader for ${file}`);
        return native(module, file);
      }
      let content: string;
      if (root !== benchmarkRoot && file === virtualGalleryEntry && !fs.existsSync(file)) {
        // Older baselines predate the root gallery package and keep these modules under website/.
        content = legacyGalleryModules
          .map((segments) => path.join(root, ...segments))
          .filter((candidate) => fs.existsSync(candidate))
          .map((candidate) => `export * from ${JSON.stringify(candidate)};`)
          .join("\n");
      } else {
        const sourceFile =
          root !== benchmarkRoot && !fs.existsSync(file)
            ? path.join(benchmarkRoot, relative)
            : file;
        content = fs.readFileSync(sourceFile, "utf8");
      }
      (module as ICompilableModule)._compile(
        compile(observe === undefined ? content : observe(relative, content), file),
        file,
      );
    };
  }
  // Both arms execute the head's benchmark fixture while relative and
  // workspace imports resolve from the selected revision.
  return (name: string): unknown => {
    const filename = path.join(root, "test/src/benchmarks/motion", name);
    if (root === benchmarkRoot) return fromRoot(filename);
    const content = fs.readFileSync(path.join(__dirname, name), "utf8");
    const module = new Module(filename) as ICompilableModule;
    module.filename = filename;
    module.paths = createRequire(filename).resolve.paths("three")!;
    module._compile(compile(content, filename), filename);
    return module.exports;
  };
}

function measure<Value>(run: () => Value): IMeasured<Value> {
  const before = performance.now();
  const cpu = process.cpuUsage();
  const value = run();
  const elapsed = performance.now() - before;
  const used = process.cpuUsage(cpu);
  return {
    value,
    timing: { wallMs: elapsed, cpuMs: (used.user + used.system) / 1000 },
  };
}

function print(stage: string, fields: object): void {
  console.log(JSON.stringify({ stage, ...fields }));
}

function normalizeProfileUrl(rawUrl: string): { file: string; bucket: string } {
  if (rawUrl === "") return { file: "(native)", bucket: "native" };
  let candidate = rawUrl;
  if (candidate.startsWith("file:///")) {
    candidate = decodeURIComponent(candidate.slice("file:///".length));
    if (process.platform !== "win32" && !candidate.startsWith("/")) candidate = `/${candidate}`;
  }
  const normalized = candidate.replaceAll("\\", "/");
  if (normalized.startsWith("node:")) return { file: normalized, bucket: "node:internal" };
  const roots = [
    root.replaceAll("\\", "/"),
    benchmarkRoot.replaceAll("\\", "/"),
  ];
  for (const base of roots) {
    const prefix = base.endsWith("/") ? base : `${base}/`;
    if (normalized.toLowerCase().startsWith(prefix.toLowerCase())) {
      const rel = normalized.slice(prefix.length);
      if (rel.startsWith("node_modules/")) return { file: rel, bucket: "node_modules" };
      const parts = rel.split("/");
      if ((parts[0] === "packages" || parts[0] === "gallery" || parts[0] === "test") && parts.length >= 2)
        return { file: rel, bucket: `${parts[0]}/${parts[1]}` };
      return { file: rel, bucket: parts[0] ?? "other" };
    }
  }
  if (normalized.includes("/node_modules/")) {
    const index = normalized.indexOf("/node_modules/");
    return { file: normalized.slice(index + 1), bucket: "node_modules" };
  }
  return { file: normalized, bucket: "other" };
}

function summarizeCpuProfile(workload: string, profile: ICpuProfile, timing: ITiming): void {
  const nodes = new Map<number, ICpuProfileNode>();
  for (const node of profile.nodes) nodes.set(node.id, node);
  const selfUs = new Map<number, number>();
  const selfSamples = new Map<number, number>();
  const samples = profile.samples ?? [];
  const deltas = profile.timeDeltas ?? [];
  for (let index = 0; index < samples.length; ++index) {
    const id = samples[index]!;
    const dt = deltas[index] ?? 0;
    selfUs.set(id, (selfUs.get(id) ?? 0) + dt);
    selfSamples.set(id, (selfSamples.get(id) ?? 0) + 1);
  }
  let totalUs = 0;
  let idleUs = 0;
  let gcUs = 0;
  let activeUs = 0;
  let activeSamples = 0;
  const bucketUs = new Map<string, number>();
  const hotspots: ICpuHotspot[] = [];
  for (const [id, us] of selfUs) {
    const node = nodes.get(id);
    if (node === undefined) continue;
    const sampleCount = selfSamples.get(id) ?? 0;
    totalUs += us;
    const fnName = node.callFrame.functionName || "(anonymous)";
    if (fnName === "(idle)" || fnName === "(root)") {
      idleUs += us;
      continue;
    }
    activeUs += us;
    activeSamples += sampleCount;
    if (fnName === "(garbage collector)") {
      gcUs += us;
      bucketUs.set("gc", (bucketUs.get("gc") ?? 0) + us);
      hotspots.push({
        name: fnName,
        file: "(v8)",
        line: 0,
        selfMs: Number((us / 1000).toFixed(3)),
        selfPct: 0,
        samples: sampleCount,
      });
      continue;
    }
    const { file, bucket } = normalizeProfileUrl(node.callFrame.url);
    bucketUs.set(bucket, (bucketUs.get(bucket) ?? 0) + us);
    hotspots.push({
      name: fnName,
      file,
      line: node.callFrame.lineNumber >= 0 ? node.callFrame.lineNumber + 1 : 0,
      selfMs: Number((us / 1000).toFixed(3)),
      selfPct: 0,
      samples: sampleCount,
    });
  }
  const denomUs = activeUs > 0 ? activeUs : 1;
  for (const spot of hotspots) spot.selfPct = Number(((spot.selfMs * 1000 * 100) / denomUs).toFixed(2));
  hotspots.sort((a, b) => b.selfMs - a.selfMs);
  const byPackage: Record<string, { selfMs: number; pct: number }> = {};
  for (const [bucket, us] of [...bucketUs.entries()].sort(
    (a, b) => b[1] - a[1],
  )) {
    byPackage[bucket] = {
      selfMs: Number((us / 1000).toFixed(3)),
      pct: Number(((us * 100) / denomUs).toFixed(2)),
    };
  }
  print("cpu-profile", {
    workload,
    wallMs: Number(timing.wallMs.toFixed(3)),
    cpuMs: Number(timing.cpuMs.toFixed(3)),
    totalSamples: samples.length,
    activeSamples,
    gcPct: Number(((gcUs * 100) / denomUs).toFixed(2)),
    idlePct: totalUs > 0 ? Number(((idleUs * 100) / totalUs).toFixed(2)) : 0,
    byPackage,
    hotFunctions: hotspots.slice(0, 20),
  });
}

async function withCpuProfile<Value>(workload: string, enabled: boolean, fn: () => Promise<Value>): Promise<Value> {
  if (!enabled) return fn();
  const inspector: typeof import("node:inspector/promises") = require(
    "node:inspector/promises",
  );
  const session = new inspector.Session();
  session.connect();
  await session.post("Profiler.enable");
  await session.post("Profiler.setSamplingInterval", { interval: 250 });
  await session.post("Profiler.start");
  const before = performance.now();
  const cpu = process.cpuUsage();
  try {
    return await fn();
  } finally {
    const used = process.cpuUsage(cpu);
    const timing: ITiming = {
      wallMs: performance.now() - before,
      cpuMs: (used.user + used.system) / 1000,
    };
    const stopped = await session.post(
      "Profiler.stop",
    ) as { profile: ICpuProfile };
    await session.post("Profiler.disable");
    session.disconnect();
    summarizeCpuProfile(workload, stopped.profile, timing);
  }
}

function hash(value: string | NodeJS.ArrayBufferView): string {
  return createHash("sha256").update(value).digest("hex");
}

function evidenceJson(value: unknown): string {
  return JSON.stringify(value, (_, item) => {
    if (item === undefined) return { $undefined: true };
    if (Object.is(item, -0)) return { $number: "-0" };
    if (typeof item === "number" && !Number.isFinite(item))
      return { $number: String(item) };
    return item;
  });
}

const testFixtures = {
  "selective-set-down": "selectiveSetDown",
  monkey: "monkeyTraverse",
};
type TestWorkload = keyof typeof testFixtures;

// Gallery scenes whose every take the head must accept.
const galleryScenes = {
  wardrobe: ["wardrobe-change"],
  dojo: ["dojo"],
  vehicles: ["a-bicycle-ride", "a-scooter-ride", "a-motorcycle-ride"],
};
type GalleryWorkload = keyof typeof galleryScenes;

function isTestWorkload(workload: string): workload is TestWorkload {
  return Object.hasOwn(testFixtures, workload);
}

function isGalleryWorkload(workload: string): workload is GalleryWorkload {
  return Object.hasOwn(galleryScenes, workload);
}

// Both arms run the head's workload against their own packages.
function loadTestFixture(workload: TestWorkload, benchmark: (name: string) => unknown): ITestFixture {
  const name = testFixtures[workload];
  const file = `workloads/${name}.ts`;
  return {
    inputHash: hash(
      fs.readFileSync(path.join(__dirname, file), "utf8").replaceAll(
        "\r\n",
        "\n",
      ),
    ),
    run: (benchmark(file) as Record<string, ITestFixture["run"]>)[name],
  };
}

async function measureTestFixture(workload: TestWorkload, { fixture, motions }: { fixture: ITestFixture; motions: typeof Motions }): Promise<void> {
  const methods = ["pose", "bones", "prop", "site", "segments"] as const;
  type Method = typeof methods[number];
  type Reader = (this: Motions.AutoMovieMotionHumanPerformance, ...args: unknown[]) => unknown;
  const prototype = motions.AutoMovieMotionHumanPerformance.prototype as unknown as Record<Method, Reader>;
  const originals = methods.map((method) => prototype[method]);
  const values = new Map(
    methods.map((method) => [
      method,
      { count: 0, digest: createHash("sha256") },
    ]),
  );
  const note = (method: Method, args: unknown, value: unknown): void => {
    const evidence = values.get(method)!;
    ++evidence.count;
    evidence.digest.update(evidenceJson([args, value]) + "\n");
  };
  function observedSegments(segments: readonly IAutoMovieMotionHumanSegment[]) {
    return segments.map((segment) => ({
      entryTime: segment.entryTime,
      // Preserve this observation slot when loading a comparison revision.
      start: "start" in segment ? segment.start : undefined,
      end: segment.end,
      offset: segment.offset,
      anchors: segment.anchors,
      endOfMotion: segment.motion.end,
      events: segment.motion.events,
      contacts: segment.motion.contacts,
    }));
  }
  for (const [index, method] of methods.entries()) {
    prototype[method] = function (...args: unknown[]): unknown {
      const value = originals[index].apply(this, args);
      if (method === "segments") {
        note(method, args, observedSegments(value as readonly IAutoMovieMotionHumanSegment[]));
        return value;
      }
      const sample = value as (...parameters: unknown[]) => unknown;
      return (...parameters: unknown[]): unknown => {
        const result = sample(...parameters);
        note(method, [args, parameters], result);
        return result;
      };
    };
  }
  const before = performance.now();
  const cpu = process.cpuUsage();
  let accepted = false;
  try {
    await fixture.run();
    accepted = true;
  } finally {
    const used = process.cpuUsage(cpu);
    const timing = {
      wallMs: performance.now() - before,
      cpuMs: (used.user + used.system) / 1000,
    };
    for (const [index, method] of methods.entries()) prototype[method] = originals[index];
    const observations = [...values].map(([method, { count, digest }]) => ({
      method,
      count,
      hash: digest.digest("hex"),
    }));
    print("result", {
      workload,
      inputHash: fixture.inputHash,
      accepted,
      fixture: timing,
      observations,
      outputHash: hash(evidenceJson(observations)),
      timingScope: "Maintained fixture, including body preparation, assertions, and observation hashing",
    });
  }
}

function frames(duration: number): number[] {
  const times = [];
  for (let index = 0; index / fps < duration; ++index) times.push(index / fps);
  times.push(duration);
  return times;
}

function measureFrames(read: (time: number) => void, times: readonly number[]): IFrameTiming {
  for (const time of times.slice(0, 12)) read(time);
  const frameWall = new Float64Array(times.length);
  const heapUsedBeforeBytes = process.memoryUsage().heapUsed;
  const { timing } = measure(() => {
    for (let index = 0; index < times.length; ++index) {
      const before = performance.now();
      read(times[index]);
      frameWall[index] = performance.now() - before;
    }
  });
  const heapUsedAfterBytes = process.memoryUsage().heapUsed;
  frameWall.sort();
  const percentile = (fraction: number): number =>
    frameWall[Math.ceil(frameWall.length * fraction) - 1];
  return {
    ...timing,
    frames: times.length,
    p50Ms: percentile(0.5),
    p95Ms: percentile(0.95),
    p99Ms: percentile(0.99),
    heapUsedBeforeBytes,
    heapUsedAfterBytes,
  };
}

function verifySeekOrder(read: (time: number) => string, duration: number, boundaries: readonly number[], seed: number, seededValue: typeof Engine.AutoMovieEngineMath.seededValue): string {
  const times = [...new Set([
    0, duration / 4, duration / 2, 3 * duration / 4, duration,
    ...boundaries.filter((time) => time > 0 && time < duration),
  ])].sort((a, b) => a - b);
  const expected = times.map(read);
  const shuffled = times.map((time, index) => ({
    time,
    index,
    order: seededValue(seed, index),
  }));
  shuffled.sort((a, b) => a.order - b.order);
  for (const { time, index } of shuffled) assert.equal(read(time), expected[index]);
  for (let index = times.length - 1; index >= 0; --index) {
    assert.equal(read(times[index]), expected[index]);
    assert.equal(read(times[index]), expected[index]);
  }
  return hash(JSON.stringify(expected));
}

function heroInput(count: number, seed: number): IPlaygroundComposition {
  return {
    version: 1,
    seed: String(seed),
    mutuals: [],
    performers: Array.from({ length: count }, (_, index) => {
      const x = 1.5 * (index % 20);
      const z = 4 * Math.floor(index / 20);
      return {
        subject: `walker-${index}`,
        body: index % 2 === 0 ? "f2" : "m1",
        x,
        z,
        yaw: 0,
        proficiency: "trained",
        actions: [{ name: "walk", params: { to: { x, y: 0, z: z + 1.25 } } }],
      };
    }),
  };
}

function measureComposition(
  composition: IPlaygroundComposition,
  workload: string,
  seed: number,
  source: IHumanSource,
  inputHash?: string,
): IAutoMovieResult<null, IAutoMovieError> {
  return measureHuman(
    composition,
    workload,
    seed,
    source,
    (): IAutoMovieResult<Motions.AutoMovieMotionHumanPerformance, IAutoMovieError, null> => {
      const result = source.PlaygroundPerformance.prepare(composition);
      return result.success
        ? { ...result, value: result.value.performance }
        : { ...result, value: null };
    },
    inputHash,
  );
}

function measureHuman(
  composition: Pick<IPlaygroundComposition, "objects"> & { performers: readonly Pick<IPlaygroundComposition["performers"][number], "subject" | "body">[] },
  workload: string,
  seed: number,
  { engine, PlaygroundBodies }: Pick<IHumanSource, "engine" | "PlaygroundBodies">,
  prepare: () => IAutoMovieResult<Motions.AutoMovieMotionHumanPerformance, IAutoMovieError, Motions.AutoMovieMotionHumanPerformance | null>,
  inputHash: string = hash(JSON.stringify(composition)),
): IAutoMovieResult<null, IAutoMovieError> {
  const count = composition.performers.length;
  print("start", { workload, count, inputHash });
  const bodies = new Set(composition.performers.map(({ body }) => body));
  const fixture = measure(() => {
    for (const body of bodies) PlaygroundBodies.get(body);
  });
  const cold = measure((): IAutoMovieResult<number, IAutoMovieError, null> => {
    const result: ReturnType<typeof prepare> = prepare();
    return result.success ? { ...result, value: result.value.end } : { ...result, value: null };
  });
  if (!cold.value.success) return cold.value;
  const warm = measure(prepare);
  if (!warm.value.success) return { ...warm.value, value: null };
  const warnings: readonly IAutoMovieError[] | undefined = warm.value.warnings?.length
    ? warm.value.warnings
    : undefined;
  const performance: Motions.AutoMovieMotionHumanPerformance = warm.value.value;
  assert.equal(performance.end, cold.value.value);
  const bind = measure(() =>
    composition.performers.map(({ subject }) =>
      performance.preparePerformer(subject).prepareBones(bones),
    ),
  );
  const times = frames(performance.end);
  const sample = measureFrames((time) => {
    for (const read of bind.value) read(time);
  }, times);
  const slots = bones.map((bone) => engine.AutoMovieEngineBoneIndex[bone]);
  const featured = workload === "contact" || workload === "office" || workload === "office-40";
  const subjects = featured
    ? composition.performers
    : composition.performers.slice(0, 1);
  const boundaries = subjects.flatMap(({ subject }) =>
    performance.segments(subject).flatMap(
      ({ entryTime, end, motion, offset }) => [
        entryTime,
        end,
        ...(featured ? motion.events.map(({ time }) => offset + time) : []),
      ],
    ),
  );
  const verify = measure(() =>
    verifySeekOrder(
      (time) =>
        hash(
          evidenceJson(
            bind.value.map((read) => {
              const pose = read(time);
              return slots.map((slot) => {
                assert(pose[slot], `Expected requested bone ${slot} at ${time}`);
                return pose[slot];
              });
            }),
          ),
        ),
      performance.end,
      boundaries,
      seed,
      engine.AutoMovieEngineMath.seededValue,
    ),
  );
  const contact = featured
    ? performance.frame({
        people: subjects.map(({ subject }) => ({
          subject,
          pose: true,
          posture: true,
          contacts: true,
        })),
        props: (composition.objects ?? []).map(({ subject }) => ({
          subject,
          frame: true,
          state: true,
        })),
      })
    : undefined;
  const fidelityHash = contact?.success === true
    ? verifySeekOrder(
        (time) => hash(evidenceJson(contact.value(time))),
        performance.end,
        boundaries,
        seed,
        engine.AutoMovieEngineMath.seededValue,
      )
    : undefined;
  print("result", {
    workload,
    count,
    inputHash,
    outputHash: verify.value,
    fidelityHash,
    fps,
    bones,
    duration: performance.end,
    fixture: fixture.timing,
    firstPrepare: cold.timing,
    repeatPrepare: warm.timing,
    bind: bind.timing,
    sample,
    verify: verify.timing,
    requestedActorReads: times.length * count,
    ...(warnings === undefined ? {} : { warnings }),
  });
  return { success: true, value: null, ...(warnings === undefined ? {} : { warnings }) };
}

/** Expose preparation findings and mark the workload as refused. */
function recordMeasurementRefusal(workload: string, result: IAutoMovieResult<null, IAutoMovieError>): void {
  if (result.success) return;
  print("refusal", { workload, errors: result.errors, warnings: result.warnings });
  process.exitCode = 1;
}

function measureOfficeControl(seed: number, source: IOfficeControlSource): void {
  const { motions, PlaygroundBodies } = source;
  const subject = "reader";
  const performers = [{ subject, body: "m1" }];
  const input = { seed: String(seed), performers, actions: 40, spanSeconds: 1 };
  function stand(context: IAutoMovieMotionHumanActionContext): ReturnType<typeof motions.AutoMovieMotionHumanAuthoring.prepareResult> {
    const clock: ReturnType<typeof motions.AutoMovieMotionHumanPhases.sequenceResult<"opening" | "middle">> =
      motions.AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "opening", length: 0.5, fixed: true, event: false },
          { name: "middle", length: 0.5, fixed: true, event: true },
        ],
      });
    if (!clock.success) return clock;
    const phases: typeof clock.value = clock.value;
    const { translation: position, rotation } = context.entry.pose.root!;
    const root = { position, rotation };
    const base: ReturnType<typeof motions.AutoMovieMotionHumanPose.root> = motions.AutoMovieMotionHumanPose.root(context, {
      phases,
      frame: "world",
      keys: [
        { time: "start", root },
        { time: "end", root },
      ],
    });
    const plan: ReturnType<typeof motions.AutoMovieMotionHumanAuthoring.prepareResult> =
      motions.AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base,
        parts: [],
      });
    return clock.warnings === undefined
      ? plan
      : { ...plan, warnings: [...clock.warnings, ...(plan.warnings ?? [])] };
  }
  const prepare = () => {
    let chain = motions.AutoMovieMotionHumanChain.subject(subject);
    for (let i = 0; i < input.actions; ++i) chain = chain.play({ name: "stand", template: stand, params: {} });
    return motions.AutoMovieMotionHumanPerformance.prepare({
      seed: input.seed,
      performers: [
        {
          subject,
          body: PlaygroundBodies.get("m1").body,
          at: origin,
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
      ],
      composition: chain.node,
    });
  };
  recordMeasurementRefusal("office-40", measureHuman(input, "office-40", seed, source, prepare));
}

function isInstanceMesh(child: THREE.Object3D): child is THREE.InstancedMesh {
  return "isInstancedMesh" in child && child.isInstancedMesh === true;
}

function measureFormation(count: number, seed: number, { engine, render, archetypes, THREE }: IFormationSource): void {
  const workload = "formations";
  const fixture = measure(() =>
    archetypes.AutoMovieArchetypeBox.create({ id: "crowd-proxy" }, seed),
  );
  const construction = fixture.value;
  if (!construction.success)
    throw new Error(`Crowd proxy construction failed: ${JSON.stringify(construction.errors)}`);
  const model = construction.value;
  assert(model !== null, "The admitted crowd proxy has no model");
  const files = Math.min(20, count);
  const design: IAutoMovieFormationDesign = {
    id: "crowd",
    model: model.id,
    count,
    layout: {
      kind: "line",
      files,
      ranks: Math.ceil(count / files),
      spacing: { lateral: 1, depth: 1 },
    },
    anchor: origin,
    facingDeg: 0,
    seed,
    capabilities: [],
    heroOverrides: [],
  };
  const before = { present: true, offset: origin, facingOffsetDeg: 0 };
  const slotMotions: IAutoMovieFormationSlotMotion[] = [
    {
      id: "step-aside",
      formation: design.id,
      slots: [Math.floor(count / 2)],
      start: 0,
      end: 1,
      from: before,
      to: { ...before, offset: { x: 1, y: 0, z: 0 } },
      easing: "linear",
    },
  ];
  const inputHash = hash(JSON.stringify({ model, design, slotMotions }));
  print("start", { workload, count, inputHash });
  const compile = measure(() =>
    engine.AutoMovieEnginePopulationRuntime.materializeCompiledFormation({
      formation: design,
      models: new Map([[model.id, model]]),
    }),
  );
  const formation = compile.value;
  const build = measure(() =>
    render.AutoMovieRenderFormation.buildInstancedFormation({
      formation,
      slotMotions,
      models: new Map(
        formation.lod.map(({ runtimeModel }) => [runtimeModel, model]),
      ),
    }),
  );
  const runtime = build.value;
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 200);
  camera.position.set(0, 30, 50);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const update = (time: number): void => runtime.update(camera, 1080, time);
  const duration = 3;
  try {
    const meshes = runtime.object.children.filter(isInstanceMesh);
    assert(meshes.length > 0, "Expected native instance batches");
    const sample = measureFrames(update, frames(duration));
    const verify = measure(() =>
      verifySeekOrder(
        (time) => {
          update(time);
          const { visible, culled, removed } = runtime.stats;
          assert.equal(visible.near + visible.far + culled + removed, count);
          const output = createHash("sha256");
          output.update(JSON.stringify(runtime.stats));
          for (const mesh of meshes) {
            const values = mesh.instanceMatrix.array;
            output.update(JSON.stringify([mesh.name, mesh.visible]));
            output.update(
              Buffer.from(values.buffer, values.byteOffset, values.byteLength),
            );
          }
          return output.digest("hex");
        },
        duration,
        [slotMotions[0].end],
        seed,
        engine.AutoMovieEngineMath.seededValue,
      ),
    );
    const versions = () => meshes.reduce(
      (sum, mesh) => sum + mesh.instanceMatrix.version,
      0,
    );
    update(2);
    const heldBefore = versions();
    update(2.25);
    const heldMatrixVersionChanges = versions() - heldBefore;
    print("result", {
      workload,
      count,
      inputHash,
      outputHash: verify.value,
      fps,
      duration,
      batches: meshes.length,
      drawCalls: meshes.length,
      visibleInstances: runtime.stats,
      model: "rigid proxy with one sparse slot cue",
      stages: "CPU updates, culling, and matrix writes",
      fixture: fixture.timing,
      compile: compile.timing,
      build: build.timing,
      sample,
      verify: verify.timing,
      heldMatrixVersionChanges,
    });
  } finally {
    runtime.dispose();
  }
}

function scalePolygonSkeleton(base: PolygonFixtureSkeleton, scale: number): PolygonFixtureSkeleton {
  if (scale === 1) return base;
  return {
    bones: base.bones.map(
      (bone): IAutoMovieHumanBindBone => ({
        bone: bone.bone,
        parent: bone.parent,
        position: [
          bone.position[0] * scale,
          bone.position[1] * scale,
          bone.position[2] * scale,
        ],
        radius: bone.radius * scale,
        tip: bone.tip === null
          ? null
          : [bone.tip[0] * scale, bone.tip[1] * scale, bone.tip[2] * scale],
      }),
    ),
    posed: base.posed.map(
      (placement): IAutoMovieHumanBonePlacement => ({
        bone: placement.bone,
        position: {
          x: placement.position.x * scale,
          y: placement.position.y * scale,
          z: placement.position.z * scale,
        },
        rotation: placement.rotation,
      }),
    ),
  };
}

function buildSyntheticActorTrack(
  opening: PolygonFixtureSkeleton,
  order: readonly string[],
  actorIndex: number,
  seed: number,
  rate: number,
  duration: number,
  seededValue: typeof Engine.AutoMovieEngineMath.seededValue,
): IInstancedPolygonTrackInput {
  const framesCount = Math.round(duration * rate) + 1;
  const rowsPerFrame = order.length + 1;
  const values = new Float32Array(framesCount * rowsPerFrame * 8);
  const restByBone = new Map(
    opening.posed.map((placement) => [placement.bone, placement]),
  );
  const phase = seededValue(seed, actorIndex) * Math.PI * 2;
  const baseX = 1.4 * (actorIndex % 20);
  const baseZ = 1.6 * Math.floor(actorIndex / 20);
  const yaw = (seededValue(seed + 1, actorIndex) - 0.5) * 0.4;
  for (let frame = 0; frame < framesCount; ++frame) {
    const time = Math.min(duration, frame / rate);
    const wave = Math.sin(time * 2.5 + phase);
    const halfAngle = wave * 0.14;
    const sq = Math.sin(halfAngle);
    const cq = Math.cos(halfAngle);
    const frameBase = frame * rowsPerFrame * 8;
    for (let row = 0; row < order.length; ++row) {
      const bone = order[row]!;
      const placement = restByBone.get(bone);
      const offset = frameBase + row * 8;
      values[offset] = placement?.position.x ?? 0;
      values[offset + 1] = placement?.position.y ?? 0;
      values[offset + 2] = placement?.position.z ?? 0;
      values[offset + 3] = 0;
      if (bone.includes("Arm") || bone.includes("Leg")) {
        const sign = bone.startsWith("left") ? 1 : -1;
        values[offset + 4] = 0;
        values[offset + 5] = 0;
        values[offset + 6] = sign * sq;
        values[offset + 7] = cq;
      } else {
        values[offset + 4] = placement?.rotation.x ?? 0;
        values[offset + 5] = placement?.rotation.y ?? 0;
        values[offset + 6] = placement?.rotation.z ?? 0;
        values[offset + 7] = placement?.rotation.w ?? 1;
      }
    }
    const rootOffset = frameBase + order.length * 8;
    const rootHalfYaw = (yaw + wave * 0.05) * 0.5;
    values[rootOffset] = baseX + Math.sin(time + phase) * 0.18;
    values[rootOffset + 1] = Math.abs(wave) * 0.03;
    values[rootOffset + 2] = baseZ + time * 0.45;
    values[rootOffset + 3] = 0;
    values[rootOffset + 4] = 0;
    values[rootOffset + 5] = Math.sin(rootHalfYaw);
    values[rootOffset + 6] = 0;
    values[rootOffset + 7] = Math.cos(rootHalfYaw);
  }
  return {
    rate,
    start: 0,
    frames: framesCount,
    duration,
    offsets: [0],
    order,
    values,
  };
}

function measureInstancedTracks(count: number, seed: number, source: IInstancedTracksSource): void {
  const workload = "instanced-tracks";
  const polygonNamespace = source.render.AutoMovieRenderHumanPolygon as unknown as Partial<IInstancedTracksApi>;
  const cohorts = ["uniform", "heterogeneous"] as const;
  if (typeof polygonNamespace.buildInstancedTracks !== "function") {
    for (const cohort of cohorts) {
      print("unsupported", {
        workload,
        count,
        representation: cohort,
        reason: "AutoMovieRenderHumanPolygon.buildInstancedTracks is unavailable in this revision",
      });
    }
    return;
  }
  const api = polygonNamespace as IInstancedTracksApi;
  const duration = 3;
  const fixture = measure(() => {
    const canonical = source.createHumanPolygonFixture();
    const probe = source.render.AutoMovieRenderHumanPolygon.build(canonical);
    const emittedOrder = [...probe.parts.keys()];
    probe.dispose();
    const variants: readonly { readonly key: string; readonly opening: PolygonFixtureSkeleton; readonly pixels: number }[] = [
      {
        key: "canonical-s",
        opening: scalePolygonSkeleton(canonical, 0.94),
        pixels: 180,
      },
      { key: "canonical-m", opening: canonical, pixels: 72 },
      {
        key: "canonical-l",
        opening: scalePolygonSkeleton(canonical, 1.07),
        pixels: 24,
      },
    ];
    return { canonical, emittedOrder, variants };
  });
  const { canonical, emittedOrder, variants } = fixture.value;
  for (const cohort of cohorts) {
    const inputHash = hash(
      JSON.stringify({
        workload,
        count,
        cohort,
        seed,
        duration,
        fps,
        emittedOrder,
        variantKeys: cohort === "uniform"
          ? ["canonical"]
          : variants.map((v) => v.key),
      }),
    );
    print("start", { workload, count, representation: cohort, inputHash });
    const prepareTracks = measure(() => {
      const actors: IInstancedPolygonActor[] = [];
      for (let index = 0; index < count; ++index) {
        if (cohort === "uniform") {
          const track = buildSyntheticActorTrack(
            canonical,
            emittedOrder,
            index,
            seed,
            fps,
            duration,
            source.engine.AutoMovieEngineMath.seededValue,
          );
          actors.push({
            id: `actor-${index}`,
            geometryKey: "canonical",
            opening: canonical,
            track,
            detailLevel: "full",
          });
        } else {
          const variant = variants[index % variants.length]!;
          const detailLevel: PolygonTrackDetailLevel = api.selectTrackDetailLevel !== undefined
            ? api.selectTrackDetailLevel(variant.pixels)
            : index % 3 === 0
              ? "full"
              : index % 3 === 1
                ? "body"
                : "distant";
          const filtered = api.filterTrackBones !== undefined
            ? api.filterTrackBones(emittedOrder, detailLevel)
            : { bones: emittedOrder, rateDivisor: 1 };
          const rate = Math.max(1, Math.round(fps / filtered.rateDivisor));
          const track = buildSyntheticActorTrack(
            variant.opening,
            filtered.bones,
            index,
            seed,
            rate,
            duration,
            source.engine.AutoMovieEngineMath.seededValue,
          );
          actors.push({
            id: `actor-${index}`,
            geometryKey: variant.key,
            opening: variant.opening,
            track,
            detailLevel,
          });
        }
      }
      return actors;
    });
    const actors = prepareTracks.value;
    const build = measure(() => api.buildInstancedTracks(actors));
    const handle = build.value;
    try {
      const expectedMode = cohort === "uniform" ? "instanced" : "batched";
      assert.equal(handle.stats.mode, expectedMode);
      assert.equal(handle.stats.drawCalls, 1);
      assert.equal(handle.stats.actors, count);
      const sample = measureFrames(
        (time) => handle.update(time),
        frames(duration),
      );
      assert.equal(handle.stats.cpuPartWrites, 0);
      const sampleActors = actors.length > 1
        ? [actors[0]!, actors[actors.length - 1]!]
        : [actors[0]!];
      const evaluatePose = api.evaluateTrackPose;
      const verify = measure(() =>
        verifySeekOrder(
          (time) => {
            handle.update(time);
            const evaluated = evaluatePose !== undefined
              ? sampleActors.map((actor) => evaluatePose(actor.track, time, 0))
              : [];
            return hash(
              evidenceJson({
                trackTime: handle.uniforms.automovieTrackTime.value,
                activePage: handle.stats.activePage,
                drawCalls: handle.stats.drawCalls,
                cpuPartWrites: handle.stats.cpuPartWrites,
                evaluated,
              }),
            );
          },
          duration,
          [0.5, 1.5, 2.5],
          seed,
          source.engine.AutoMovieEngineMath.seededValue,
        ),
      );
      print("result", {
        workload,
        count,
        representation: cohort,
        mode: handle.stats.mode,
        inputHash,
        outputHash: verify.value,
        fps,
        duration,
        drawCalls: handle.stats.drawCalls,
        pageCount: handle.stats.pageCount,
        pageSwaps: handle.stats.pageSwaps,
        cpuPartWrites: handle.stats.cpuPartWrites,
        totalTextureBytes: handle.stats.totalTextureBytes,
        bytesPerActorSecond: handle.stats.bytesPerActorSecond,
        fixture: fixture.timing,
        prepareTracks: prepareTracks.timing,
        build: build.timing,
        sample,
        verify: verify.timing,
      });
    } finally {
      handle.dispose();
    }
  }
}

const PACKED_BODY_BONES: readonly AutoMovieHumanoidBone[] = [
  "hips",
  "spine",
  "chest",
  "neck",
  "head",
  "leftUpperArm",
  "leftLowerArm",
  "leftHand",
  "rightUpperArm",
  "rightLowerArm",
  "rightHand",
  "leftUpperLeg",
  "leftLowerLeg",
  "leftFoot",
  "rightUpperLeg",
  "rightLowerLeg",
  "rightFoot",
];

function measurePackedDisplay(count: number, seed: number, source: IPackedDisplaySource): void {
  const workload = "packed-display";
  const modes = [
    { name: "full-f32", precision: "float32" as const, useFull: true },
    { name: "body-f32", precision: "float32" as const, useFull: false },
  ];
  if (source.HumanPerformanceState === undefined || source.preparePackedHumanDisplay === undefined) {
    for (const mode of modes) {
      print("unsupported", {
        workload,
        count,
        representation: mode.name,
        reason: "preparePackedHumanDisplay is unavailable in this revision",
      });
    }
    return;
  }
  const PerformanceState = source.HumanPerformanceState;
  const packDisplay = source.preparePackedHumanDisplay;
  const { motions, engine } = source;
  const duration = 2;
  const fixture = measure(() => source.prepareMotionBody());
  const body = fixture.value;
  const fullBones = Object.keys(
    engine.AutoMovieEngineBoneIndex,
  ) as AutoMovieHumanoidBone[];
  function slideTemplate(context: IAutoMovieMotionHumanActionContext): ReturnType<typeof motions.AutoMovieMotionHumanAuthoring.prepareResult> {
    const clock: ReturnType<typeof motions.AutoMovieMotionHumanPhases.sequenceResult<"move">> =
      motions.AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [{ name: "move", length: duration, fixed: true, event: false }],
      });
    if (!clock.success) return clock;
    const phases: typeof clock.value = clock.value;
    const { translation: startPos, rotation } = context.entry.pose.root!;
    const endPos = { x: startPos.x + 1.2, y: startPos.y, z: startPos.z + 0.6 };
    const base: ReturnType<typeof motions.AutoMovieMotionHumanPose.root> = motions.AutoMovieMotionHumanPose.root(context, {
      phases,
      frame: "world",
      keys: [
        { time: "start", root: { position: startPos, rotation } },
        { time: "end", root: { position: endPos, rotation } },
      ],
    });
    const plan: ReturnType<typeof motions.AutoMovieMotionHumanAuthoring.prepareResult> =
      motions.AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base,
        parts: [],
      });
    return clock.warnings === undefined
      ? plan
      : { ...plan, warnings: [...clock.warnings, ...(plan.warnings ?? [])] };
  }
  function standTemplate(context: IAutoMovieMotionHumanActionContext): ReturnType<typeof motions.AutoMovieMotionHumanAuthoring.prepareResult> {
    const clock: ReturnType<typeof motions.AutoMovieMotionHumanPhases.sequenceResult<"held">> =
      motions.AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [{ name: "held", length: duration, fixed: true, event: false }],
      });
    if (!clock.success) return clock;
    const phases: typeof clock.value = clock.value;
    const { translation: position, rotation } = context.entry.pose.root!;
    const root = { position, rotation };
    const base: ReturnType<typeof motions.AutoMovieMotionHumanPose.root> = motions.AutoMovieMotionHumanPose.root(context, {
      phases,
      frame: "world",
      keys: [
        { time: "start", root },
        { time: "end", root },
      ],
    });
    const plan: ReturnType<typeof motions.AutoMovieMotionHumanAuthoring.prepareResult> =
      motions.AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base,
        parts: [],
      });
    return clock.warnings === undefined
      ? plan
      : { ...plan, warnings: [...clock.warnings, ...(plan.warnings ?? [])] };
  }
  const performers = Array.from({ length: count }, (_, index) => ({
    subject: `actor-${index}`,
    body,
    at: { x: 1.5 * (index % 20), y: 0, z: 2 * Math.floor(index / 20) },
    yaw: 0,
    proficiency: { type: "level" as const, level: "trained" as const },
  }));
  const parts = performers.map((performer, index) =>
    motions.AutoMovieMotionHumanChain.subject(performer.subject).play({
      name: index % 2 === 0 ? "slide" : "stand",
      template: index % 2 === 0 ? slideTemplate : standTemplate,
      params: {},
    }).node,
  );
  const prepareState = measure(
    () => new PerformanceState({
      seed: String(seed),
      performers,
      composition: { type: "parallel", parts },
    }),
  );
  const state = prepareState.value;
  const frameCount = Math.round(duration * fps) + 1;
  const times = frames(duration);
  for (const mode of modes) {
    const order = mode.useFull ? fullBones : PACKED_BODY_BONES;
    const inputHash = hash(
      JSON.stringify({
        workload,
        count,
        representation: mode.name,
        seed,
        duration,
        fps,
        bones: order.length,
        precision: mode.precision,
      }),
    );
    print("start", { workload, count, representation: mode.name, inputHash });
    const build = measure(() =>
      packDisplay(state, state.end, {
        people: performers.map(({ subject }) => ({ subject, order })),
        rate: fps,
        start: 0,
        frames: frameCount,
        offsets: [0],
        precision: mode.precision,
      }),
    );
    const packed = build.value;
    assert.equal(packed.tracks.length, count);
    const rowsPerFrame = order.length + 1;
    const stride = rowsPerFrame * 8;
    let sink = 0;
    const sample = measureFrames((time) => {
      const frameIndex = Math.min(
        frameCount - 1,
        Math.max(0, Math.round(time * fps)),
      );
      const baseOffset = frameIndex * stride;
      for (let actor = 0; actor < packed.tracks.length; ++actor) {
        const values = packed.tracks[actor]!.values;
        sink += values[baseOffset]! + values[baseOffset + rowsPerFrame * 8 - 8]!;
      }
    }, times);
    assert(Number.isFinite(sink), "Expected finite packed display samples");
    const sampleTracks = packed.tracks.length > 1
      ? [packed.tracks[0]!, packed.tracks[packed.tracks.length - 1]!]
      : [packed.tracks[0]!];
    const verify = measure(() =>
      verifySeekOrder(
        (time) => {
          const frameIndex = Math.min(
            frameCount - 1,
            Math.max(0, Math.round(time * fps)),
          );
          const baseOffset = frameIndex * stride;
          return hash(
            evidenceJson(
              sampleTracks.map((track) => [
                track.values[baseOffset],
                track.values[baseOffset + 1],
                track.values[baseOffset + 2],
                track.values[baseOffset + stride - 8],
                track.values[baseOffset + stride - 7],
                track.values[baseOffset + stride - 6],
              ]),
            ),
          );
        },
        duration,
        [0.5, 1.0, 1.5],
        seed,
        engine.AutoMovieEngineMath.seededValue,
      ),
    );
    print("result", {
      workload,
      count,
      representation: mode.name,
      inputHash,
      outputHash: verify.value,
      fps,
      duration,
      bones: order.length,
      totalTextureBytes: packed.bytes,
      bytesPerActorSecond: packed.bytes / (count * duration),
      fixture: fixture.timing,
      firstPrepare: prepareState.timing,
      build: build.timing,
      sample,
      verify: verify.timing,
    });
  }
}

function measureStrikeContacts(count: number, seed: number, engine: typeof Engine): void {
  const workload = "strike-contacts";
  const modes = [
    {
      name: "sparse",
      spacing: 6.0,
      duoSeparation: 0.75,
      swing: 0.75,
      jitter: 0,
    },
    {
      name: "dense",
      spacing: 0.85,
      duoSeparation: 0,
      swing: 0.75,
      jitter: 0.08,
    },
  ] as const;
  const duration = 1;
  const step = 1 / fps;
  const bodyRadius = 0.25;
  const weaponRadius = 0.08;
  for (const mode of modes) {
    const inputHash = hash(
      JSON.stringify({
        workload,
        count,
        representation: mode.name,
        seed,
        duration,
        step,
      }),
    );
    print("start", { workload, count, representation: mode.name, inputHash });
    const fixture = measure(() => {
      const pairCount = Math.max(1, Math.ceil(count / 2));
      const cols = Math.max(
        2,
        Math.ceil(Math.sqrt(mode.duoSeparation > 0 ? pairCount : count)),
      );
      const bodies: IAutoMovieResolveContactEvents.IBody[] = [];
      const weapons: IAutoMovieResolveContactEvents.IWeapon[] = [];
      for (let index = 0; index < count; ++index) {
        let bx: number;
        let bz: number;
        if (mode.duoSeparation > 0) {
          const pair = Math.floor(index / 2);
          const side = index % 2;
          const col = pair % cols;
          const row = Math.floor(pair / cols);
          bx = col * mode.spacing + side * mode.duoSeparation;
          bz = row * mode.spacing;
        } else {
          const col = index % cols;
          const row = Math.floor(index / cols);
          const jitterX = (engine.AutoMovieEngineMath.seededValue(seed, index * 2) - 0.5) * mode.jitter;
          const jitterZ = (engine.AutoMovieEngineMath.seededValue(seed, index * 2 + 1) - 0.5) * mode.jitter;
          bx = col * mode.spacing + jitterX;
          bz = row * mode.spacing + jitterZ;
        }
        const by = 1.0;
        const id = `fighter-${index}`;
        const bodyBounds: IAutoMovieResolveContactEvents.IBounds = {
          min: { x: bx - bodyRadius, y: by - bodyRadius, z: bz - bodyRadius },
          max: { x: bx + bodyRadius, y: by + bodyRadius, z: bz + bodyRadius },
        };
        bodies.push({
          id,
          distance: (point: IAutoMovieVector3): number => {
            const dx = point.x - bx;
            const dy = point.y - by;
            const dz = point.z - bz;
            return Math.hypot(dx, dy, dz) - bodyRadius;
          },
          speed: () => () => 0,
          bounds: () => bodyBounds,
        });
        const dir = index % 2 === 0 ? 1 : -1;
        const startX = bx + dir * (bodyRadius + weaponRadius + 0.05);
        const endX = startX + dir * mode.swing;
        const weaponSpeed = Math.abs(endX - startX) / duration;
        weapons.push({
          id: `fist-${index}`,
          owner: id,
          radius: weaponRadius,
          start: 0,
          end: duration,
          position: (t: number): IAutoMovieVector3 => {
            const u = Math.max(0, Math.min(1, t / duration));
            return { x: startX + (endX - startX) * u, y: by, z: bz };
          },
          speed: () => () => weaponSpeed,
          bounds: (from: number, to: number): IAutoMovieResolveContactEvents.IBounds => {
            const u0 = Math.max(0, Math.min(1, from / duration));
            const u1 = Math.max(0, Math.min(1, to / duration));
            const x0 = startX + (endX - startX) * u0;
            const x1 = startX + (endX - startX) * u1;
            return {
              min: {
                x: Math.min(x0, x1) - weaponRadius,
                y: by - weaponRadius,
                z: bz - weaponRadius,
              },
              max: {
                x: Math.max(x0, x1) + weaponRadius,
                y: by + weaponRadius,
                z: bz + weaponRadius,
              },
            };
          },
        });
      }
      return { bodies, weapons };
    });
    const build = measure(() =>
      engine.AutoMovieEngineCompositionContact.prepareResolveEvents({
        weapons: fixture.value.weapons,
        bodies: fixture.value.bodies,
        step,
      }),
    );
    const resolve = build.value;
    const cold = measure(() => resolve(0, duration));
    const warm = measure(() => resolve(0, duration));
    assert.deepEqual(warm.value, cold.value);
    // Island-independent scanning solves each island's grid from 0 while a
    // monolithic scan shifts later islands' grid starts after an earlier hit;
    // both satisfy bracketedRoot's 1e-9 s tolerance, so quantize to 10 us for
    // cross-arm parity while keeping cold/warm bit-identical above.
    const outputHash = hash(
      evidenceJson(
        warm.value.map(({ weapon, against, time }) => ({
          weapon,
          against,
          time10us: Math.round(time * 1e5),
        })),
      ),
    );
    print("result", {
      workload,
      count,
      representation: mode.name,
      inputHash,
      outputHash,
      fps,
      duration,
      events: warm.value.length,
      fixture: fixture.timing,
      build: build.timing,
      firstPrepare: cold.timing,
      repeatPrepare: warm.timing,
      verify: warm.timing,
    });
  }
}

/**
 * Time the persistent collision world of a film subject's capture inspection.
 *
 * `count` polygon men, each built with the body's contact profile so its
 * jointed body is bound, stand 2 m apart beside a clone of each mirrored below
 * the floor as its reflection. Every actor and its reflection sway 0.3 m along
 * x on their own phase, so every proxy moves on every frame. The film subject
 * inspects each placed frame in `capture` mode with no `inspectionLayers`,
 * the persistent-world path of the film host's inspection (#4981).
 */
async function measureCollisionSync(count: number, seed: number, source: ICollisionSyncSource): Promise<void> {
  const workload = "collision-sync";
  const frameCount = 40;
  const filmFps = 30;
  const spacing = 2;
  const swing = 0.3;
  const inputHash = hash(
    JSON.stringify({ workload, count, seed, frameCount, filmFps, spacing, swing, person: source.person }),
  );
  print("start", { workload, count, inputHash });
  const { THREE, render, canonical } = source;
  const body = canonical.prepare(source.person.params, { mass: source.person.mass, id: "m-average" });
  const display = canonical.prepareDisplay(body);
  const rest = display.bones.map((bone: IAutoMovieHumanBindBone): IAutoMovieHumanBonePlacement => ({
    bone: bone.bone,
    position: { x: bone.position[0], y: bone.position[1], z: bone.position[2] },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
  }));
  const columns = Math.ceil(Math.sqrt(count));
  const duration = (frameCount - 1) / filmFps;
  // Golden-ratio phases offset by the seed, so neighbours never sway together.
  const phases = Array.from(
    { length: count },
    (_, index: number): number => 2 * Math.PI * (((index + 1) * 0.6180339887498949 + seed / 0x100000000) % 1),
  );
  const film: Render.IAutoMovieRenderFilm = {
    durationSeconds: duration,
    fps: filmFps,
    create: async (): Promise<Render.IAutoMovieRenderFilmProduction> => {
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 200);
      camera.position.set(0, 1.5, columns * spacing + 4);
      camera.lookAt(0, 1, 0);
      const drawings: Render.AutoMovieRenderHumanPolygon.IDrawing[] = [];
      const placed: { actor: THREE.Object3D; reflection: THREE.Object3D; x: number; z: number; phase: number }[] = [];
      for (let index = 0; index < count; ++index) {
        const drawing = render.AutoMovieRenderHumanPolygon.build({ bones: display.bones, posed: rest }, { profile: body.profile });
        drawings.push(drawing);
        const figure = new THREE.Group();
        figure.matrixAutoUpdate = false;
        figure.matrix.fromArray([...canonical.REFLECTION]);
        figure.add(drawing.object);
        const actor = new THREE.Group();
        actor.name = `actor-${index}`;
        actor.add(figure);
        const reflection = new THREE.Group();
        reflection.name = `reflection-${index}`;
        reflection.scale.set(1, -1, 1);
        reflection.add(figure.clone());
        scene.add(actor, reflection);
        placed.push({
          actor,
          reflection,
          x: ((index % columns) - (columns - 1) / 2) * spacing,
          z: (Math.floor(index / columns) - (columns - 1) / 2) * spacing,
          phase: phases[index]!,
        });
      }
      return {
        scene,
        camera,
        seek: (seconds: number): void => {
          for (const { actor, reflection, x, z, phase } of placed) {
            const sway = x + swing * Math.sin((2 * Math.PI * seconds) / duration + phase);
            actor.position.set(sway, 0, z);
            reflection.position.set(sway, 0, z);
          }
          scene.updateMatrixWorld(true);
        },
        dispose: (): void => {
          for (const drawing of drawings) drawing.dispose();
          scene.clear();
        },
      };
    },
  };
  const mounted = await render.AutoMovieRenderFilm.subject(workload, film).create();
  try {
    const inspect = mounted.inspectPlaced;
    assert(inspect !== undefined, "The film subject inspects its placed scene");
    source.collisionFrame();
    const rows: (ICollisionSyncFrame & { inspectMs: number })[] = [];
    for (let frame = 0; frame < frameCount; ++frame) {
      const seconds = frame / filmFps;
      await mounted.seek(seconds);
      const before = performance.now();
      const diagnostics = inspect({
        time: { filmTime: seconds, outputFrame: frame },
        scene: mounted.scene,
        camera: mounted.camera,
        width: mounted.width,
        height: mounted.height,
        mode: "capture",
      });
      const inspectMs = performance.now() - before;
      const world = source.collisionFrame();
      assert.equal(world.observes, 1, `frame ${frame} reads the persistent world once`);
      rows.push({ ...world, inspectMs });
      print("frame", { workload, count, frame, inspectMs, ...world, findings: diagnostics.findings.length });
    }
    // The first frame builds the world cold; the incremental path is the rest.
    const incremental = rows.slice(1);
    const percentile = (values: number[], fraction: number): number => {
      const sorted = [...values].sort((a, b) => a - b);
      return sorted[Math.ceil(sorted.length * fraction) - 1]!;
    };
    const summary = (pick: (row: ICollisionSyncFrame & { inspectMs: number }) => number) => {
      const values = incremental.map(pick);
      return { p50: percentile(values, 0.5), p95: percentile(values, 0.95), max: Math.max(...values) };
    };
    print("result", {
      workload,
      count,
      inputHash,
      frames: rows.length,
      coldCreateMs: rows[0]!.createMs,
      rebuilds: incremental.reduce((sum, row) => sum + row.creates, 0),
      syncMs: summary((row) => row.syncMs),
      observeMs: summary((row) => row.observeMs),
      inspectMs: summary((row) => row.inspectMs),
      dirtyProxies: summary((row) => row.dirtyProxies),
      livePairs: summary((row) => row.livePairs),
      proxies: rows[rows.length - 1]!.proxies,
    });
  } finally {
    mounted.dispose();
  }
}

function measureXpbdSettle(count: number, seed: number, engine: typeof Engine): void {
  const workload = "xpbd-settle";
  const settleSteps = 120;
  const wakeSteps = 60;
  const totalSteps = settleSteps + wakeSteps;
  const half = 0.2;
  const inputHash = hash(
    JSON.stringify({ workload, count, seed, settleSteps, wakeSteps, half, fps }),
  );
  print("start", { workload, count, inputHash });
  const identity = { x: 0, y: 0, z: 0, w: 1 };
  const makeBox = (halfExtents: IAutoMovieVector3): IAutoMoviePhysicalShape => ({
    id: "box",
    material: "solid",
    kind: "box",
    halfExtents,
    transform: { position: origin, rotation: identity },
  });
  const fixture = measure(() => {
    const world = new engine.AutoMovieEngineXpbdWorld({ x: 0, y: -9.81, z: 0 });
    world.timestep = 1 / fps;
    const floor = world.createBody(false, {
      position: { x: 0, y: -0.5, z: 0 },
      rotation: identity,
    });
    world.createCollider(
      floor,
      makeBox({ x: 30, y: 0.5, z: 30 }),
      0.7,
      0.0,
      false,
    );
    const stacksPerSide = Math.max(1, Math.ceil(Math.sqrt(count / 3)));
    const moment = (2 * half) ** 2 / 6;
    const bodies: Engine.AutoMovieEngineXpbdBody[] = [];
    for (let index = 0; index < count; ++index) {
      const layer = Math.floor(index / (stacksPerSide * stacksPerSide));
      const inLayer = index % (stacksPerSide * stacksPerSide);
      const col = inLayer % stacksPerSide;
      const row = Math.floor(inLayer / stacksPerSide);
      const jitter = (engine.AutoMovieEngineMath.seededValue(seed, index) - 0.5) * 0.01;
      const body = world.createBody(true, {
        position: {
          x: col * (half * 2.5) + jitter,
          y: half + 0.02 + layer * (half * 2.05),
          z: row * (half * 2.5) - jitter,
        },
        rotation: identity,
      });
      body.setMass(1, origin, { x: moment, y: moment, z: moment }, identity);
      world.createCollider(
        body,
        makeBox({ x: half, y: half, z: half }),
        0.7,
        0.0,
        false,
      );
      bodies.push(body);
    }
    return { world, bodies };
  });
  const build = measure(() => fixture.value.world.prepareStep());
  const stepWorld = build.value;
  const stepTimes = Array.from({ length: totalSteps }, (_, index) => index);
  const frameWall = new Float64Array(totalSteps);
  const heapUsedBeforeBytes = process.memoryUsage().heapUsed;
  const settle = measure(() => {
    for (let index = 0; index < settleSteps; ++index) {
      const before = performance.now();
      stepWorld();
      frameWall[index] = performance.now() - before;
    }
  });
  const topBody = fixture.value.bodies[fixture.value.bodies.length - 1]!;
  topBody.velocity = { x: 2.5, y: 0.5, z: -1.5 };
  const wake = measure(() => {
    for (let index = settleSteps; index < totalSteps; ++index) {
      const before = performance.now();
      stepWorld();
      frameWall[index] = performance.now() - before;
    }
  });
  const heapUsedAfterBytes = process.memoryUsage().heapUsed;
  frameWall.sort();
  const percentile = (fraction: number): number => frameWall[Math.ceil(frameWall.length * fraction) - 1]!;
  const sample: IFrameTiming = {
    wallMs: settle.timing.wallMs + wake.timing.wallMs,
    cpuMs: settle.timing.cpuMs + wake.timing.cpuMs,
    frames: stepTimes.length,
    p50Ms: percentile(0.5),
    p95Ms: percentile(0.95),
    p99Ms: percentile(0.99),
    heapUsedBeforeBytes,
    heapUsedAfterBytes,
  };
  const verify = measure(() =>
    hash(
      evidenceJson(
        fixture.value.bodies.map((body) => ({
          center: body.center,
          orientation: body.orientation,
        })),
      ),
    ),
  );
  print("result", {
    workload,
    count,
    inputHash,
    outputHash: verify.value,
    fps,
    duration: totalSteps / fps,
    fixture: fixture.timing,
    build: build.timing,
    settle: settle.timing,
    wake: wake.timing,
    sample,
    verify: verify.timing,
  });
}

function measureGallery(
  workload: "office" | GalleryWorkload,
  gallery: typeof Gallery,
  galleryCompute: typeof GalleryCompute,
  galleryChecks: typeof GalleryChecks,
  takes: readonly {
    job: checkSceneTakes.ITakeJob;
    composition: IMeasured<IPlaygroundComposition>;
    inputHash?: string;
  }[],
): boolean {
  const { BakedTake, SCENE_FPS } = gallery;
  const { TakeCompute } = galleryCompute;
  const { sceneChecks, checkSceneTakes: sceneTakeChecks } = galleryChecks;
  let accepted = true;
  for (const { job, composition, inputHash = hash(
    JSON.stringify(composition.value),
  ) } of takes) {
    print(workload === "office" ? "gallery-start" : "start", {
      workload,
      job,
      inputHash,
      sceneSeed: composition.value.seed,
    });
    let observed: { preparationMs: number; samplingMs: number; packingMs: number } | null = null;
    let built: Motions.AutoMovieMotionHumanPerformance | undefined;
    const take = measure(() =>
      TakeCompute.take(
        composition.value,
        SCENE_FPS,
        (performance, preparationMs, samplingMs, packingMs) => {
          built = performance;
          observed = { preparationMs, samplingMs, packingMs };
        },
      ),
    );
    const result = take.value;
    const encoded = measure(() =>
      "track" in result ? BakedTake.encode(result) : undefined,
    );
    const verdict = measure(() =>
      sceneChecks.judge(
        job,
        sceneTakeChecks.prepareAdmission(
          composition.value,
          result,
          built,
          encoded.value,
        )(job),
      ),
    );
    if (verdict.value !== null) accepted = false;
    const outputHash = encoded.value === undefined
      ? undefined
      : hash(encoded.value);
    print(workload === "office" ? "office-acceptance" : "result", {
      workload,
      job,
      inputHash,
      fps: SCENE_FPS,
      compose: composition.timing,
      take: take.timing,
      observed,
      encode: encoded.timing,
      verify: verdict.timing,
      judgment: verdict.value,
      outputHash,
      result: !("track" in result)
        ? result
        : {
            hash: outputHash,
            duration: result.duration,
            frames: result.track.frames,
          },
    });
  }
  return accepted;
}

function measureOffice(
  source: IHumanSource,
  galleryChecks: typeof GalleryChecks,
  seed: number,
  verifyGallery: boolean,
): boolean {
  const { checkSceneTakes: checkSceneTakesApi } = galleryChecks;
  const job = checkSceneTakesApi.list(["office"])[0]!;
  const composition = measure(() => checkSceneTakesApi.compose(job));
  const inputHash = hash(JSON.stringify(composition.value));
  const { PlaygroundChain } = source.galleryCompute;
  let result: ReturnType<typeof measureComposition>;
  try {
    result = measureComposition(composition.value, "office", seed, source, inputHash);
  } catch (error: unknown) {
    // Earlier benchmark arms expose the missing binding as this exception.
    const legacy = "MissingAction" in PlaygroundChain ? PlaygroundChain.MissingAction : undefined;
    if (
      typeof legacy !== "function" || !(error instanceof legacy) ||
      !(error instanceof Error) || !("action" in error) || typeof error.action !== "string"
    ) throw error;
    print("office-refusal", { job, inputHash, kind: "missing-action", action: error.action, reason: error.message });
    return false;
  }
  if (!result.success) {
    const missing: IAutoMovieError | undefined = result.errors.find(
      (error: IAutoMovieError): boolean => error.path === PlaygroundChain.MISSING_ACTION_PATH,
    );
    print("office-refusal", {
      job,
      inputHash,
      kind: missing === undefined ? "preparation" : "missing-action",
      ...(missing === undefined ? {} : { action: missing.value, reason: missing.reason }),
      errors: result.errors,
      warnings: result.warnings,
    });
    return false;
  }
  return !verifyGallery || measureGallery("office", source.gallery, source.galleryCompute, galleryChecks, [{ job, composition, inputHash }]);
}

function measureStagedCrowd(specification: StagedCrowdScenario.IStagedCrowdSpecification, representation: Representation, source: IStagedSource): void {
  const { engine, stagedCrowd } = source;
  const inputHash = hash(JSON.stringify(specification));
  print("start", {
    workload: "staged-crowd",
    count: specification.count,
    representation,
    inputHash,
    groupMaterial: specification.groupMaterial,
  });
  const fixture = measure(() =>
    stagedCrowd.prepareStagedCrowdBodies(specification),
  );
  const cold = measure(() =>
    stagedCrowd.buildStagedCrowdPerformance(
      specification,
      representation,
      fixture.value,
    ),
  );
  const { performance: staged, people, groupPeople, groups, articulated } = cold.value;
  const bind = measure(() =>
    people.map(({ subject }) =>
      staged.preparePerformer(subject).prepareBones(bones),
    ),
  );
  const contacts = staged.frame({
    people: groupPeople.map(({ subject }) => ({ subject, contacts: true })),
  });
  assert.equal(contacts.success, true, JSON.stringify(contacts));
  const expectedWindows = groups.flatMap(({ contacts }) => contacts);
  assert.equal(contacts.value.contacts.length, 2 * expectedWindows.length);
  const edges = [
    ...new Set(expectedWindows.flatMap(({ start, end }) => [start, end])),
  ];
  let maxSiteGap = 0;
  let minimumHeadTurn = Infinity;
  for (const subject of articulated) {
    const read = staged.preparePerformer(subject).prepareBones(["head"]);
    const rotation = (time: number) => read(
      time,
    )[engine.AutoMovieEngineBoneIndex.head]!.worldRotation;
    const angle = engine.AutoMovieEngineQuaternion.angle(
      rotation(0),
      rotation(4.5),
    );
    assert.ok(
      Math.abs(angle - 0.8 * Math.PI / 180) <= 1e-8,
      `Unexpected certified head turn for ${subject}: ${angle}`,
    );
    minimumHeadTurn = Math.min(minimumHeadTurn, angle);
  }
  for (const time of [
    ...edges,
    ...expectedWindows.map(({ start, end }) => (start + end) / 2),
  ]) {
    const active: readonly IAutoMovieMotionHumanPerformance.IDisplayedContact[] = contacts.value(time).people.flatMap(
      (person) => person.contacts?.active ?? [],
    );
    const expected = expectedWindows.filter(
      ({ start, end }) => start <= time && time < end,
    );
    assert.equal(active.length, 2 * expected.length);
    for (const { effector, support } of active) {
      assert.equal(effector.geometry.type, "normal");
      assert.equal(support.geometry.type, "normal");
      const gap = engine.AutoMovieEngineVector3.distance(
        effector.geometry.point,
        support.geometry.point,
      );
      assert.ok(gap <= engine.AutoMovieEngineFilmTolerance.SITE);
      assert.ok(
        engine.AutoMovieEngineVector3.dot(effector.geometry.normal, support.geometry.normal) < 0,
      );
      maxSiteGap = Math.max(maxSiteGap, gap);
    }
  }
  const sample = measureFrames((time) => {
    for (const read of bind.value) read(time);
  }, frames(specification.duration));
  const cues = people.map(({ subject }): [string, number[]] => [
    subject,
    staged.segments(subject).flatMap(({ entryTime, end, offset, motion }) => [
      entryTime,
      end,
      ...motion.events.map(({ time }) => offset + time),
    ]),
  ]);
  // Sample all actors together at the featured actors' boundaries and the
  // formation phases. Hash every actor's own boundaries once to avoid an N² replay.
  const stageSubjects = new Set(
    specification.motion.performers.map(({ subject }) => subject),
  );
  const bounds = cues.filter(([subject]) => stageSubjects.has(subject)).flatMap(
    ([, seconds]) => seconds,
  );
  const phases = specification.formations[0].motions.flatMap(
    ({ start, end }) => [start, end],
  );
  const verify = measure(() =>
    verifySeekOrder(
      (time) =>
        hash(
          evidenceJson({
            bones: bind.value.map((read) => read(time)),
            contacts: contacts.value(time),
          }),
        ),
      specification.duration,
      [...bounds, ...edges, ...phases],
      specification.seed,
      engine.AutoMovieEngineMath.seededValue,
    ),
  );
  print("result", {
    workload: "staged-crowd",
    representation,
    count: specification.count,
    duration: specification.duration,
    exactPeople: people.length,
    groupContactWindows: expectedWindows.length,
    inputHash,
    outputHash: verify.value,
    cueHash: hash(JSON.stringify(cues)),
    stageChoreography: "Published Dojo opening, two non-mutual martial-art performers",
    groupMaterial: specification.groupMaterial,
    groupSizes: groups.map(({ members }) => members.length),
    contactShapeCount: fixture.value.body.colliders.segments.reduce(
      (sum, { shapes }) => sum + shapes.length,
      0,
    ),
    maxSiteGap,
    articulatedPeople: articulated.length,
    minimumHeadTurnRadians: minimumHeadTurn,
    fixture: fixture.timing,
    firstPrepare: cold.timing,
    bind: bind.timing,
    sample,
    verify: verify.timing,
  });
  if (representation === "instanced") {
    verifyStagedFormations(specification, source, inputHash);
    const refusal = measure(() =>
      stagedCrowd.verifyStagedCrowdRefusal(
        fixture.value,
        specification.duration,
      ),
    );
    assert.equal(refusal.value.time, 4.5);
    assert(
      "first" in refusal.value && "second" in refusal.value,
      "Expected the refused collision pair",
    );
    const endpoints = [refusal.value.first, refusal.value.second].map(
      (endpoint) => {
        assert(
          typeof endpoint === "object" && endpoint !== null && "subject" in endpoint && "bone" in endpoint,
          "Expected a subject and bone at each refused endpoint",
        );
        return { subject: endpoint.subject, bone: endpoint.bone };
      },
    );
    assert.deepEqual(endpoints, [
      { subject: "contact-0-0", bone: "hips" },
      { subject: "contact-0-2", bone: "hips" },
    ]);
    print("contact-refusal", {
      count: specification.count,
      groupMaterial: specification.groupMaterial,
      timing: refusal.timing,
      witness: refusal.value,
    });
  }
}

function verifyStagedFormations(specification: StagedCrowdScenario.IStagedCrowdSpecification, source: IStagedSource, inputHash: string): void {
  const { stagedCrowd, THREE } = source;
  const built = measure(() => stagedCrowd.buildStagedFormations(specification));
  const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 150);
  camera.position.set(12, 49, 70);
  camera.lookAt(12, 0, 14);
  camera.updateMatrixWorld();
  const counts = specification.formations.map(({ design }) => design.count);
  try {
    const matrices = built.value.flatMap(({ object }) => object.children
      .filter(isInstanceMesh)
      .map(({ instanceMatrix }) => instanceMatrix));
    const textures = built.value.flatMap((formation) =>
      formation.describeTextureSources(),
    );
    assert.ok(
      textures.length > 0 && matrices.length > 0,
      "The background must draw animated instance tiers",
    );
    const verified = measure(() => verifySeekOrder((time) => {
      const digest = createHash("sha256");
      for (const [index, runtime] of built.value.entries()) {
        runtime.update(camera, 1080, time);
        const { culled, removed, visible } = runtime.stats;
        assert.equal(culled + removed + visible.hero + visible.near + visible.far, counts[index]);
        digest.update(JSON.stringify(runtime.stats));
      }
      for (const { array } of matrices) digest.update(Buffer.from(array.buffer, array.byteOffset, array.byteLength));
      return digest.digest("hex");
    }, specification.duration, [0, 4, 8], specification.seed, source.engine.AutoMovieEngineMath.seededValue));
    const versions = () => matrices.reduce(
      (sum, matrix) => sum + matrix.version,
      0,
    );
    const samples = [];
    for (const [start, end] of [
      [1, 2],
      [5, 6],
      [9, 9.5],
    ]) {
      for (const runtime of built.value) runtime.update(camera, 1080, start);
      const before = versions();
      for (const runtime of built.value) runtime.update(camera, 1080, end);
      samples.push({ start, end, dirtyGenerations: versions() - before });
    }
    print("formation-witness", {
      workload: "staged-crowd",
      count: specification.count,
      groupMaterial: specification.groupMaterial,
      inputHash,
      anonymous: counts.reduce((a, b) => a + b, 0),
      build: built.timing,
      verify: verified.timing,
      outputHash: verified.value,
      instanceBuffers: matrices.length,
      animatedTextureSources: textures.length,
      samples,
    });
  } finally {
    for (const runtime of built.value) runtime.dispose();
  }
}

interface IPlaybackOptions {
  count: number;
  seed: number;
  density: Density;
  groupMaterial: GroupMaterial;
  representation: Representation;
  view: View;
  warmup: number;
}

interface IPlaybackSummary {
  renderer: string;
  softwareRenderer: boolean;
}

async function playStagedCrowds(
  specifications: readonly Pick<StagedCrowdScenario.IStagedCrowdSpecification, "count" | "seed" | "groupMaterial">[],
  representations: readonly Representation[],
  { density, trace, onlyView }: IBrowserOptions,
): Promise<void> {
  const { build }: IEsbuild = fromRunner("esbuild");
  const { chromium }: typeof import("playwright") = fromRunner("playwright");
  const bundle = await build({
    absWorkingDir: root,
    entryPoints: ["test/src/benchmarks/motion/StagedCrowdBrowser.ts"],
    bundle: true,
    platform: "browser",
    target: "chrome120",
    write: false,
  });
  const browser = await chromium.launch({ channel: "chrome", headless: false });
  try {
    for (const { count, seed, groupMaterial } of specifications) {
      for (const representation of representations) {
        const views: View[] = onlyView === undefined
          ? ["wide", "moving"]
          : [onlyView];
        for (const view of views) {
          const page = await browser.newPage({
            viewport: { width: 1920, height: 1080 },
            deviceScaleFactor: 1,
          });
          try {
            await page.setContent(
              "<!doctype html><title>Staged crowd benchmark</title><body style='margin:0;overflow:hidden'><canvas style='display:block;width:1920px;height:1080px'></canvas></body>",
            );
            await page.addScriptTag({ content: bundle.outputFiles[0].text });
            const evaluate = () => page.evaluate(
              (options: IPlaybackOptions): Promise<IPlaybackSummary> => (globalThis as typeof globalThis & {
                playStagedCrowdBenchmark(input: IPlaybackOptions): Promise<IPlaybackSummary>;
              }).playStagedCrowdBenchmark(options),
              { count, seed, density, groupMaterial, representation, view, warmup: 120 },
            );
            const input = {
              workload: "staged-crowd",
              count,
              seed,
              density,
              groupMaterial,
              representation,
              view,
              browser: browser.version(),
            };
            if (!trace || onlyView === undefined) print("browser", { ...input, ...await evaluate() });
            if (trace) {
              const { measurePresentation }: IPresentationTools = require(
                "./presentation.cts",
              );
              const { playback, ...presentation } = await measurePresentation(
                page,
                evaluate,
              );
              if (onlyView !== undefined) print("browser", { ...input, traced: true, ...playback });
              const { renderer, softwareRenderer } = playback;
              print("browser-presentation", {
                ...input,
                renderer,
                softwareRenderer,
                ...presentation,
              });
            }
          } finally {
            await page.close();
          }
        }
      }
    }
  } finally {
    await browser.close();
  }
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      workload: { type: "string", default: "humans" },
      actors: { type: "string" },
      seed: { type: "string", default: "307" },
      density: { type: "string", default: "sparse" },
      "group-material": { type: "string", default: "canonical" },
      representation: { type: "string", default: "both" },
      browser: { type: "boolean", default: false },
      "browser-only": { type: "string" },
      "presentation-trace": { type: "boolean", default: false },
      "owner-counts": { type: "boolean", default: false },
      profile: { type: "boolean", default: false },
    },
  });
  const { workload, density, representation, "group-material": groupMaterial, "presentation-trace": trace } = values;
  assert(
    ["humans", "formations", "instanced-tracks", "packed-display", "strike-contacts", "xpbd-settle", "collision-sync", "contact", "office", "office-40", "staged-crowd", ...Object.keys(testFixtures), ...Object.keys(galleryScenes)].includes(
      workload,
    ),
    `Unknown workload ${workload}`,
  );
  assert(
    density === "sparse" || density === "dense",
    "Expected sparse or dense contact density",
  );
  assert(
    groupMaterial === "canonical" || groupMaterial === "markers",
    "Expected canonical or marker contact material",
  );
  assert(
    representation === "individual" || representation === "instanced" || representation === "both",
    "Unknown crowd representation",
  );
  const onlyView = values["browser-only"];
  assert(
    onlyView === undefined || onlyView === "wide" || onlyView === "moving",
    "Expected a wide or moving browser view",
  );
  const browser = values.browser || onlyView !== undefined;
  assert(
    !browser || workload === "staged-crowd",
    "Browser measurement applies to the staged crowd",
  );
  assert(
    !values["presentation-trace"] || browser,
    "Presentation tracing requires browser playback",
  );
  assert(
    !browser || root === benchmarkRoot,
    "The browser benchmark requires the fixture and browser bundle in the same checkout",
  );
  const seed = Number(values.seed);
  assert(
    /^\d+$/.test(values.seed) && Number.isSafeInteger(seed) && seed <= 0xffffffff,
    "Expected an unsigned 32-bit seed",
  );
  const populations = workload === "formations" || workload === "staged-crowd" || workload === "instanced-tracks" || workload === "packed-display" || workload === "strike-contacts" || workload === "xpbd-settle" || workload === "collision-sync";
  const defaultActors = workload === "strike-contacts"
    ? "2,8,100,300"
    : workload === "xpbd-settle"
      ? "12,48"
      : workload === "collision-sync"
        ? "10,20"
        : populations
        ? "12,100,300"
        : "1,10,50,100,300";
  const counts = (values.actors ?? defaultActors).split(",").map((count) => {
    const value = Number(count);
    assert(
      /^[1-9]\d*$/.test(count) && Number.isSafeInteger(value),
      `Invalid actor count ${count}`,
    );
    return value;
  });
  assert(
    values.actors === undefined || workload === "humans" || populations,
    "Actor counts apply to humans and formations",
  );
  if (onlyView !== undefined) {
    const inputs = counts.map(
      (count): Pick<IPlaybackOptions, "count" | "seed" | "groupMaterial"> => ({
        count,
        seed,
        groupMaterial,
      }),
    );
    const representations: Representation[] = representation === "both"
      ? ["individual", "instanced"]
      : [representation];
    await playStagedCrowds(inputs, representations, {
      density,
      trace,
      onlyView,
    });
    return;
  }
  assert(
    !values["owner-counts"] || ["office", "office-40", "monkey", "selective-set-down", "collision-sync"].includes(workload),
    "No owner probes are defined for this workload",
  );
  // The collision-sync workload's measurement is its probe of the film host's
  // persistent collision world, so it always loads it.
  const diagnostics: IOwnerCounters | undefined = values["owner-counts"] || workload === "collision-sync"
    ? require("./ownerCounters.cts").prepareOwnerCounters(workload)
    : undefined;
  const profileEnabled = values.profile || process.env.AUTOMOVIE_TEST_PROFILE === "1";
  try {
    await runWorkload(
      {
        density,
        groupMaterial,
        representation,
        browser: values.browser,
        trace,
        profile: profileEnabled,
      },
      workload,
      seed,
      counts,
      diagnostics,
    );
  } finally {
    if (diagnostics !== undefined) print("owner-counts", { workload, ...diagnostics.result() });
  }
}

async function runWorkload(values: IWorkloadOptions, workload: string, seed: number, counts: readonly number[], diagnostics?: IOwnerCounters): Promise<void> {
  const observe: SourceProbe | undefined = diagnostics?.source;
  const load = measure(() => {
    const benchmark = loadSources(observe);
    const engine: typeof Engine = fromRoot("./packages/engine/src/index.ts");
    if (workload === "staged-crowd") {
      const loaded = benchmark("StagedCrowdScenario.ts") as
        | { StagedCrowdScenario: typeof StagedCrowdScenario }
        | typeof StagedCrowdScenario;
      const stagedCrowd: typeof StagedCrowdScenario =
        "StagedCrowdScenario" in loaded ? loaded.StagedCrowdScenario : loaded;
      return {
        kind: "stage" as const, engine, stagedCrowd, THREE: fromRunner("three"),
      };
    }
    if (workload === "formations") return {
      kind: "formation" as const, engine, render: fromRoot("./packages/render/src/index.ts"),
      archetypes: fromRoot("./packages/archetypes/src/index.ts"), THREE: fromRunner("three"),
    };
    if (workload === "instanced-tracks") {
      const fixtureModule = fromRoot("./packages/render/src/internal/test/human/createHumanPolygonFixture.ts") as {
        createHumanPolygonFixture: () => PolygonFixtureSkeleton;
      };
      return {
        kind: "instanced-tracks" as const,
        engine,
        render: fromRoot("./packages/render/src/index.ts"),
        createHumanPolygonFixture: fixtureModule.createHumanPolygonFixture,
      };
    }
    if (workload === "strike-contacts") {
      return { kind: "strike-contacts" as const, engine };
    }
    if (workload === "xpbd-settle") {
      return { kind: "xpbd-settle" as const, engine };
    }
    if (workload === "collision-sync") {
      assert(diagnostics !== undefined, "The collision-sync workload reads its probe");
      const canonical = fromRoot("./packages/human/src/skeleton/AutoMovieHumanCanonicalBody.ts") as {
        AutoMovieHumanCanonicalBody: ICollisionSyncSource["canonical"];
      };
      const peopleModule = benchmark("../../internal/people/MOTION_HUMAN_PEOPLE.ts") as {
        MOTION_HUMAN_PEOPLE: Record<string, ICollisionSyncSource["person"]>;
      };
      return {
        kind: "collision-sync" as const,
        render: fromRoot("./packages/render/src/index.ts") as typeof Render,
        THREE: fromRunner("three") as typeof THREE,
        canonical: canonical.AutoMovieHumanCanonicalBody,
        person: peopleModule.MOTION_HUMAN_PEOPLE["m-average"]!,
        collisionFrame: diagnostics.collisionFrame,
      };
    }
    if (workload === "packed-display") {
      const motions: typeof Motions = fromRoot("./packages/motions/src/index.ts");
      const canonical = fromRoot("./packages/human/src/skeleton/AutoMovieHumanCanonicalBody.ts") as {
        AutoMovieHumanCanonicalBody: {
          prepare(
            params: IAutoMovieHumanParameters,
            options: IAutoMovieHumanCanonicalBody.IPrepareOptions,
          ): IAutoMovieHumanCanonicalBody.IBody;
        };
      };
      const peopleModule = benchmark("../../internal/people/MOTION_HUMAN_PEOPLE.ts") as {
        MOTION_HUMAN_PEOPLE: Record<string, { params: IAutoMovieHumanParameters; mass: number }>;
      };
      let HumanPerformanceState: IPackedDisplaySource["HumanPerformanceState"];
      let preparePackedHumanDisplay: IPackedDisplaySource["preparePackedHumanDisplay"];
      try {
        HumanPerformanceState = (fromRoot("./packages/motions/src/internal/performance-state/HumanPerformanceState.ts") as {
          HumanPerformanceState: IPackedDisplaySource["HumanPerformanceState"];
        }).HumanPerformanceState;
        preparePackedHumanDisplay = (fromRoot("./packages/motions/src/internal/human-performance-reading/display/preparePackedHumanDisplay.ts") as {
          preparePackedHumanDisplay: IPackedDisplaySource["preparePackedHumanDisplay"];
        }).preparePackedHumanDisplay;
      } catch (error: unknown) {
        if ((error as NodeJS.ErrnoException).code !== "MODULE_NOT_FOUND") throw error;
      }
      return {
        kind: "packed-display" as const,
        engine,
        motions,
        prepareMotionBody: () => {
          const person = peopleModule.MOTION_HUMAN_PEOPLE["m-average"]!;
          const prepared = canonical.AutoMovieHumanCanonicalBody.prepare(person.params, {
            mass: person.mass,
            id: "m-average",
          });
          return motions.AutoMovieMotionHumanBody.create(
            prepared.skeleton,
            prepared.profile,
            prepared.anthropometry,
          );
        },
        HumanPerformanceState,
        preparePackedHumanDisplay,
      };
    }
    if (isTestWorkload(workload)) return {
      kind: "test" as const, workload, fixture: loadTestFixture(workload, benchmark), motions: fromRoot("./packages/motions/src/index.ts"),
    };
    function loadModule<T>(specifier: string): T {
      return (root === benchmarkRoot ? fromRunner(specifier) : fromRoot(specifier)) as T;
    }
    if (workload === "office-40") {
      const galleryCompute = loadModule<typeof GalleryCompute>("@automovie/gallery/compute");
      return {
        kind: "office-control" as const, engine, motions: fromRoot("./packages/motions/src/index.ts"),
        PlaygroundBodies: galleryCompute.PlaygroundBodies,
      };
    }
    const gallery = loadModule<typeof Gallery>("@automovie/gallery");
    const galleryCompute = loadModule<typeof GalleryCompute>("@automovie/gallery/compute");
    const galleryChecks = workload === "humans"
      ? undefined
      : loadModule<typeof GalleryChecks>("@automovie/gallery/checks");
    return {
      kind: "humans" as const, engine, gallery, galleryCompute, galleryChecks,
      PlaygroundBodies: galleryCompute.PlaygroundBodies,
      PlaygroundPerformance: galleryCompute.PlaygroundPerformance,
    };
  });
  const source = load.value;
  print("module-load", {
    workload,
    seed,
    node: process.version,
    v8: process.versions.v8,
    esbuild: (fromRunner("esbuild") as IEsbuild).version,
    cpu: os.cpus()[0]?.model,
    ...load.timing,
  });
  await withCpuProfile(workload, values.profile, async () => {
    if (source.kind === "stage") {
      const specifications = counts.map((count) => source.stagedCrowd.specifyStagedCrowd(count, seed, values.density, values.groupMaterial));
      const representations: Representation[] = values.representation === "both" ? ["individual", "instanced"] : [values.representation];
      for (const spec of specifications)
        for (const representation of representations) {
          try {
            measureStagedCrowd(spec, representation, source);
          } catch (error) {
            process.exitCode = 1;
            const refusal = error as { kind?: string; axis?: string; reason?: string } | undefined;
            print("scenario-rejection", {
              workload, count: spec.count, representation, groupMaterial: spec.groupMaterial,
              kind: refusal?.kind, axis: refusal?.axis, reason: refusal?.reason ?? String(error),
            });
            console.error(error);
          }
        }
      if (values.browser) await playStagedCrowds(specifications, representations, {
        density: values.density, trace: values.trace,
      });
    } else if (source.kind === "formation") {
      for (const count of counts) measureFormation(count, seed, source);
    } else if (source.kind === "instanced-tracks") {
      for (const count of counts) measureInstancedTracks(count, seed, source);
    } else if (source.kind === "packed-display") {
      for (const count of counts) measurePackedDisplay(count, seed, source);
    } else if (source.kind === "strike-contacts") {
      for (const count of counts) measureStrikeContacts(count, seed, source.engine);
    } else if (source.kind === "xpbd-settle") {
      for (const count of counts) measureXpbdSettle(count, seed, source.engine);
    } else if (source.kind === "collision-sync") {
      for (const count of counts) await measureCollisionSync(count, seed, source);
    } else if (source.kind === "test") {
      await measureTestFixture(source.workload, source);
    } else if (source.kind === "office-control") {
      measureOfficeControl(seed, source);
    } else if (source.galleryChecks !== undefined) {
      const galleryChecks = source.galleryChecks;
      const takeSource = galleryChecks.checkSceneTakes;
      if (isGalleryWorkload(workload)) {
        const jobs = takeSource.list(galleryScenes[workload]);
        print("gallery-jobs", { workload, jobs });
        const takes = jobs.map((job) => ({
          job, composition: measure(() => takeSource.compose(job)),
        }));
        if (!measureGallery(workload, source.gallery, source.galleryCompute, galleryChecks, takes)) process.exitCode = 1;
      } else if (workload === "office") {
        if (!measureOffice(source, galleryChecks, seed, observe === undefined))
          process.exitCode = 1;
      } else {
        // The published contact take exercises a clasp across a supported seat change.
        const job = takeSource.list(["supported-chair-to-bed"])[0]!;
        recordMeasurementRefusal(workload, measureComposition(takeSource.compose(job), workload, seed, source));
      }
    } else {
      for (const count of counts)
        recordMeasurementRefusal(workload, measureComposition(heroInput(count, seed), workload, seed, source));
    }
  });
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
