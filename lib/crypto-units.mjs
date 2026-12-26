// Fixed quote units per pip. ATR, swing levels and costs remain in native prices.
export const cryptoPips=Object.freeze({BTCUSDT:10,ETHUSDT:.3,SOLUSDT:.01,BNBUSDT:.1,XRPUSDT:.0002,ADAUSDT:.0001,DOGEUSDT:.00001});
export const cryptoPair=id=>Object.hasOwn(cryptoPips,id);
export const btcScale=id=>cryptoPair(id)?cryptoPips[id]/10:1;
