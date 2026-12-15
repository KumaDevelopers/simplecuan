import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calendarImpactPresentation, calendarImpactLevel, providerCalendarImpact } from "../lib/calendar-impact.mjs";
import { toCalendarEvent } from "../lib/public-market.mjs";
import { normalizeBiquote } from "../lib/fundamentals.mjs";
import { parseBls } from "../server/api.mjs";
const now = Date.parse("2026-12-15T06:00:00Z");
const row = {id:"test",name:"CPI",currency:"USD",countryCode:"US",time:"2026-12-15T05:00:00Z",timeMode:"exact",type:"indicator"};
for (const [value, level, label, background] of [["low",1,"Rendah","#6B7280"],["medium",2,"Sedang","#C2410C"],["high",3,"Tinggi","#DC2626"]]) {
  test(`${label} uses the correct color and provider rating in both calendars`, () => {
    assert.equal(providerCalendarImpact(value),level);
    assert.deepEqual(calendarImpactPresentation(level),{label,background});
    assert.equal(toCalendarEvent({...row,importance:value},now).importance,level);
    const normalized = normalizeBiquote([{...row,importance:value}],now/1000)[0];
    assert.equal(normalized.calendarImportance,level);
    assert.equal(normalized.importance,level);
  });
}
test("Missing/invalid impact stays unknown; no Low fallback in the displayed calendar", () => {
  for (const value of [undefined,null,"",0,4,-1,NaN,"unknown","constructor",{},"1"]) {
    assert.equal(providerCalendarImpact(value),0);
    assert.equal(toCalendarEvent({...row,importance:value},now).importance,0);
    assert.deepEqual(calendarImpactPresentation(value),{label:"-",background:null});
    assert.equal(calendarImpactLevel(value),0);
  }
  const normalized = normalizeBiquote([row],now/1000)[0];
  assert.equal(normalized.calendarImportance,0);
  assert.equal(normalized.importance,1); // existing trading policy unchanged
});
test("Official schedule without provider rating does not guess impact", () => {
  const ics = "BEGIN:VEVENT\nDTSTART;TZID=US-Eastern:20261215T083000\nSUMMARY:Consumer Price Index\nEND:VEVENT\n";
  assert.equal(parseBls(ics)[0].impact,0);
  const server=readFileSync(new URL("../server/api.mjs",import.meta.url),"utf8");
  assert.match(server,/impact: calendarImpactLevel\(row.calendarImportance\)/);
  assert.match(server,/source: "Federal Reserve", country: "US", impact: 0/);
});
test("Both UI entrypoints use shared badge, and the missing rating has no colored background", () => {
  const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
  assert.match(read("../components/sc-home.tsx"),/<p style=\{\{marginTop:4\}\}><CalendarImpact impact=\{row.importance\}\/><\/p><\/div>/);
  assert.match(read("../components/market-panels.tsx"),/<CalendarImpact impact=\{event.impact\}\/>/);
  const badge=read("../components/calendar-impact.tsx");
  assert.match(badge,/color:"#FFFFFF"/);
  assert.match(badge,/if \(!background\) return <span[^>]*>-<\/span>/);
});
test("White text against all three backgrounds meets WCAG AA contrast", () => {
  const lum=hex=>{const rgb=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;};
  for(const level of [1,2,3]) assert.ok(1.05/(lum(calendarImpactPresentation(level).background)+.05)>=4.5);
});
