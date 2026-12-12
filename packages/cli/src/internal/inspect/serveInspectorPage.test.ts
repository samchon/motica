import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { describe, test } from "vitest";

import type { AutoMovieCliInspectTypes } from "../../inspect/AutoMovieCliInspectTypes";
import { serveInspectorPage } from "./serveInspectorPage";

interface IServerConfig {
  root: string;
  optimizeDeps: { entries: string[] };
  server: { host: string; port: number; strictPort: boolean; open: boolean };
}

/**
 * A recording Vite whose server starts unless told to fail, when created or
 * when it listens.
 */
function recording(
  failure: Error | null = null,
  at: "create" | "listen" = "create",
) {
  const calls: string[] = [];
  const configs: IServerConfig[] = [];
  const vite = {
    createServer: async (config: IServerConfig) => {
      calls.push("create");
      configs.push(config);
      if (failure !== null && at === "create") throw failure;
      return {
        listen: async (): Promise<void> => {
          calls.push("listen");
          if (failure !== null && at === "listen") throw failure;
        },
        close: async (): Promise<void> => {
          calls.push("close");
        },
      };
    },
  };
  return { vite, calls, configs };
}

function withRoot(run: (root: string) => Promise<void>): Promise<void> {
  const root: string = fs.mkdtempSync(path.join(os.tmpdir(), "automovie-inspect-page-"));
  fs.mkdirSync(path.join(root, "src"));
  fs.writeFileSync(path.join(root, "src", "film.ts"), "export const subjects = () => [];\n");
  return run(root).finally(() => fs.rmSync(root, { recursive: true }));
}

describe("serveInspectorPage", () => {
  test("serves a written page that mounts the inspector with the props and capture command", async () => {
    await withRoot(async (root: string): Promise<void> => {
      const { vite, calls, configs } = recording();
      const page: AutoMovieCliInspectTypes.ServedPage = await serveInspectorPage({
        root,
        module: path.join("src", "film.ts"),
        vite,
        port: 5174,
        props: { take: 2 },
        captureCommand: ["automovie", "capture", "--module=src/film.ts"],
      });
      const [config] = configs;
      assert.ok(config !== undefined);
      assert.deepEqual(config.server, { host: "127.0.0.1", port: 5174, strictPort: true, open: false });
      const entry: string = config.optimizeDeps.entries[0]!;
      assert.match(entry, /^inspect-\d+-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.html$/u);
      assert.equal(page.url, `http://127.0.0.1:5174/${entry}`);
      const html: string = fs.readFileSync(path.join(config.root, entry), "utf8");
      assert.match(html, /<title>AutoMovie inspector<\/title>/u);
      assert.match(html, /<div id="root"><\/div>/u);
      const script: string = fs.readFileSync(path.join(config.root, entry.replace(/\.html$/u, ".js")), "utf8");
      assert.match(script, /AutoMovieViewerInspector\.mountPage\(/u);
      assert.match(script, /subjects: subjects\(\{"take":2\}\)/u);
      assert.match(script, /captureCommand: \["automovie","capture","--module=src\/film\.ts"\]/u);

      await page.close();
      assert.deepEqual(calls, ["create", "listen", "close"]);
      assert.equal(fs.existsSync(path.join(config.root, entry)), false);
    });
  });

  test("picks a free loopback port when none is given and passes null props through", async () => {
    await withRoot(async (root: string): Promise<void> => {
      const { vite, configs } = recording();
      const page: AutoMovieCliInspectTypes.ServedPage = await serveInspectorPage({
        root,
        module: path.join("src", "film.ts"),
        vite,
        port: null,
        props: undefined,
        captureCommand: ["automovie", "capture"],
      });
      assert.equal(configs.length, 1);
      for (const config of configs) {
        const port: number = config.server.port;
        assert.ok(Number.isInteger(port) && port >= 1 && port <= 65_535);
        const entry: string = config.optimizeDeps.entries[0]!;
        assert.equal(page.url, `http://127.0.0.1:${port}/${entry}`);
        assert.match(
          fs.readFileSync(path.join(config.root, entry.replace(/\.html$/u, ".js")), "utf8"),
          /subjects: subjects\(null\)/u,
        );
      }
      await page.close();
    });
  });

  test("removes the written page when the server does not start", async () => {
    await withRoot(async (root: string): Promise<void> => {
      const failure: Error = new Error("port in use");
      const { vite, configs } = recording(failure);
      await assert.rejects(
        serveInspectorPage({
          root,
          module: path.join("src", "film.ts"),
          vite,
          port: 5174,
          props: null,
        }),
        (error: unknown): boolean => error === failure,
      );
      assert.deepEqual(
        configs.map((config) => fs.existsSync(path.join(config.root, config.optimizeDeps.entries[0]!))),
        [false],
      );
    });
  });

  test("closes the created server and removes the page when its port is taken", async () => {
    await withRoot(async (root: string): Promise<void> => {
      // Vite creates the server, watching the root, before listen finds the port taken.
      const failure: Error = new Error("Port 5174 is already in use");
      const { vite, calls, configs } = recording(failure, "listen");
      await assert.rejects(
        serveInspectorPage({
          root,
          module: path.join("src", "film.ts"),
          vite,
          port: 5174,
          props: null,
        }),
        (error: unknown): boolean => error === failure,
      );
      assert.deepEqual(calls, ["create", "listen", "close"]);
      assert.deepEqual(
        configs.map((config) => fs.existsSync(path.join(config.root, config.optimizeDeps.entries[0]!))),
        [false],
      );
    });
  });
});
