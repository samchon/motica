import { hashFile } from "./hashFile";
import { readErrorCode } from "./readErrorCode";

/** Hash present bytes and preserve a missing file as a distinct observation. */
export async function hashPresentFile(file: string): Promise<string | null> {
  try {
    return await hashFile(file);
  } catch (error) {
    if (readErrorCode(error) === "ENOENT") return null;
    throw error;
  }
}
