import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanOralAnatomy,
  IAutoMovieHumanOralCavitySection,
  IAutoMovieHumanTongueRest,
} from "@automovie/interface";

import type { IHumanTongueSection } from "../head/mouth-construction/IHumanTongueSection";
import { humanTongueSections } from "../head/mouth-construction/humanTongueSections";
import { readHumanTongueSection } from "../head/mouth-construction/readHumanTongueSection";
import type { IHumanVisemeTongueLandmarks } from "./IHumanVisemeTongueLandmarks";
import type { IHumanVisemeTongueContact } from "./IHumanVisemeTongueContact";

/**
 * Locate the tip and molar dorsum at rest and their contact places in metres.
 * The roof between cavity sections follows the line through their tops.
 */
export function humanVisemeTongueLandmarks(
  tongue: IAutoMovieHumanTongueRest,
  mouth: Pick<IAutoMovieHumanOralAnatomy, "edge" | "ridge" | "palate" | "cavity">,
): IHumanVisemeTongueLandmarks {
  const sections: IHumanTongueSection[] = humanTongueSections(tongue);
  const length: number = tongue.tip - tongue.back;
  const molars: IHumanTongueSection = readHumanTongueSection(
    sections,
    (tongue.molars - tongue.back) / length,
  );
  const points: Record<IHumanVisemeTongueContact["point"], AutoMovieVector3Tuple> = {
    tip: [tongue.tip / 1000, sections.at(-1)!.centre / 1000, 0],
    dorsum: [tongue.molars / 1000, (molars.centre + molars.up) / 1000, 0],
  };

  // The palate's lining on the midline: the cavity's sections' tops.
  const roof: [number, number][] = mouth.cavity
    .map((s: IAutoMovieHumanOralCavitySection): [number, number] => [s.x, s.y + s.up])
    .sort((a: [number, number], b: [number, number]): number => a[0] - b[0]);
  function roofAt(x: number): number {
    if (x <= roof[0]![0]) return roof[0]![1];
    if (x >= roof.at(-1)![0]) return roof.at(-1)![1];
    const k: number = roof.findIndex((p: [number, number]): boolean => p[0] > x) - 1;
    const [x0, y0] = roof[k]!;
    const [x1, y1] = roof[k + 1]!;
    return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  const between: number = (mouth.ridge[0] + mouth.palate[0]) / 2;
  const places: Record<IHumanVisemeTongueContact["place"], AutoMovieVector3Tuple> = {
    edge: [mouth.edge[0] / 1000, mouth.edge[1] / 1000, 0],
    ridge: [mouth.ridge[0] / 1000, mouth.ridge[1] / 1000, 0],
    postalveolar: [between / 1000, roofAt(between) / 1000, 0],
    palate: [tongue.molars / 1000, roofAt(tongue.molars) / 1000, 0],
  };
  return { points, places };
}
