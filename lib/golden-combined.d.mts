import type {GoldenSignal,GoldenState,GoldenDailyReport} from './golden-types';
type Source=Pick<GoldenState,'market'|'signals'|'replayReport'|'previousGoldSim'|'goldSimArchives'|'goldRecoveryBooks'>;
export function combinedRows(state:Source):GoldenSignal[];
export function combinedDaily(rows:GoldenSignal[],asOf:number):GoldenDailyReport;
export function statusGroups(state:Source,rows:GoldenSignal[]):Record<string,GoldenSignal[]>;
