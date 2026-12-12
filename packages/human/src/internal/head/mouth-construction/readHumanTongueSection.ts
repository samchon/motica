import type { IHumanTongueSection } from "./IHumanTongueSection";

/**
 * The tongue's section at a share of its length, linear between the sections
 * on either side, the nearest end's past either end.
 *
 * @param sections The sections by increasing share (`humanTongueSections`).
 * @param share Share of the length from the back (0) to the tip (1).
 * @returns The section at `share`.
 */
export function readHumanTongueSection(
  sections: readonly IHumanTongueSection[],
  share: number,
): IHumanTongueSection {
  const first: IHumanTongueSection = sections[0]!;
  const last: IHumanTongueSection = sections.at(-1)!;
  if (share <= first.share) return { ...first, share };
  if (share >= last.share) return { ...last, share };
  let k: number = 0;
  while (sections[k + 1]!.share < share) ++k;
  const a: IHumanTongueSection = sections[k]!;
  const b: IHumanTongueSection = sections[k + 1]!;
  const t: number = (share - a.share) / (b.share - a.share);
  const mix = (read: (section: IHumanTongueSection) => number): number =>
    read(a) + t * (read(b) - read(a));
  return {
    share,
    centre: mix((s: IHumanTongueSection): number => s.centre),
    up: mix((s: IHumanTongueSection): number => s.up),
    down: mix((s: IHumanTongueSection): number => s.down),
    half: mix((s: IHumanTongueSection): number => s.half),
    shoulderUp: mix((s: IHumanTongueSection): number => s.shoulderUp),
    shoulderDown: mix((s: IHumanTongueSection): number => s.shoulderDown),
  };
}
