import { readRasterSheetScale } from "./readRasterSheetScale";

/**
 * The lines a caption takes under a sheet cell of the given size: its words in
 * order, as many to a line as the stamp fits in the cell's width, a word longer
 * than a line broken across lines.
 *
 * The raster font draws camera-option separators as blanks, so they also
 * separate words during wrapping.
 */
export function wrapRasterSheetCaption(
  caption: string,
  cellWidth: number,
  cellHeight: number,
): string[] {
  const scale: number = readRasterSheetScale(cellHeight);
  const room: number = Math.max(
    1,
    Math.floor((cellWidth - 3 * scale) / (4 * scale)),
  );
  const lines: string[] = [];
  let line: string = "";
  for (const word of caption
    .split(/[ @=]+/u)
    .filter((part: string): boolean => part !== "")) {
    for (let rest: string = word; rest !== ""; ) {
      const joined: string = line === "" ? rest : `${line} ${rest}`;
      if (joined.length <= room) {
        line = joined;
        rest = "";
      } else if (line !== "") {
        lines.push(line);
        line = "";
      } else {
        lines.push(rest.slice(0, room));
        rest = rest.slice(room);
      }
    }
  }
  if (line !== "" || lines.length === 0) lines.push(line);
  return lines;
}
