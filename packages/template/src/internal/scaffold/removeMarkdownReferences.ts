/**
 * Remove one-line authored `@reference` comments outside Markdown fences,
 * without changing fenced Markdown samples.
 *
 * One pass over the lines tracks CommonMark code fences. A note between two
 * blank lines leaves one of them, so the paragraphs around it keep one blank
 * line between them.
 */
export function removeMarkdownReferences(markdown: string): string {
  const kept: string[] = [];
  let fence: IFence | null = null;
  let dropBlank: boolean = false;
  for (const line of markdown.split(/(?<=\n)/u)) {
    const content: string = lineContent(line);
    if (fence !== null) {
      if (closesFence(content, fence)) fence = null;
      kept.push(line);
      continue;
    }
    if (REFERENCE_LINE.test(content)) {
      dropBlank = kept.length !== 0 && lineContent(kept.at(-1)!) === "";
      continue;
    }
    const blank: boolean = content === "";
    if (!(dropBlank && blank)) kept.push(line);
    dropBlank = false;
    if (!blank) fence = opensFence(content);
  }
  return kept.join("");
}

interface IFence {
  character: "`" | "~";
  length: number;
}

const REFERENCE_LINE: RegExp =
  /^<!-- @reference (?:(?!-->)[^\r\n])+ -->[ \t]*$/u;

function opensFence(line: string): IFence | null {
  const match: RegExpExecArray | null =
    /^ {0,3}(`{3,}|~{3,})(.*)$/u.exec(line);
  if (match === null) return null;
  const run: string = match[1]!;
  const character: "`" | "~" = run[0] as "`" | "~";
  if (character === "`" && match[2]!.includes("`")) return null;
  return { character, length: run.length };
}

function closesFence(line: string, fence: IFence): boolean {
  const match: RegExpExecArray | null =
    /^ {0,3}(`+|~+)[ \t]*$/u.exec(line);
  return (
    match !== null &&
    match[1]![0] === fence.character &&
    match[1]!.length >= fence.length
  );
}

function lineContent(line: string): string {
  return line.replace(/(?:\r\n|\r|\n)$/u, "");
}
