import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

// 같은 지역의 여러 회차도 묶을 수 있도록 원시 건수를 함께 제공한다.
export function reportSql(start,catalog){
 if(!/^\d{4}-\d\d-\d\d$/.test(start??'')||!Number.isFinite(Date.parse(start))||new Date(start).toISOString().slice(0,10)!==start)throw Error('Expected a date in YYYY-MM-DD format');
 const quote=s=>"'"+s.replaceAll("'","''")+"'";
 const labels=catalog.map(b=>{
  const ends=[new Date(Date.parse(b.travelUntil)-(b.advanceDays??0)*86400000).toISOString().slice(0,10)];
  if(b.applyUntil)ends.push(b.applyUntil.slice(0,10));
  if(b.closedAt)ends.push(new Date(Date.parse(b.closedAt)+9*3600000).toISOString().slice(0,10));
  return '('+[b.id,b.provinceCode,b.district,b.applyFrom.slice(0,10),ends.sort()[0]].map(quote).join(',')+')';
 });
 const source=labels.length?'VALUES '+labels.join(','):'SELECT NULL,NULL,NULL,NULL,NULL WHERE 0';
 return `WITH labels(id,province,district,first_day,last_day) AS (${source}),
 placements(placement) AS (VALUES ('feed'),('map')),
 totals AS (SELECT campaign,placement,SUM(impressions) AS impressions,SUM(clicks) AS clicks FROM benefit_daily
  WHERE day >= '${start}' AND day < date('${start}','+28 days') GROUP BY campaign,placement),
 slots AS (SELECT id AS campaign,placement FROM labels CROSS JOIN placements
  WHERE first_day < date('${start}','+28 days') AND last_day >= '${start}' UNION SELECT campaign,placement FROM totals)
 SELECT labels.province,labels.district,slots.campaign,slots.placement,COALESCE(totals.impressions,0) AS impressions,
  COALESCE(totals.clicks,0) AS official_clicks,ROUND(100.0*totals.clicks/NULLIF(totals.impressions,0),2) AS ctr_percent
 FROM slots LEFT JOIN labels ON labels.id=slots.campaign LEFT JOIN totals USING(campaign,placement)
 ORDER BY labels.province,labels.district,slots.campaign,slots.placement;`;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{console.log(reportSql(process.argv[2],JSON.parse(readFileSync(new URL('../../frontend/public/benefits.json',import.meta.url),'utf8'))));}
 catch(error){console.error(error.message);process.exitCode=1;}
}
