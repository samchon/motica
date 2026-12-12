import type {
  IAutoMovieSemanticMask,
  IAutoMovieSemanticMaskEntry,
  IAutoMovieSemanticMaskResolution,
} from "@automovie/interface";

export function resolveSemanticMask(
  mask: IAutoMovieSemanticMask,
  color: string,
): IAutoMovieSemanticMaskResolution | null {
  const normalized: string = color.toUpperCase();
  let entry: IAutoMovieSemanticMaskEntry | undefined;
  for (let index: number = mask.entries.length - 1; index >= 0; index--) {
    const candidate: IAutoMovieSemanticMaskEntry | undefined = mask.entries[index];
    if (candidate?.color !== normalized) continue;
    entry = candidate;
    break;
  }
  if (entry === undefined) return null;
  if (entry.owner === null) return { entry, ancestors: [] };
  const byId: Map<string, IAutoMovieSemanticMaskEntry> = new Map();
  for (const item of mask.entries) byId.set(item.id, item);
  const ancestors: IAutoMovieSemanticMaskEntry[] = [];
  const seen: Set<string> = new Set<string>([entry.id]);
  let owner: string | null = entry.owner;
  while (owner !== null && !seen.has(owner)) {
    seen.add(owner);
    const next: IAutoMovieSemanticMaskEntry | undefined = byId.get(owner);
    if (next === undefined) break;
    ancestors.push(next);
    owner = next.owner;
  }
  return { entry, ancestors };
}
