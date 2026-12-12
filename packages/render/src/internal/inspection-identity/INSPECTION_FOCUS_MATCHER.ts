/** Hold just the latest focus pattern across consecutive fitted views. */
export const INSPECTION_FOCUS_MATCHER: {
  current?: { pattern: string; matches: (path: string) => boolean };
} = {};
