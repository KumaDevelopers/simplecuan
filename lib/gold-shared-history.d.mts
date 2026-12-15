import type {GoldenSignal,GoldenState,GoldHistoryBook,GoldenReport} from './golden-types';
export const GOLD_HISTORY_SECONDS:number;
export function historicalGoldRecord(signal:GoldenSignal):boolean;
export function retainGoldSimArchives(prior:Partial<GoldenState>|null,current:GoldenReport,asOf:number):GoldHistoryBook[];
export function goldHistoryBooks(state:Pick<GoldenState,'market'|'previousGoldSim'|'goldRecoveryBooks'|'goldSimArchives'>):GoldHistoryBook[];
export function goldHistoryBookName(book:GoldHistoryBook):string;
export function goldDisplayReplay(state:Pick<GoldenState,'market'|'replayReport'|'previousGoldSim'|'goldRecoveryBooks'|'goldSimArchives'>):GoldenSignal[];
export function goldHistoryStats(rows:GoldenSignal[]):{fills:number;closed:number;wins:number;losses:number;unresolved:number;winRate:number|null};
