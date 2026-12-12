import type { ICollisionSyncFrame } from "./ICollisionSyncFrame.cts";

const { createHash }: typeof import("node:crypto") = require("node:crypto");
const path: typeof import("node:path") = require("node:path");

const key = "automovie.motionBenchmark.ownerCounters";
const declaration = `const __bench = globalThis[Symbol.for(${JSON.stringify(key)})];\n`;

/** Source-level probe hooks and summary reader for benchmark owner counters. */
export type ownerCounters = {
  /** Instrument a loaded source file when it belongs to an observed owner. */
  source(file: string, text: string): string;
  /** Return the aggregated probe counts and verification hashes. */
  result(): ICounterReport;
  /** Return the persistent collision world's work since the last call and restart it. */
  collisionFrame(): ICollisionSyncFrame;
};

/** The members of the persistent collision world the probe reads. */
interface IObservedCollisionWorld {
  readonly proxies: readonly unknown[];
  readonly dirtyProxies: readonly number[];
  readonly pairCache: ReadonlyMap<string, unknown>;
}

/** The persistent-world calls of `inspectFilmProduction.ts` the collision-sync probe times. */
const COLLISION_SYNC_SITES: readonly (readonly [site: string, pattern: RegExp, replacement: string])[] = [
  ["sync", /!syncPersistentCollisionWorld\(cache\.world\)/, '!__bench.time("sync", syncPersistentCollisionWorld, cache.world)'],
  ["create", /cache\.world = createPersistentCollisionWorld\(/, 'cache.world = __bench.time("create", createPersistentCollisionWorld, '],
  ["observe", /observePersistentLayerCollisions\(\s*cache\.world,/, '__bench.time("observe", observePersistentLayerCollisions, cache.world,'],
];

function emptyCollisionFrame(): ICollisionSyncFrame {
  return { syncMs: 0, createMs: 0, observeMs: 0, syncs: 0, creates: 0, observes: 0, dirtyProxies: 0, livePairs: 0, proxies: 0 };
}

interface IProbeFile {
  file: string;
  hash: string;
}

interface ICounterReport {
  files: IProbeFile[];
  counts: Record<string, number>;
  physicalStationIntervals: number;
  maxNominalStationGap: number | null;
  maxFittedStationGap: number | null;
  palmGapHash: string | null;
  palmEndpointHash: string | null;
}

interface IPositionedShape {
  position: { x: number; y: number; z: number };
}

/** Separately instrument known owners without changing either checkout. */
function prepareOwnerCounters(workload: string): ownerCounters {
  const counts: Record<string, number> = {};
  const files: IProbeFile[] = [];
  const stations = new Set<string>();
  const gaps = createHash("sha256");
  const endpoints = createHash("sha256");
  const coordinates = Buffer.allocUnsafe(32);
  let maxNominal = 0;
  let maxFitted = 0;
  let scope: string | undefined;
  let collision: ICollisionSyncFrame = emptyCollisionFrame();
  function count(name: string, value: number = 1): void {
    counts[name] = (counts[name] ?? 0) + value;
  }
  Object.assign(globalThis, { [Symbol.for(key)]: {
    count,
    time<Arguments extends unknown[], Result>(name: "sync" | "create" | "observe", fn: (...args: Arguments) => Result, ...args: Arguments): Result {
      const world = args[0] as IObservedCollisionWorld;
      if (name === "observe") {
        collision.dirtyProxies = world.dirtyProxies.length;
        collision.proxies = world.proxies.length;
      }
      const before = performance.now();
      try {
        return fn(...args);
      } finally {
        collision[`${name}Ms` as const] += performance.now() - before;
        collision[`${name}s` as const] += 1;
        if (name === "observe") collision.livePairs = world.pairCache.size;
      }
    },
    call<Arguments extends unknown[], Result>(name: string, fn: (...args: Arguments) => Result, ...args: Arguments): Result {
      const prior = scope;
      scope = name;
      try {
        count(name);
        const result = fn(...args);
        if (name === "palmBrackets") {
          count(result === undefined ? "palmRefused" : "palmAccepted");
          endpoints.update(JSON.stringify(result ?? null) + "\n");
        }
        return result;
      } finally {
        scope = prior;
      }
    },
    composed() {
      if (scope === "placementCompositions") count("placedSegmentsComposed");
    },
    shapePair<Left, Right extends IPositionedShape, Best>(pair: (left: Left, right: Right, best: Best) => number) {
      if (scope !== "palmBrackets") return pair;
      count("palmPairPreparations");
      return (left: Left, right: Right, best: Best): number => {
        const result = pair(left, right, best);
        const { x, y, z } = right.position;
        coordinates.writeDoubleLE(x, 0);
        coordinates.writeDoubleLE(y, 8);
        coordinates.writeDoubleLE(z, 16);
        coordinates.writeDoubleLE(result, 24);
        gaps.update(coordinates);
        count("palmPairQueries");
        return result;
      };
    },
    station(offset: number, from: number, to: number, nominal: number, fitted: number, retried: boolean): void {
      count("correctedStationKnots");
      stations.add(JSON.stringify([offset, from, to]));
      if (retried) count("lockedStationRetries");
      maxNominal = Math.max(maxNominal, nominal);
      maxFitted = Math.max(maxFitted, fitted);
    },
  } });

  function source(file: string, text: string): string {
    const filename = path.basename(file);
    let observed = text;
    if (workload === "office" || workload === "office-40") {
      if (filename === "preparePlaceHumanIntent.ts")
        observed = observed.replace(/(\n {4})composeHumanPerson\(/, '$1__bench.call("placementCompositions", composeHumanPerson, ');
      if (filename === "composeHumanPerson.ts")
        observed = observed.replace(
          "segment.composed = composeHumanSegment(person, segment);",
          "__bench.composed();\n    segment.composed = composeHumanSegment(person, segment);",
        );
    }
    if (workload === "selective-set-down") {
      if (filename === "prepareSelectiveSetDownGrip.ts")
        observed = observed.replace(
          /(const withPalm: IAutoMovieRigidTransform \| undefined = )(touchPalm|findSelectiveSetDownPalmContact)\(/,
          '$1__bench.call("palmBrackets", $2, ',
        );
      if (filename === "AutoMovieEnginePhysics.ts")
        observed = observed.replace(
          /return (physicalShapePairDistanceImplementation\.preparePhysicalShapePairDistance\(\s*shapeA,\s*shapeB,\s*\));/,
          "return __bench.shapePair($1);",
        );
      if (filename === "preparePoseOverlay.ts")
        observed = observed
          .replace(
            /(function resolve<T>\([\s\S]*?\): T \{)/,
            '$1\n    __bench.count("overlayResolves");',
          )
          .replace(
            /const (starts: number\[\] = \[\.\.\.(?:admitted|writes)\.keys\(\)\]\.sort\()/,
            '__bench.count("overlaySortedLayouts");\n    const $1',
          )
          .replace(
            /return project\((current\.compose|compose)\(articulations, root\)\);/,
            (_, compose: string) => {
              const rows = compose === "compose" ? "affected" : "current.affected";
              return `__bench.count("overlayComposedRows", ${rows}.length);\n      return project(${compose}(articulations, root));`;
            },
          );
    }
    if (workload === "collision-sync" && filename === "inspectFilmProduction.ts")
      for (const [site, pattern, replacement] of COLLISION_SYNC_SITES) {
        if (!pattern.test(observed))
          throw new Error(`The collision-sync probe finds no ${site} call in ${file}`);
        observed = observed.replace(pattern, replacement);
      }
    if (workload === "monkey" && filename === "prepareSupportStationInterval.ts")
      observed = observed.replace(
        "const error: number = miss(placed);",
        "const error: number = miss(placed);\n      __bench.station(offset, a.time, b.time, sample.miss, error, result !== soft);",
      );
    if (observed === text) return text;
    files.push({ file, hash: createHash("sha256").update(text).digest("hex") });
    return declaration + observed;
  }

  return {
    source,
    result: () => ({
      files,
      counts,
      physicalStationIntervals: stations.size,
      maxNominalStationGap: stations.size > 0 ? maxNominal : null,
      maxFittedStationGap: stations.size > 0 ? maxFitted : null,
      palmGapHash: counts.palmPairQueries === undefined
        ? null
        : gaps.digest("hex"),
      palmEndpointHash: counts.palmBrackets === undefined
        ? null
        : endpoints.digest("hex"),
    }),
    collisionFrame: () => {
      const frame = collision;
      collision = emptyCollisionFrame();
      return frame;
    },
  };
}

module.exports = { prepareOwnerCounters };
