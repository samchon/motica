import { AutoMovieIngestFont } from "@automovie/ingest";
import type { IAutoMovieConstraintError, IAutoMovieFont, IAutoMovieResult } from "@automovie/interface";

import type { IAutoMovieRenderTypographyDecodeFontSourcesProps } from "../../typography/IAutoMovieRenderTypographyDecodeFontSourcesProps";
import { BASE64_PATTERN } from "./BASE64_PATTERN";
import { fontSourceFinding } from "./fontSourceFinding";

/**
 * Decode fonts by source id before drawing the shot.
 *
 * Verify embedded SHA-256 digests with Web Crypto in a secure context.
 * Project assets require a host reader that verifies their ledger digest.
 * Retain independently decoded fonts when a later source refuses.
 */
export async function decodeFontSources(
  props: IAutoMovieRenderTypographyDecodeFontSourcesProps,
): Promise<IAutoMovieResult<Map<string, IAutoMovieFont>, IAutoMovieConstraintError, Map<string, IAutoMovieFont> | null>> {
  const fonts: Map<string, IAutoMovieFont> = new Map();
  const seen: Set<string> = new Set();
  const errors: IAutoMovieConstraintError[] = [];
  for (const [index, source] of props.sources.entries()) {
    const path: string = `$input.sources[${index}]`;
    if (seen.has(source.id)) {
      errors.push(fontSourceFinding(`${path}.id`, source.id, "One source for each font ID.",
        `Font source "${source.id}" is listed twice`, "Assign every font a distinct source ID."));
      continue;
    }
    seen.add(source.id);

    let bytes: Uint8Array;
    if (source.kind === "embedded") {
      if (!BASE64_PATTERN.test(source.data) || source.data.length === 0) {
        errors.push(fontSourceFinding(`${path}.data`, { id: source.id, length: source.data.length },
          "A nonempty padded standard base64 font source.", `Embedded font "${source.id}" data is not padded standard base64`,
          "Re-encode the exact font bytes using padded standard base64."));
        continue;
      }
      // Decoded into a buffer of its own, which `digest` takes as a source.
      const decoded: Uint8Array<ArrayBuffer> = Uint8Array.from(
        atob(source.data),
        (character: string): number => character.charCodeAt(0),
      );
      bytes = decoded;
      const hash: Uint8Array = new Uint8Array(
        await globalThis.crypto.subtle.digest("SHA-256", decoded),
      );
      const digest: string = `sha256:${Array.from(
        hash,
        (byte: number): string => byte.toString(16).padStart(2, "0"),
      ).join("")}`;
      if (digest !== source.digest) {
        errors.push(fontSourceFinding(`${path}.digest`, { recorded: source.digest, measured: digest },
          "The recorded SHA-256 of the embedded font bytes.",
          `Embedded font "${source.id}" bytes hash to ${digest}, not its recorded digest ${source.digest}`,
          "Restore the verified font bytes and their matching digest."));
        continue;
      }
    } else {
      if (props.readAsset === undefined) {
        errors.push(fontSourceFinding(`${path}.asset`, source.asset, "An asset reader for the project font ledger.",
          `Font source "${source.id}" names asset "${source.asset}" but no asset reader was supplied`,
          "Supply the project's verified font asset reader."));
        continue;
      }
      try {
        bytes = await props.readAsset(source.asset);
      } catch (error) {
        const cause: Error = new Error(`Font source "${source.id}" cannot read asset "${source.asset}": ${error instanceof Error ? error.message : String(error)}`, { cause: error });
        errors.push(fontSourceFinding(`${path}.asset`, cause, "Readable verified font asset bytes.", cause.message,
          "Restore the referenced font asset or correct its ledger entry."));
        continue;
      }
    }

    try {
      fonts.set(source.id, AutoMovieIngestFont.decode(bytes));
    } catch (error) {
      const cause: Error = new Error(`Font source "${source.id}" cannot be decoded: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
      errors.push(fontSourceFinding(path, cause, "Font bytes supported by the ingestion decoder.", cause.message,
        "Use a supported font from the verified project source."));
    }
  }
  return errors.length === 0
    ? { success: true, value: fonts }
    : { success: false, value: fonts.size === 0 ? null : fonts, errors };
}
