# OSS and literature behind render-perf's readback and clone-identity changes

| Source | What it gave | How adapted |
| --- | --- | --- |
| three.js 0.187.0 (`D:/github/contributions/three.js`, dev 7817146e9): `WebGLRenderer.readRenderTargetPixelsAsync` (`src/renderers/WebGLRenderer.js` 3248-3324), `probeAsync` (`src/utils.js` 448) | The PBO + `fenceSync` readback, and its costs: a `createBuffer`/`deleteBuffer` pair per call, and a fixed 4 ms `setTimeout` probe of `clientWaitSync(sync, SYNC_FLUSH_COMMANDS_BIT, 0)` | Same GL sequence with a pooled buffer and an elapsed-scaled probe delay (`readDrawTargetPixels`, `waitDrawFence`) |
| Godot (`D:/github/contributions/godot`, 7c97c297): `RenderingDevice::texture_get_data_async` and `_staging_buffer_allocate` (`servers/rendering/rendering_device.cpp` 984, 2855) | Asynchronous texture download through a reused ring of staging blocks, never a buffer per read | Confirms the pooled pack buffer |
| [MDN, WebGL best practices](https://developer.mozilla.org/docs/Web/API/WebGL_API/WebGL_best_practices) | Non-blocking readback: fence, `flush`, then poll in a later task on a timer | Followed. Completion is observable only after returning to the event loop. |
| [MDN, `clientWaitSync`](https://developer.mozilla.org/docs/Web/API/WebGL2RenderingContext/clientWaitSync) | WebGL allows no blocking client wait, so polling is required | Timeout `0` per probe |
| three.js `Object3D.copy` (`src/core/Object3D.js` 1637-1671: `userData` copied through `JSON.parse(JSON.stringify(...))`) and `SkeletonUtils.clone` (`examples/jsm/utils/SkeletonUtils.js`: bones rebound by a parallel traversal of source and clone) | A clone gets new uuids; only carried data, or a correspondence the cloner itself keeps, ties it to its source | Parts stamped with their bind uuid in `userData` (`RECORDED_PART`), the carried-data route, because the inspection meets clones it did not make |

Searched without a usable result: the TF.js WebGL backend's fence polling. No source confirmed its implementation, so it is not cited.

`D:/github/samchon/*` (typia, nestia, ttsc, tgrid, compiler-knowledge-graph, prisma-markdown) has no WebGL, readback or scene-graph code that applies here.

The three.js corpus checkout has an empty working tree; read it through git objects (`git -C D:/github/contributions/three.js show HEAD:<path>`).
