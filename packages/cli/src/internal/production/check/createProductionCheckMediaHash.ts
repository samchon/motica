import type { BigIntStats } from "node:fs";
import * as fs from "node:fs/promises";

import { hashFile } from "../../file/hashFile";

/**
 * Reuse a media digest within one verification while the file identity is
 * unchanged.
 */
export function createProductionCheckMediaHash(): (
  file: string,
) => Promise<string> {
  const cache: Map<string, IMediaDigest> = new Map();
  return async (file: string): Promise<string> => {
    const before: string = await fingerprint(file);
    const retained: IMediaDigest | undefined = cache.get(file);
    if (retained?.stamp === before) return retained.digest;
    const digest: string = await hashFile(file);
    if ((await fingerprint(file)) !== before)
      throw new Error(
        `The media file changed while verifying its bytes: ${file}. Run check again.`,
      );
    cache.set(file, { stamp: before, digest });
    return digest;
  };
}

async function fingerprint(file: string): Promise<string> {
  const info: BigIntStats = await fs.stat(file, { bigint: true });
  return `${info.dev}:${info.ino}:${info.size}:${info.mtimeNs}:${info.ctimeNs}`;
}

/** A digest and the file identity it was read under. */
interface IMediaDigest {
  /** Device, inode, size and modification and change times. */
  stamp: string;
  /**
   * The lowercase SHA-256 of the file's bytes.
   *
   * @pattern ^[0-9a-f]{64}$
   */
  digest: string;
}
