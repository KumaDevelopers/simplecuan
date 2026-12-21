import { test } from "node:test";
import assert from "node:assert/strict";
import { goldenRealizedAmount } from "../lib/golden-result-label.mjs";

test("Golden finished trades report signed pip moves, and flat exits still incur recorded costs", () => {
  const gold = { id: "XAUUSD", category: "Metal", quote: "USD", precision: 2 };
  const buy = { side: "buy", entry: 3700 };
  assert.deepEqual(goldenRealizedAmount({ ...buy, exit: 3707.5, status: "tp" }, gold), { value: 75, unit: "pips" });
  assert.deepEqual(goldenRealizedAmount({ ...buy, side: "sell", exit: 3704.3, status: "sl" }, gold), { value: -43, unit: "pips" });
  assert.deepEqual(goldenRealizedAmount({ ...buy, exit: buy.entry, status: "cut", costs: { spread: 0.3 } }, gold), { value: -3, unit: "pips" });
  assert.equal(goldenRealizedAmount({ ...buy, exit: null }, gold), null);
});
