export type PlanId='quarter'|'year'|'lifetime';
export type Plan={id:PlanId;name:string;price:number;original:number;originalLabel:string;months:number;monthly:string|null;saving:number;saved:number};
export const plans:readonly Plan[];
export function discountPercent(plan:{price:number;original:number}):number;
export function discountLabel(plan:{price:number;original:number}):string;
export function getPlan(id:unknown):Plan|undefined;
export type AccessDurationId=PlanId|'month_1'|'month_2'|'month_4'|'month_5'|'month_6'|'month_7'|'month_8'|'month_9'|'month_10'|'month_11';
export type AccessDuration={readonly id:AccessDurationId;readonly name:string;readonly months:number};
export const accessDurations:readonly AccessDuration[];
export function getAccessDuration(id:unknown):AccessDuration|undefined;

export function rupiah(amount:number):string;
export function reasonMessage(reason:string):string;
export function paidTransaction(data:Record<string,unknown>,order:{id:string;amount:number}):boolean;
