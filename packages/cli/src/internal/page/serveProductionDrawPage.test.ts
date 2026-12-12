import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { describe, test } from "vitest";

import type { AutoMovieCliPage } from "../../page/AutoMovieCliPage";
import { serveProductionDrawPage } from "./serveProductionDrawPage";

describe("serveProductionDrawPage", () => {
  interface IServerConfig {
    root: string;
    cacheDir: string;
    optimizeDeps: { entries: string[] };
    plugins: { name: string; configureServer: (server: IMiddlewareHost) => void }[];
    server: {
      host: string;
      port: number;
      strictPort: boolean;
      open: boolean;
      hmr: boolean;
      watch: null;
    };
  }

  interface IMiddlewareHost {
    middlewares: { use: (route: string, handler: unknown) => void };
  }

  /** A recording Vite whose server starts unless told to fail. */
  function recording(failure: Error | null = null, clientEnvironment = true) {
    const calls: string[] = [];
    const configs: IServerConfig[] = [];
    const routes: string[] = [];
    const vite = {
      createServer: async (config: IServerConfig) => {
        calls.push("create");
        configs.push(config);
        for (const plugin of config.plugins)
          plugin.configureServer({
            middlewares: { use: (route: string): number => routes.push(route) },
          });
        return {
          listen: async (): Promise<void> => {
            calls.push("listen");
            if (failure !== null) throw failure;
          },
          close: async (): Promise<void> => {
            calls.push("close");
          },
          ...(clientEnvironment
            ? {
                environments: {
                  client: {
                    warmupRequest: async (url: string): Promise<void> => {
                      calls.push(`warm ${url}`);
                    },
                    moduleGraph: {
                      getModuleByUrl: async (url: string) => ({ url, importedModules: new Set() }),
                    },
                  },
                },
              }
            : {}),
        };
      },
    };
    return { vite, calls, configs, routes };
  }

  function withRoot(run: (root: string) => Promise<void>): Promise<void> {
    const root: string = fs.mkdtempSync(path.join(os.tmpdir(), "automovie-draw-page-"));
    fs.mkdirSync(path.join(root, "src"));
    fs.writeFileSync(path.join(root, "src", "index.ts"), "export const subjects = [];\n");
    return run(root).finally(() => fs.rmSync(root, { recursive: true }));
  }

  test("serves this run's entry from the kind's folder without reloading once its graph is transformed, and removes the entry on close", async () => {
    await withRoot(async (root: string): Promise<void> => {
      const { vite, calls, configs, routes } = recording();
      const stages: string[] = [];
      const page: AutoMovieCliPage.IServeDrawPageHandle = await serveProductionDrawPage({
        root,
        module: path.join("src", "index.ts"),
        vite,
        begin: (stage) => {
          stages.push(`requested ${stage}`);
          return (): void => {
            stages.push(`acknowledged ${stage}`);
          };
        },
      });
      const [config] = configs;
      assert.ok(config !== undefined);
      const folder: string = path.join(root, "node_modules", ".cache", "automovie", "draw");
      assert.equal(config.root, folder);
      assert.equal(config.cacheDir, path.join(folder, ".vite"));
      const [entry] = config.optimizeDeps.entries;
      assert.ok(entry !== undefined);
      assert.match(entry, /^draw-\d+-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.html$/u);
      assert.match(
        fs.readFileSync(path.join(folder, entry.replace(/\.html$/u, ".js")), "utf8"),
        /AutoMovieRenderDraw\.installAutoMovieDraw\(subjects\);/u,
      );
      assert.deepEqual(
        [config.server.host, config.server.strictPort, config.server.hmr, config.server.watch],
        ["127.0.0.1", true, false, null],
      );
      assert.deepEqual(routes, ["/__automovie/frame"]);
      assert.ok(page.frameTransport !== undefined);
      assert.equal(page.url, `http://127.0.0.1:${config.server.port}/${entry}`);
      assert.deepEqual(stages, ["requested vite-serve", "acknowledged vite-serve"]);

      await page.close();
      assert.deepEqual(calls, ["create", "listen", `warm /${entry.replace(/\.html$/u, ".js")}`, "close"]);
      assert.equal(fs.existsSync(path.join(folder, entry)), false);
      assert.equal(fs.existsSync(folder), true);
    });
  });

  test("gives concurrent runs their own entries in one shared root", async () => {
    await withRoot(async (root: string): Promise<void> => {
      const { vite, configs } = recording();
      const first: AutoMovieCliPage.IServeDrawPageHandle = await serveProductionDrawPage({
        root,
        module: path.join("src", "index.ts"),
        vite,
      });
      await new Promise((resolve) => setTimeout(resolve, 2));
      const second: AutoMovieCliPage.IServeDrawPageHandle = await serveProductionDrawPage({
        root,
        module: path.join("src", "index.ts"),
        vite,
      });
      const [a, b] = configs;
      assert.ok(a !== undefined && b !== undefined);
      assert.equal(a.root, b.root);
      assert.equal(a.cacheDir, b.cacheDir);
      assert.notEqual(a.optimizeDeps.entries[0], b.optimizeDeps.entries[0]);
      await first.close();
      assert.equal(fs.existsSync(path.join(b.root, b.optimizeDeps.entries[0]!)), true);
      await second.close();
    });
  });

  test("closes the server, removes the entry and leaves the stage unacknowledged when Vite fails to listen", async () => {
    await withRoot(async (root: string): Promise<void> => {
      const failure: Error = new Error("port in use");
      const { vite, calls, configs } = recording(failure);
      const stages: string[] = [];
      await assert.rejects(
        serveProductionDrawPage({
          root,
          module: path.join("src", "index.ts"),
          vite,
          begin: (stage) => {
            stages.push(`requested ${stage}`);
            return undefined;
          },
        }),
        (error: unknown): boolean => error === failure,
      );
      assert.deepEqual(calls, ["create", "listen", "close"]);
      assert.deepEqual(stages, ["requested vite-serve"]);
      const [config] = configs;
      assert.equal(fs.existsSync(path.join(config!.root, config!.optimizeDeps.entries[0]!)), false);
    });
  });

  test("explains the Vite peer requirement and closes a server without a client environment", async () => {
    await withRoot(async (root: string): Promise<void> => {
      const { vite, calls, configs } = recording(null, false);
      await assert.rejects(
        serveProductionDrawPage({ root, module: "src/index.ts", vite }),
        {
          message: `The Vite server in ${root} has no client environment. Install the Vite version required by automovie's peer dependencies.`,
        },
      );
      assert.deepEqual(calls, ["create", "close"]);
      const [config] = configs;
      assert.equal(fs.existsSync(path.join(config!.root, config!.optimizeDeps.entries[0]!)), false);
    });
  });
});
