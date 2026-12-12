import type { IAutoMovieSceneCollision } from "@automovie/interface";

/**
 * Bring film-clock role permissions onto a layer's clock at a placed sample
 * or certified motion cell. An authored layer window remains authoritative
 * for its pair.
 */
export function contactAllowancesAtLayer(
  local: readonly IAutoMovieSceneCollision.IAllowance[] | undefined,
  film: readonly IAutoMovieSceneCollision.IAllowance[] | undefined,
  offset: number,
  firstSecond: number,
  lastSecond: number = firstSecond,
): readonly IAutoMovieSceneCollision.IAllowance[] {
  const authored: readonly IAutoMovieSceneCollision.IAllowance[] = local ?? [];
  if (!film?.length) return authored;
  return [
    ...authored,
    ...film.filter((role) => !authored.some((named) =>
      named.startSeconds <= lastSecond && named.endSeconds > firstSecond &&
      ((role.first === named.first && role.second === named.second) ||
        (role.first === named.second && role.second === named.first)),
    )).map((role) =>
      offset === 0 ? role : {
        ...role,
        startSeconds: role.startSeconds + offset,
        endSeconds: role.endSeconds + offset,
      },
    ),
  ];
}
