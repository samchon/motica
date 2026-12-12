/** Inspect a private primitive's synchronous exceptional branch. */
export function captureRefusal<Refusal>(
  isRefusal: (value: unknown) => value is Refusal,
  task: () => unknown,
): Refusal | null {
  try {
    task();
  } catch (error: unknown) {
    if (isRefusal(error)) return error;
    throw error;
  }
  return null;
}
