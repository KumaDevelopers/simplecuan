import type {evaluateGoldenSignals} from './golden-engine.mjs';
export const goldHistoryDepth:Record<string,number>;
export function sessionReplay(input:Parameters<typeof evaluateGoldenSignals>[0]):{report:ReturnType<typeof evaluateGoldenSignals>;steps:number[]};
