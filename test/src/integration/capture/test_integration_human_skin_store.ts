import { AutoMovieCliInspect, type AutoMovieCliInspectTypes } from "automovie";
import { build } from "esbuild";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFile, rm, truncate } from "node:fs/promises";
import { createRequire } from "node:module";
import * as path from "node:path";
import { chromium, type Browser, type Page, type Request, type Route } from "playwright";

import { repositoryRoot } from "../../internal/evidence/repositoryRoot";

/**
 * Verify the archive store through the Human package's Vite server. The
 * host transports opaque bytes. The skin owns the format and integrity.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Exercises misses, publication, recovery, version isolation, refused requests and a second load in Chromium.
 * @evidence contracts/development/testing.md#behavioral-verification Opens the CLI Inspector host, sends HTTP requests and loads a synthetic skin twice in Playwright.
 * @evidence contracts/development/testing.md#independent-expectations A file read and a fresh request must return the submitted bytes. The second load must run zero preparation stages. Playwright must see one upload without receiving a copy of its payload.
 */
export async function test_integration_human_skin_store(): Promise<void> {
  const root: string = path.join(repositoryRoot(), "packages", "human");
  const load: NodeJS.Require = createRequire(path.join(root, "package.json"));
  const vite: { createServer(config: object): Promise<unknown> } = load("vite");
  const key: string = randomBytes(32).toString("hex");
  const file: string = path.join(root, "node_modules", ".cache", "automovie", "human-skin", "v1", key);
  const page: AutoMovieCliInspectTypes.ServedPage = await AutoMovieCliInspect.servePage({
    root,
    module: "src/executable/subjects.ts",
    port: null,
    props: null,
    // The test bundles only the capture loader and a small skin.
    vite: {
      createServer: (config: object): Promise<unknown> =>
        vite.createServer({ ...config, optimizeDeps: { noDiscovery: true, include: [] } }),
    },
  });
  try {
    const headers: Record<string, string> = {
      "Sec-Fetch-Site": "same-origin",
      Origin: new URL(page.url).origin,
    };
    const url: string = `${page.url}__automovie/human-skin/v1/${key}`;
    assert.equal((await fetch(url, { headers })).status, 204);
    const bytes: Uint8Array<ArrayBuffer> = new Uint8Array(randomBytes(128));
    const put: RequestInit = { method: "PUT", headers, body: bytes };
    assert.equal((await fetch(url, put)).status, 204);
    assert.deepEqual(new Uint8Array(await readFile(file)), bytes);
    assert.equal((await fetch(url.replace("/v1/", "/v2/"), { headers })).status, 204);
    assert.equal((await fetch(url, {
      ...put,
      headers: { ...headers, Origin: "https://example.org" },
      body: new Uint8Array(128),
    })).status, 403);
    assert.equal((await fetch(url + ".invalid", put)).status, 403);
    assert.equal((await fetch(url, { ...put, body: new Uint8Array(39) })).status, 413);
    const hit: Response = await fetch(url, { headers });
    assert.equal(hit.status, 200);
    assert.deepEqual(new Uint8Array(await hit.arrayBuffer()), bytes);
    // Extend the file by its length alone, without sending a GiB over HTTP.
    await truncate(file, 1024 ** 3 + 1);
    const invalid: Response = await fetch(url, { headers });
    assert.equal(invalid.status, 204);
    assert.equal(invalid.headers.get("X-AutoMovie-Skin-Refusal"), "size");
    bytes[0] = bytes[0]! ^ 1;
    assert.equal((await fetch(url, put)).status, 204);
    assert.deepEqual(new Uint8Array(await readFile(file)), bytes);
    const recovered: Response = await fetch(url, { headers });
    assert.equal(recovered.status, 200);
    assert.deepEqual(new Uint8Array(await recovered.arrayBuffer()), bytes);
    const script: string = (await build({
      entryPoints: [path.resolve(__dirname, "../../internal/skin/loadHumanSkinTube.ts")],
      platform: "browser",
      format: "iife",
      globalName: "Tube",
      bundle: true,
      write: false,
      define: { "process.env.NODE_ENV": '"production"' },
    })).outputFiles[0]!.text;
    const browser: Browser = await chromium.launch();
    let stored: string | undefined;
    try {
      const tab: Page = await browser.newPage();
      // Give the fixture the host's origin without loading the Inspector UI.
      await tab.route(page.url, (route: Route): Promise<void> =>
        route.fulfill({ contentType: "text/html", body: "<html></html>" }), { times: 1 });
      await tab.goto(page.url);
      await tab.addScriptTag({ content: script });
      const uploads: number[] = [];
      tab.on("request", (request: Request): void => {
        if (request.method() !== "PUT") return;
        const match: RegExpExecArray | null = /^\/__automovie\/human-skin\/(v\d+)\/([0-9a-f]{64})$/u.exec(new URL(request.url()).pathname);
        if (match === null) return;
        stored = path.join(root, "node_modules", ".cache", "automovie", "human-skin", match[1]!, match[2]!);
        uploads.push(request.postDataBuffer()?.byteLength ?? 0);
      });
      const loadTube: string = `Tube.loadHumanSkinTube("${key}")`;
      const [coordinates, stages]: [number, number] = await tab.evaluate<[number, number]>(loadTube);
      assert.ok(coordinates > 0 && stages > 0);
      assert.deepEqual(await tab.evaluate<[number, number]>(loadTube), [coordinates, 0]);
      // The Inspector must not copy the archive into Playwright's messages.
      // One PUT, with the payload available only on the host, covers both reads.
      assert.deepEqual(uploads, [0]);
      assert.ok(stored !== undefined && (await readFile(stored)).length > 40);
    } finally {
      try {
        await browser.close();
      } finally {
        if (stored !== undefined) await rm(stored, { force: true });
      }
    }
  } finally {
    try {
      await page.close();
    } finally {
      await rm(file, { force: true });
    }
  }
}
