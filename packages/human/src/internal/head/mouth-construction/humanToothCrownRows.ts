import { HUMAN_MOUTH_ROUNDED_END } from "./HUMAN_MOUTH_ROUNDED_END";
import type { IHumanToothCrownSections } from "./IHumanToothCrownSections";

/**
 * Sections above the gum shared by the occlusion hull and the source loft.
 * They include the narrowing rows before the tip, excluding its zero radius.
 *
 * @param crown Held crown sections from the cervical plane.
 * @param height Distance to the tooth tip along its axis, mm.
 * @returns Height, half width, labial and lingual reaches, mm.
 */
export function humanToothCrownRows(
  crown: IHumanToothCrownSections,
  height: number,
): [number, number, number, number][] {
  const [above, half, labial, lingual] = crown.held.at(-1)!;
  return [
    ...crown.held,
    ...[...HUMAN_MOUTH_ROUNDED_END].reverse().map(
      ([share, reach]: readonly [number, number]): [number, number, number, number] => [
        height - share * (height - above),
        half * reach,
        labial * reach,
        lingual * reach,
      ],
    ),
  ];
}
