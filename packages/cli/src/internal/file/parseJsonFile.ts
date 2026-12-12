/**
 * Parse a JSON file's text, naming the file when the text is not JSON, since
 * the parser's own error names no file. A missing file already names its path
 * through Node's `ENOENT` error, so only the parse needs the name.
 *
 * @param text The file's contents.
 * @param file The file's path as the error names it.
 * @returns The parsed value.
 * @throws If the text is not JSON, with the parser's error as its cause.
 */
export function parseJsonFile(text: string, file: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`${file} is not JSON`, { cause: error });
  }
}
