/**
 * Every authored path has at least one nonblank segment and no implicit
 * trimming.
 */
export function environmentPathError(value: string, path: string): string | undefined {
  if (
    value
      .split("/")
      .some(
        (segment: string): boolean =>
          !segment.length || segment.trim() !== segment,
      )
  )
    return `${path}: invalid environment path "${value}"`;
  return undefined;
}
