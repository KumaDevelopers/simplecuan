import { test } from "node:test";
import assert from "node:assert/strict";
import { contract, positionEstimate, priceLevels, readDecimal, riskSize } from "../lib/forex-calculator.mjs";

test("XAUUSD reproduces the position estimate from the reference in BUY and SELL", () => {
  assert.deepEqual(priceLevels("XAUUSD", "BUY", 3729.5), { tp: "3739.5", sl: "3724.5" });
  const expected = { reward: 10, risk: 5, ratio: 2, targetPips: 100, stopPips: 50 };
  assert.deepEqual(positionEstimate("XAUUSD", "BUY", 3729.5, 3739.5, 3724.5, 0.01), expected);
  assert.deepEqual(positionEstimate("XAUUSD", "SELL", 3729.5, 3719.5, 3734.5, 0.01), expected);
  assert.equal(positionEstimate("XAUUSD", "SELL", 3729.5, 3739.5, 3724.5, 0.01), null);
});

test("Decimal inputs accept comma, period and grouped formats", () => {
  for (const n of ["3729,50","3729.50","3.729,50","3,729.50"]) assert.equal(readDecimal(n),3729.5);
  assert.equal(readDecimal("0,01"),0.01);
  assert.equal(readDecimal("1,234,50"),NaN);
});

test("JPY uses 0.01 pip, risk-only sizing rounds down and supports manual pip value", () => {
  assert.equal(contract("USDJPY").pip,0.01);
  assert.deepEqual(riskSize("XAUUSD",1000,1,25),{risk:10,lots:0.04});
  assert.deepEqual(riskSize("XAUUSD",1000,1,25,15),{risk:10,lots:0.02});
});
