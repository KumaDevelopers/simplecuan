import {cryptoPips} from "./crypto-units.mjs";
import {isLegacyGoldGuard} from "./golden-display.mjs";
export const verifiedGoldenMarkets=Object.freeze(['XAUUSD',...Object.keys(cryptoPips)]);
export function supportsGoldenMarket(symbol){return verifiedGoldenMarkets.includes(symbol);}

export function isGoldenCompanion(script){return Boolean(script&&(script.id==="goldguard"||isLegacyGoldGuard(script)||(script.language==="pine"&&/GOLDEN_MOMENT_V3/.test(script.source||""))));}
export function marketIndicatorConfigs(symbol,configs,scripts){return supportsGoldenMarket(symbol)?configs:configs.filter(config=>config.kind!=="golden-moment-v3"&&config.kind!=="goldguard"&&!isGoldenCompanion(scripts.find(s=>s.id===config.kind)));}
