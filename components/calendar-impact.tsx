import { calendarImpactPresentation } from "../lib/calendar-impact.mjs";

/** Shared by the public/member calendar and the chart's calendar panel. */
export function CalendarImpact({impact}: {impact: unknown}) {
  const {label, background} = calendarImpactPresentation(impact);
  if (!background) return <span aria-label="Dampak tidak diketahui">-</span>;
  return <span aria-label={`Dampak ${label}`} style={{display:"inline-flex",alignItems:"center",justifyContent:"center",flexShrink:0,minWidth:56,padding:"2px 7px",borderRadius:3,backgroundColor:background,color:"#FFFFFF",fontSize:11,fontWeight:700,lineHeight:1.45,whiteSpace:"nowrap",verticalAlign:"middle"}}>{label}</span>;
}
