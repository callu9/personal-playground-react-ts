import type { RequestPath } from './contract'

// Rounded from docs/experiments/jonbeo-msw/evidence, first visits only.
type Comparison = readonly [before: number, after: number]

export const coldResults = {
  off: { button: [293, 274.4], inp: [48, 40] },
  passthrough: { button: [491.3, 289.8], inp: [40, 40] },
  mock: { button: [452.1, 280.9], inp: [40, 40] },
} as const satisfies Record<RequestPath, { button: Comparison; inp: Comparison }>

export const originalResults = {
  titleMs: [6439, 335.2],
  inpMs: [416, 744],
  eventProcessingMs: [314.2, 701],
} as const
