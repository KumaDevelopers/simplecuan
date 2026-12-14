import type {Indicator,Script} from "./types";
export const verifiedGoldenMarkets: readonly ['XAUUSD','BTCUSDT'];
export function supportsGoldenMarket(symbol:string):boolean;
export function isGoldenCompanion(script?:Script):boolean;
export function marketIndicatorConfigs(symbol:string,configs:Indicator[],scripts:Script[]):Indicator[];
