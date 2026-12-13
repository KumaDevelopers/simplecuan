export const instruments = ["XAUUSD","EURUSD","GBPUSD","AUDUSD","NZDUSD","USDJPY","USDCAD","USDCHF","EURJPY"];

export function contract(symbol) {
  const gold = symbol === "XAUUSD";
  const currency = symbol.slice(-3);
  return { currency, units: gold ? 100 : 100000, pip: gold ? 0.1 : currency === "JPY" ? 0.01 : 0.0001,
    decimals: gold ? 2 : currency === "JPY" ? 3 : 5 };
}

export function readDecimal(input) {
  const text = input.trim().replace(/\s/g, "");
  if (!/^\d+(?:[.,]\d+)*$/.test(text)) return NaN;
  const decimal = Math.max(text.lastIndexOf("."), text.lastIndexOf(","));
  if (decimal < 0) return Number(text);
  const whole = text.slice(0, decimal);
  const fraction = text.slice(decimal + 1);
  const separator = text[decimal];
  const group = separator === "." ? "," : ".";
  if (whole.includes(separator) || (whole.includes(group) && !new RegExp("^\\d{1,3}(?:" + (group === "." ? "\\." : ",") + "\\d{3})+$").test(whole))) {
    return NaN;
  }
  return Number(whole.split(group).join("") + "." + fraction);
}

export function priceLevels(symbol, direction, entry, targetPips = 100, stopPips = 50) {
  if (!Number.isFinite(entry) || entry <= 0) return { tp: "", sl: "" };
  const { pip, decimals } = contract(symbol);
  const sign = direction === "BUY" ? 1 : -1;
  const tp = Number((entry + sign * pip * targetPips).toFixed(decimals));
  const sl = Number((entry - sign * pip * stopPips).toFixed(decimals));
  return { tp: tp > 0 ? String(tp) : "", sl: sl > 0 ? String(sl) : "" };
}

export function positionEstimate(symbol, direction, entry, tp, sl, lots) {
  if (![entry, tp, sl, lots].every(value => Number.isFinite(value) && value > 0)) return null;
  const rewardPrice = direction === "BUY" ? tp - entry : entry - tp;
  const riskPrice = direction === "BUY" ? entry - sl : sl - entry;
  if (rewardPrice <= 0 || riskPrice <= 0) return null;
  const { pip, units } = contract(symbol);
  const result = {
    reward: rewardPrice * units * lots, risk: riskPrice * units * lots, ratio: rewardPrice / riskPrice,
    targetPips: rewardPrice / pip, stopPips: riskPrice / pip,
  };
  return Object.values(result).every(Number.isFinite) ? result : null;
}

export function riskSize(symbol, balance, percent, stopPips, pipValue) {
  const { pip, units } = contract(symbol);
  const valuePerLot = pipValue ?? units * pip;
  if (![balance, percent, stopPips, valuePerLot].every(value => Number.isFinite(value) && value > 0) || percent > 100) return null;
  const risk = balance * (percent / 100);
  const lots = Math.floor(risk / (stopPips * valuePerLot) * 100 + 1e-9) / 100;
  return Number.isFinite(lots) && Number.isFinite(risk) ? { risk, lots } : null;
}
