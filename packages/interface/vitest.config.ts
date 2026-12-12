import { mergeConfig } from "vitest/config";

import base from "../../config/vitest.config";

export default mergeConfig(base, {
  test: {
    // The type-check program verifies this declaration-only package.
    passWithNoTests: true,
  },
});
