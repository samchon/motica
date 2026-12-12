import type { IAutoMovieHumanWeb } from "@automovie/interface";

/** An angle slot on a child section, owned by a parent vertex or a web. */
export interface IHumanWebSequenceItem {
  v: number | null;
  web: IAutoMovieHumanWeb | null;
}
