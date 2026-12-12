/** Check a record's exact enumerable string keys. */
export function exactSemanticMaskKeys<Key extends string>(
  value: unknown,
  expected: readonly Key[],
): value is Record<Key, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.keys(value).length === expected.length &&
    expected.every((key: Key): boolean =>
      Object.prototype.propertyIsEnumerable.call(value, key),
    )
  );
}
