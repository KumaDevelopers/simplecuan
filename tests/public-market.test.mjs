import { test } from "node:test";
import assert from "node:assert/strict";
import { economicCalendar, parseQuote, toCalendarEvent } from "../lib/public-market.mjs";
import { wibDay, wibWeekStart, wibCalendarRanges } from "../lib/wib-calendar.mjs";

test("Public calendar covers the current WIB week and preserves missing values and genuine zero", async () => {
  const now = Date.parse("2026-12-12T03:00:00Z");
  const calls = [];
  const row = { id:"cpi", time:"2026-12-12T00:00:00Z", currency:"USD", importance:"high", name:"CPI", actual:0, forecast:null,
    revisedPrevious:0.2, previous:0.3, unit:"percent", timeMode:"exact" };
  const result = await economicCalendar(url => {
    calls.push(new URL(url));
    return Response.json([row]);
  }, now);
  assert.equal(calls.length,3);
  assert.equal(calls[0].searchParams.get("from"),"2026-12-06T17:00:00.000Z");
  assert.equal(calls[2].searchParams.get("to"),"2026-12-13T16:59:59.999Z");
  assert.equal(result.events.length,1);
  assert.equal(result.events[0].actual,"0%");
  assert.equal(result.events[0].forecast,null);
  assert.equal(result.events[0].previous,"0.2%");
  assert.equal(toCalendarEvent(row, now-86400000).actual,null);
});

test("Calculator honors the quote timestamp and closed-market status", () => {
  const now = Date.parse("2026-12-12T03:00:00Z");
  const quote = parseQuote({ mid:3729.50, timestamp:"2026-12-11T21:59:00Z", marketState:"closed" },"XAUUSD",now);
  assert.equal(quote.price,3729.50);
  assert.equal(quote.closed,true);
  assert.equal(quote.stale,true);
});


test("Midnight Monday WIB starts a new week and the fetch windows cover yesterday and tomorrow", () => {
  const before = Date.parse("2026-12-13T16:59:59Z");
  const after = before + 1000;
  assert.equal(wibWeekStart(wibDay(before)) + 7, wibWeekStart(wibDay(after)));
  assert.equal(wibCalendarRanges(before).at(-1)[1], Date.parse("2026-12-14T17:00:00Z"));
  assert.equal(wibCalendarRanges(after)[0][0], Date.parse("2026-12-12T17:00:00Z"));
});
