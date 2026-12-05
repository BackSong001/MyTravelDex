import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {productionWebConfiguration} from './export-web.mjs';
test('production web requires declared public configuration and preserves production without dotenv',()=>{
 for(const source of [{},{EXPO_PUBLIC_SUPABASE_URL:'http://127.0.0.1:54321',EXPO_PUBLIC_SUPABASE_ANON_KEY:'sb_publishable_fixture'},{EXPO_PUBLIC_SUPABASE_URL:'https://localhost',EXPO_PUBLIC_SUPABASE_ANON_KEY:'sb_publishable_fixture'},{EXPO_PUBLIC_SUPABASE_URL:'https://fixture.supabase.co',EXPO_PUBLIC_SUPABASE_ANON_KEY:'sb_secret_invalid'}])assert.throws(()=>productionWebConfiguration(source));
 const value=productionWebConfiguration({EXPO_PUBLIC_SUPABASE_URL:'https://fixture.supabase.co',EXPO_PUBLIC_SUPABASE_ANON_KEY:'sb_publishable_fixture',SUPABASE_SERVICE_ROLE_KEY:'private-not-exported'});
 assert.equal(value.EXPO_PUBLIC_APP_ENV,'production');assert.equal(value.EXPO_NO_DOTENV,'1');assert.equal(value.SUPABASE_SERVICE_ROLE_KEY,undefined);
});
test('Vercel serves existing exports before the SPA callback fallback',()=>{
 const config=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url),'utf8'));
 assert.equal(new RegExp('^'+config.routes[1].src+'$').test('/assets/missing.png'),false);
 assert.equal(config.outputDirectory,'frontend/dist');assert.deepEqual(config.routes[0],{handle:'filesystem'});
 const fallback=config.routes.slice(1).map(route=>{assert.equal(route.dest,'/index.html');return new RegExp('^'+route.src+'$');});
 for(const target of ['/auth/callback/','/explore/random','/record/new','/feed','/dex','/map','/home','/login'])assert.ok(fallback.some(route=>route.test(target)),target);
 for(const file of ['/assets/missing.png','/record/no.js','/explore/random/file.js'])assert.ok(!fallback.some(route=>route.test(file)),file);
 assert.equal(JSON.parse(readFileSync(new URL('../frontend/app.json',import.meta.url),'utf8')).expo.web.output,'single');
});
test('production export omits obsolete map and search credentials',()=>{
 const value=productionWebConfiguration({EXPO_PUBLIC_SUPABASE_URL:'https://fixture.supabase.co',EXPO_PUBLIC_SUPABASE_ANON_KEY:'sb_publishable_fixture',EXPO_PUBLIC_GEOAPIFY_MAP_KEY:'map-fixture',GEOAPIFY_API_KEY:'server-fixture'});
 assert.equal(value.EXPO_PUBLIC_GEOAPIFY_MAP_KEY,undefined);assert.equal(value.GEOAPIFY_API_KEY,undefined);
});

test('long-lived web caching is limited to the hashed Expo JavaScript directory',()=>{
 const rules=readFileSync(new URL('../frontend/public/_headers',import.meta.url),'utf8').trim().split(/\n+(?=\/)/);
 const cached=rules.filter(rule=>/^\s+Cache-Control:.*immutable/m.test(rule));
 assert.equal(cached.length,1);
 assert.match(cached[0],/^\/_expo\/static\/js\/web\/\*\n +Cache-Control: public, max-age=31536000, immutable$/);
 assert.match(rules.find(rule=>rule.startsWith('/*\n'))??'',/noindex/);
});
