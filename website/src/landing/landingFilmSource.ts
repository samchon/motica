import { formatSceneChain } from "@automovie/gallery";
import type { IScene, ISceneChainNames } from "@automovie/gallery";

import { SceneChainNames } from "../scenes/package/SceneChainNames";
import type { ILandingFilm } from "./ILandingFilm";

/** Read the public SDK chains for the beats the landing page shows. */
export function landingFilmSource(scene: IScene, film: ILandingFilm): readonly string[][] {
  if (scene.id !== film.scene || scene.composition === null)
    throw new Error(`${film.scene} needs a composed landing scene`);
  const { performers } = scene.composition;
  const { rows }: Pick<ISceneChainNames, "rows" | "mutuals"> = SceneChainNames.actions(scene.composition);
  const cursor: Map<string, number> = new Map(performers.map(({ subject }) => [subject, 0]));
  const beats: Map<string, ILandingFilm.IBeat> = new Map(film.beats.map((beat) => [beat.anchor, beat]));
  let previous: string | undefined;
  const sources: string[][] = film.modules.map(({ file, beats: anchors }): string[] => {
    const module: string | undefined = /\/([A-Za-z_]\w*)\.ts$/u.exec(file)?.[1];
    if (module === undefined) throw new Error(`Invalid landing scene module ${file}`);
    const selected: ILandingFilm.IBeat[] = anchors.map((anchor): ILandingFilm.IBeat => {
      const beat: ILandingFilm.IBeat | undefined = beats.get(anchor);
      if (beat === undefined) throw new Error(`${file} names an absent beat ${anchor}`);
      return beat;
    });
    const chains = performers.map(({ subject, actions }) => {
      const from: number = cursor.get(subject)!;
      let next: number = from;
      for (const beat of selected) {
        const span: [number, number] | undefined = beat.spans[subject];
        if (span === undefined || span[0] !== next || span[1] < next || span[1] >= actions.length)
          throw new Error(`Landing beat ${beat.anchor} must start ${subject}'s chain at action ${next}`);
        next = span[1] + 1;
      }
      cursor.set(subject, next);
      return { subject, actions: actions.slice(from, next) };
    });
    const comments: string[] = [
      "/**",
      ...selected.flatMap(({ anchor, text }) => [` * @evidence ${film.file}#${anchor}`, ` *   ${text}`]),
      " */",
    ];
    const source: string[] = formatSceneChain.excerpt(chains, rows, module, previous, comments);
    previous = module;
    return source;
  });
  for (const { subject, actions } of performers)
    if (cursor.get(subject) !== actions.length)
      throw new Error(`The landing screenplay leaves out some of ${subject}'s actions`);
  return sources;
}
