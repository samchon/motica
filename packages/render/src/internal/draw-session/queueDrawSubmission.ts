/**
 * Run `submit` after every earlier submission through `owner.queue` resolved,
 * and let the next one in as soon as this one resolves or throws, before its
 * `parts` settle. Submissions therefore run one at a time in call order while
 * their results overlap. Resolves to this submission's `parts`.
 */
export async function queueDrawSubmission<Parts>(
  owner: { queue: Promise<undefined> },
  submit: () => Promise<{ readonly parts: Promise<Parts> }>,
): Promise<Parts> {
  const previous: Promise<undefined> = owner.queue;
  let release: () => void = (): void => {};
  owner.queue = new Promise<undefined>(
    (resolve: (value: undefined) => void): void => {
      release = (): void => resolve(undefined);
    },
  );
  let submitted: { readonly parts: Promise<Parts> };
  try {
    await previous;
    submitted = await submit();
  } finally {
    release();
  }
  return submitted.parts;
}
