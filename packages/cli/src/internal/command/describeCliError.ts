/**
 * Report the error and each distinct cause on separate lines.
 *
 * Under each `AggregateError` in the chain, list its errors two spaces deeper,
 * each with its own causes, as Node's `util.inspect` shows an aggregate's
 * `errors`. Stops a chain at a repeated value, one already reported or the
 * first non-Error value. Reading or stringifying an unusual thrown value can
 * itself throw.
 */
export function describeCliError(error: unknown): string {
  const lines: string[] = [];
  describeChain(error, "", "", new Set(), lines);
  return `${lines.join("\n")}\n`;
}

/**
 * Append one error, its causes one level deeper and every aggregated error
 * below the link that holds it.
 */
function describeChain(
  error: unknown,
  indent: string,
  label: string,
  seen: Set<unknown>,
  lines: string[],
): void {
  let current: unknown = error;
  let depth: string = indent;
  let prefix: string = label;
  while (current !== undefined && seen.has(current) === false) {
    seen.add(current);
    lines.push(
      `${depth}${prefix}${current instanceof Error ? current.message : String(current)}`,
    );
    if (current instanceof AggregateError)
      for (const member of current.errors as unknown[])
        describeChain(member, `${depth}  `, "error: ", seen, lines);
    depth = `${indent}  `;
    prefix = "caused by: ";
    current = current instanceof Error ? current.cause : undefined;
  }
}
