import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { settleProductionPageDependencies } from "./settleProductionPageDependencies";

type Environment = Parameters<typeof settleProductionPageDependencies>[0];

/** A promise and the function that settles it. */
function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve: () => void = (): void => {};
  const promise: Promise<void> = new Promise<void>((done: () => void): void => {
    resolve = done;
  });
  return { promise, resolve };
}

/** Let every queued continuation run. */
function drain(): Promise<void> {
  return new Promise((done: () => void): void => {
    setTimeout(done, 0);
  });
}

/** A module graph whose transforms are recorded; a module's imports are known once it is transformed. */
function graph(imports: Record<string, string[]>): { environment: Environment; transformed: string[] } {
  const transformed: string[] = [];
  type Node = Awaited<ReturnType<Environment["moduleGraph"]["getModuleByUrl"]>>;
  const node = (url: string): NonNullable<Node> => ({
    url,
    importedModules: new Set(
      transformed.includes(url) ? (imports[url] ?? []).map((imported: string): NonNullable<Node> => ({ url: imported, importedModules: new Set() })) : [],
    ),
  });
  return {
    transformed,
    environment: {
      warmupRequest: async (url: string): Promise<void> => {
        transformed.push(url);
      },
      moduleGraph: {
        getModuleByUrl: async (url: string): Promise<Node> => node(url),
      },
    },
  };
}

describe("settleProductionPageDependencies", () => {
  test("transforms each module of the static graph once and no dependency bundle", async () => {
    const { environment, transformed } = graph({
      "/page.js": ["/a.ts", "/.vite/deps/three.js?v=1"],
      "/a.ts": ["/b.ts", "/page.js"],
      "/b.ts": ["/a.ts"],
    });
    environment.depsOptimizer = {
      isOptimizedDepUrl: (url: string): boolean => url.startsWith("/.vite/deps/"),
      metadata: { discovered: {} },
    };
    await settleProductionPageDependencies(environment, "/page.js");
    assert.deepEqual(transformed, ["/page.js", "/a.ts", "/b.ts"]);
  });

  test("returns after the scan and after every pending bundle, including one a commit leaves pending", async () => {
    const { environment } = graph({ "/page.js": [] });
    const scan = deferred();
    const first = deferred();
    const second = deferred();
    const optimizer: NonNullable<Environment["depsOptimizer"]> = {
      isOptimizedDepUrl: (): boolean => false,
      scanProcessing: scan.promise,
      metadata: { discovered: {} },
    };
    environment.depsOptimizer = optimizer;
    let settled: boolean = false;
    const settling: Promise<void> = settleProductionPageDependencies(environment, "/page.js").then((): void => {
      settled = true;
    });

    // The scan reports its dependencies when it ends.
    await drain();
    optimizer.metadata = { discovered: { three: { processing: first.promise } } };
    scan.resolve();
    await drain();
    assert.equal(settled, false);

    // The commit of `three` leaves a later discovery pending.
    optimizer.metadata = { discovered: { "three/examples/jsm/lines/LineMaterial.js": { processing: second.promise } } };
    first.resolve();
    await drain();
    assert.equal(settled, false);

    optimizer.metadata = { discovered: {} };
    second.resolve();
    await settling;
    assert.equal(settled, true);
  });

  test("returns once every batch has ended, though a run that found the server closed leaves its discoveries", async () => {
    const { environment } = graph({ "/page.js": [] });
    const batch = deferred();
    environment.depsOptimizer = {
      isOptimizedDepUrl: (): boolean => false,
      metadata: { discovered: { three: { processing: batch.promise }, tslib: { processing: batch.promise } } },
    };
    batch.resolve();
    await settleProductionPageDependencies(environment, "/page.js");
  });

  test("only transforms when dependency optimization is off", async () => {
    const { environment, transformed } = graph({ "/page.js": ["/a.ts"] });
    await settleProductionPageDependencies(environment, "/page.js");
    assert.deepEqual(transformed, ["/page.js", "/a.ts"]);
  });
});
