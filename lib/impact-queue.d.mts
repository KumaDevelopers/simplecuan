export function impactQueue<T extends {importance:number;actual:string|null;timePrecision:string;scheduledAt:number}>(rows:T[],now:number):T[];
