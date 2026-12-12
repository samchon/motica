/**
 * Admit stable nonblank identities within a population of owned records.
 */
export function invalidEnvironmentId<Value>(
  values: readonly Value[],
  key: (value: Value) => string,
): string | undefined {
  const ids: Set<string> = new Set();
  for (const value of values) {
    const id: string = key(value);
    if (id.trim().length === 0 || ids.has(id))
      return id;
    ids.add(id);
  }
  return undefined;
}
