import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { type FileHandle, mkdir, open, rename, rm } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import * as path from "node:path";
import { pipeline } from "node:stream/promises";

import type { IHumanSkinCachePlugin } from "./IHumanSkinCachePlugin";
import type { IHumanSkinCacheServer } from "./IHumanSkinCacheServer";

/** Install the same loopback archive store for both Vite page hosts. */
export function createHumanSkinCachePlugin(root: string, port: number): IHumanSkinCachePlugin {
  // One GiB per capture archive. The reader applies its own byte budget.
  const maximumBytes: number = 1024 ** 3;
  const directory: string = path.join(root, "node_modules", ".cache", "automovie", "human-skin");
  const host: string = `127.0.0.1:${port}`;
  function configure(server: IHumanSkinCacheServer): void {
    server.middlewares.use("/__automovie/human-skin", (req: IncomingMessage, res: ServerResponse): void => {
      res.setHeader("Cache-Control", "no-store");
      serve(req, res).catch((error: unknown): void => {
        if (res.headersSent) res.destroy();
        else {
          res.statusCode = req.method === "GET" &&
            (error as NodeJS.ErrnoException).code === "ENOENT" ? 204 : 500;
          res.end();
        }
      });
    });
  }
  function acceptable(size: number): boolean {
    // An archive includes at least an eight-byte prefix and a SHA-256 trailer.
    return Number.isSafeInteger(size) && size >= 40 && size <= maximumBytes;
  }
  async function serve(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const match: RegExpExecArray | null = /^\/(v[1-9]\d{0,8})\/([0-9a-f]{64})$/u.exec(req.url ?? "");
    if (match === null || req.headers.host !== host ||
        req.headers["sec-fetch-site"] !== "same-origin" ||
        (req.method === "PUT" && req.headers.origin !== `http://${host}`)) {
      res.statusCode = 403;
      res.end();
      return;
    }
    const folder: string = path.join(directory, match[1]!);
    const file: string = path.join(folder, match[2]!);
    if (req.method === "GET") {
      // Measure and stream the same file even if another page replaces it.
      const entry: FileHandle = await open(file, "r");
      try {
        const size: number = (await entry.stat()).size;
        if (!acceptable(size)) {
          res.statusCode = 204;
          res.setHeader("X-AutoMovie-Skin-Refusal", "size");
          res.end();
          return;
        }
        res.setHeader("Content-Type", "application/octet-stream");
        res.setHeader("Content-Length", size);
        await pipeline(entry.createReadStream(), res);
      } finally {
        await entry.close();
      }
      return;
    }
    if (req.method !== "PUT") {
      res.statusCode = 405;
      res.end();
      return;
    }
    const length: number = Number(req.headers["content-length"]);
    if (!acceptable(length)) {
      res.statusCode = 413;
      res.end();
      return;
    }
    // A failed upload leaves the previous complete archive available.
    await mkdir(folder, { recursive: true });
    const upload: string = path.join(folder, randomUUID());
    try {
      await pipeline(req, createWriteStream(upload, { flags: "wx" }));
      await rename(upload, file);
    } finally {
      await rm(upload, { force: true });
    }
    res.statusCode = 204;
    res.end();
  }
  return {
    name: "automovie-human-skin",
    configureServer: configure,
    configurePreviewServer: configure,
  };
}
