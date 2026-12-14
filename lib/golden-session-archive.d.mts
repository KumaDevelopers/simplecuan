import type {GoldenReport,GoldenCosts,GoldenSignal} from './golden-types';
export type GoldDay={day:string;signals:GoldenSignal[];steps:number[];asOf:number};
export function rebuildGoldDay(raw:unknown,source:string,costs:GoldenCosts|null,now:number):GoldDay;
export function withGoldDay(report:GoldenReport,archive:GoldDay):GoldenReport;
