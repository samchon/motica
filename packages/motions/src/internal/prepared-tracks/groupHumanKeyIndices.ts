/** Group equal key inputs in first-use order before any pose or fit is computed. */
export function groupHumanKeyIndices<Key>(
  values: readonly Key[],
): ReadonlyMap<Key, readonly number[]> {
  const groups: Map<Key, number[]> = new Map(
    values.map((value: Key): [Key, number[]] => [value, []]),
  );
  for (const [index, value] of values.entries()) groups.get(value)!.push(index);
  return groups;
}
