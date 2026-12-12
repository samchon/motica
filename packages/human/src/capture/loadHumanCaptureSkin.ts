import type {
  IAutoMovieConstructionRealization,
  IAutoMovieHumanPreparedSkin,
  IAutoMovieHumanSegmentFrame,
} from "@automovie/interface";

import { AutoMovieHumanPreparedSkin } from "../skeleton/AutoMovieHumanPreparedSkin";

/**
 * Reuse the local CLI host's preparation across capture and inspection pages.
 * A cache failure cannot change the figure. A cold run replaces a damaged
 * entry and reports the cost of both preparing and saving it.
 */
export async function loadHumanCaptureSkin(
  mesh: IAutoMovieConstructionRealization.IMesh,
  frames: ReadonlyMap<string, IAutoMovieHumanSegmentFrame>,
  options: AutoMovieHumanPreparedSkin.IPrepareOptions,
): Promise<IAutoMovieHumanPreparedSkin> {
  if (typeof location === "undefined" || location.hostname !== "127.0.0.1")
    return AutoMovieHumanPreparedSkin.prepare(mesh, frames, options);
  // The local capture host accepts up to one GiB per archive.
  const maximumBytes: number = 1024 ** 3;
  const start: number = performance.now();
  // The last phase remains visible if a page times out before the final report.
  function phase(name: string): void {
    console.info("human.skin.stage " + JSON.stringify({
      phase: name,
      elapsedMs: performance.now() - start,
    }));
  }
  phase("hash");
  const hashStart: number = performance.now();
  const identity: string = AutoMovieHumanPreparedSkin.identity(mesh, frames, options);
  const hashMs: number = performance.now() - hashStart;
  const url: string = `/__automovie/human-skin/v${AutoMovieHumanPreparedSkin.version}/${identity.slice(7)}`;
  let prepareCalls: number = 0;
  let prepareMs: number = 0;
  let bytes: number = 0;
  let writable: boolean = false;
  let status: string = "unavailable";
  function report(result: IAutoMovieHumanPreparedSkin): IAutoMovieHumanPreparedSkin {
    console.info("human.skin.cache " + JSON.stringify({
      identity, status, hashMs, prepareCalls, prepareMs, bytes,
      totalMs: performance.now() - start,
    }));
    return result;
  }
  try {
    phase("lookup");
    const response: Response = await fetch(url, { cache: "no-store" });
    if (response.status === 204) {
      writable = true;
      if (response.headers.get("X-AutoMovie-Skin-Refusal") === "size")
        status = "invalid stored size";
    } else if (response.ok && response.headers.get("Content-Type") === "application/octet-stream") {
      writable = true;
      const length: number = Number(response.headers.get("Content-Length"));
      if (!Number.isSafeInteger(length) || length <= 0 || length > maximumBytes) {
        await response.body?.cancel();
        throw new Error("Invalid prepared skin download size");
      }
      const archive: Uint8Array = new Uint8Array(await response.arrayBuffer());
      bytes = archive.byteLength;
      phase("decode");
      const restored: IAutoMovieHumanPreparedSkin =
        AutoMovieHumanPreparedSkin.decode(archive, identity, maximumBytes);
      status = "hit";
      return report(restored);
    }
  } catch (error) {
    status = `read failed: ${String(error)}`;
  }
  phase("prepare");
  const begin: number = performance.now();
  ++prepareCalls;
  const prepared: IAutoMovieHumanPreparedSkin = AutoMovieHumanPreparedSkin.prepare(
    mesh, frames, options,
  );
  prepareMs = performance.now() - begin;
  if (writable) {
    try {
      phase("encode");
      // Chromium 148.0.7778.96, inspector_network_agent.cc, FormDataToString
      // copies raw bytes into both text and binary DevTools messages. A Blob
      // keeps the archive out of those messages while preserving its length.
      const archive: Blob = new Blob([
        AutoMovieHumanPreparedSkin.encode(prepared, identity, maximumBytes),
      ]);
      bytes = archive.size;
      phase("upload");
      const saved: Response = await fetch(url, { method: "PUT", body: archive });
      if (!saved.ok) throw new Error(`HTTP ${saved.status}`);
      status = status === "unavailable" ? "stored" : `replaced: ${status}`;
    } catch (error) {
      status = `write failed: ${String(error)}`;
    }
  }
  return report(prepared);
}
