import { AutoMovieEnginePhysicalPlayback } from "@automovie/engine";
import type { IAutoMoviePhysicalPlayback } from "@automovie/interface";
import assert from "node:assert/strict";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { describe, test } from "vitest";

import { runProductionPhysics } from "./runProductionPhysics";

/*
 * One unit sphere rests in free space for three 1/30 s steps. The module
 * counts its evaluations on `globalThis`, so a case can tell a refusal before
 * import from one after it.
 */
const INPUT: string = `
globalThis.automoviePhysicsImports = (globalThis.automoviePhysicsImports ?? 0) + 1;
const origin = { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
const inertia = (2 / 5) * 0.1 ** 2;
export function createPhysicalInput() {
  return {
    duration: 0.1,
    rate: 30,
    substeps: 1,
    gravity: { x: 0, y: 0, z: 0 },
    floor: -100,
    floorBounds: { min: { x: -1, z: -1 }, max: { x: 1, z: 1 }, thickness: 1 },
    bodies: [{
      id: "ball",
      profile: {
        id: "ball",
        mass: 1,
        centerOfMass: { x: 0, y: 0, z: 0 },
        materials: [{ id: "m", friction: 0.3, restitution: 0.1, compliance: 0, damping: 0 }],
        provenance: "Unit sphere.",
        joints: [],
        segments: [{
          bone: "root",
          mass: 1,
          neutral: origin,
          centerOfMass: { x: 0, y: 0, z: 0 },
          inertia: { x: inertia, y: inertia, z: inertia },
          inertiaRotation: origin.rotation,
          shapes: [{ id: "ball", material: "m", transform: origin, kind: "sphere", radius: 0.1 }],
        }],
      },
      mode: { kind: "simulated" },
      targets: Array.from({ length: 4 }, () => ({ strength: 0, dynamicSegments: ["root"], segments: { root: origin } })),
      rootStiffness: 0,
      rootDamping: 0,
      maximumRootForce: 0,
      complianceDuration: 0,
      complianceStrength: 0,
    }],
    impulses: [],
    checkpointEvery: 30,
    yieldEvery: 30,
    maximumSteps: 3,
    maximumSegments: 1,
  };
}
`;

declare global {
  // eslint-disable-next-line no-var
  var automoviePhysicsImports: number | undefined;
}

interface IManifest {
  identity: string;
  protocol: number;
  duration: number;
  rate: number;
  bytes: number;
}

describe("runProductionPhysics", () => {
  test("writes the archive and a manifest that describes it", async () => {
    await withProduction(async (root: string): Promise<void> => {
      const result = await runProductionPhysics(root, ["input.mjs", "out/ball.amphys"]);
      assert(result.success);
      const text = result.value;
      const archive: Buffer = await fs.readFile(path.join(root, "out", "ball.amphys"));
      assert.equal(await fs.readFile(path.join(root, "out", "ball.amphys.json"), "utf8"), text);
      const manifest: IManifest = JSON.parse(text);
      assert.deepEqual(Object.keys(manifest), ["identity", "protocol", "duration", "rate", "bytes"]);
      assert.equal(manifest.duration, 0.1);
      assert.equal(manifest.rate, 30);
      assert.equal(manifest.bytes, archive.length);
      // The archive loads under the identity the manifest names.
      const decoded = await AutoMovieEnginePhysicalPlayback.decode(
        new Uint8Array(archive),
        manifest.identity,
        { maximumBytes: archive.length, maximumFrames: 4, maximumSegments: 1 },
      );
      assert(decoded.success);
      const playback: IAutoMoviePhysicalPlayback = decoded.value;
      assert.equal(playback.identity, manifest.identity);
    });
  });

  test("refuses an archive over the given byte budget", async () => {
    await withProduction(async (root: string): Promise<void> => {
      const result = await runProductionPhysics(root, ["input.mjs", "ball.amphys", "16"]);
      assert(!result.success);
      assert.equal(result.errors[0]!.domain, "physical-playback");
      assert.equal(result.errors[0]!.kind, "budget");
      assert(result.value !== null);
      assert.equal(result.value.end, 0.1);
      assert.equal(result.value.frames.length, 4);
      await assert.rejects(fs.access(path.join(root, "ball.amphys")), { code: "ENOENT" });
      await assert.rejects(fs.access(path.join(root, "ball.amphys.json")), { code: "ENOENT" });
    });
  });

  test("refuses missing or extra arguments and a budget that is not a whole number before importing", async () => {
    await withProduction(async (root: string): Promise<void> => {
      for (const args of [[], ["input.mjs"], ["input.mjs", "ball.amphys", "64", "extra"]])
        await assert.rejects(runProductionPhysics(root, args), {
          message: "Usage: automovie physics <input-module.ts> <output.amphys> [maximum-bytes]",
        });
      for (const limit of ["", "0", "-1", "abc", "1.5", "1e6", "0x10", " 64", "064", String(2 ** 53)])
        await assert.rejects(runProductionPhysics(root, ["input.mjs", "ball.amphys", limit]), {
          message: `Physics maximum-bytes "${limit}" must be a whole number from 1 to ${Number.MAX_SAFE_INTEGER}`,
        });
      assert.equal(globalThis.automoviePhysicsImports, undefined);
    });
  });

  test("refuses a module without createPhysicalInput", async () => {
    await withProduction(async (root: string): Promise<void> => {
      await fs.writeFile(path.join(root, "empty.mjs"), "export const nothing = 1;\n");
      await assert.rejects(runProductionPhysics(root, ["empty.mjs", "ball.amphys"]), {
        message: "Input module must export createPhysicalInput().",
      });
    });
  });
});

async function withProduction(run: (root: string) => Promise<void>): Promise<void> {
  const root: string = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "automovie-physics-")));
  globalThis.automoviePhysicsImports = undefined;
  try {
    await fs.writeFile(path.join(root, "package.json"), '{"name":"film","type":"module"}');
    await fs.writeFile(path.join(root, "input.mjs"), INPUT);
    await run(root);
  } finally {
    globalThis.automoviePhysicsImports = undefined;
    await fs.rm(root, { recursive: true, force: true });
  }
}
