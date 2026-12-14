import type {GoldenReport,GoldenCosts,GoldenSignal} from './golden-types';
export type ArchivedDay={day:string;asOf:number;signals:GoldenSignal[]};
export function goldScope(source:string,costs:GoldenCosts|null):string;
export function collectDays(signals:GoldenSignal[],at:number):ArchivedDay[];
export function appendDay(saved:ArchivedDay|undefined,incoming:ArchivedDay):ArchivedDay;
export function displayGoldHistory(report:GoldenReport|null|undefined,days:ArchivedDay[]):GoldenReport|null|undefined;
export function storeGoldDays(scope:string,days:ArchivedDay[]):Promise<ArchivedDay[]>;
