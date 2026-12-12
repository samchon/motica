import { AutoMovieEngineRigidTransform } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IHumanBoardSites } from "./IHumanBoardSites";

/** Bind a board's paired site readers, with one shared root read for rigid boards. */
export function prepareHumanBoardSites(
  board: IAutoMovieMotionHumanPropReader,
  first: string,
  second: string,
  missing?: string[],
): ((film: number) => IAutoMovieResult<IHumanBoardSites, IAutoMovieMotionError, null>) | undefined {
  type IBoardSites = IAutoMovieResult<IHumanBoardSites, IAutoMovieMotionError, null>;
  const sites: readonly IAutoMovieAffordance[] = board.prop.affordances ?? [];
  const a: IAutoMovieAffordance | undefined = sites.find(
    (site: IAutoMovieAffordance): boolean => site.id === first,
  );
  const b: IAutoMovieAffordance | undefined = sites.find(
    (site: IAutoMovieAffordance): boolean => site.id === second,
  );
  if (a === undefined || b === undefined) {
    if (a === undefined) missing?.push(first);
    if (b === undefined) missing?.push(second);
    return undefined;
  }
  if (board.prepareSites !== undefined) {
    // One call reads a rigid board's frame once for both sites.
    const read: ReturnType<typeof board.prepareSites> = board.prepareSites([first, second]);
    return (film: number): IBoardSites => {
      const sites: ReturnType<typeof read> = read(film);
      if (!sites.success) return { ...sites, value: null };
      return { ...sites, value: { first: sites.value[0]!, second: sites.value[1]! } };
    };
  }
  if (board.prepareSite !== undefined) {
    const readA: ReturnType<typeof board.prepareSite> = board.prepareSite(first);
    const readB: ReturnType<typeof board.prepareSite> = board.prepareSite(second);
    return (film: number): IBoardSites => {
      const front: ReturnType<typeof readA> = readA(film);
      const rear: ReturnType<typeof readB> = readB(film);
      if (!front.success || !rear.success)
        return withContactWarnings<IBoardSites>({
          success: false,
          value: null,
          errors: [...(front.success ? [] : front.errors), ...(rear.success ? [] : rear.errors)],
        }, front, rear);
      return withContactWarnings<IBoardSites>({
        ...rear, value: { first: front.value, second: rear.value },
      }, front);
    };
  }
  const localA: IAutoMovieRigidTransform = {
    position: a.frame.translation,
    rotation: a.frame.rotation,
  };
  const localB: IAutoMovieRigidTransform = {
    position: b.frame.translation,
    rotation: b.frame.rotation,
  };
  return (film: number): IBoardSites => {
    const world: ReturnType<typeof AutoMovieEngineRigidTransform.prepareCompose> = AutoMovieEngineRigidTransform.prepareCompose(
      board.frame(film),
    );
    return { success: true, value: { first: world(localA), second: world(localB) } };
  };
}
