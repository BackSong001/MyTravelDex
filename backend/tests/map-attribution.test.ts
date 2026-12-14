import {expect,test,vi} from 'vitest';
import React from '../../frontend/node_modules/react';
import {renderToStaticMarkup} from '../../frontend/node_modules/react-dom/server';
vi.mock('../../frontend/node_modules/react-native',()=>({Platform:{OS:'web'},View:'div'}));
vi.mock('../../frontend/src/Feedback',()=>({default:({children}:any)=>React.createElement('button',null,children)}));
vi.mock('../../frontend/src/FontText',()=>({default:({children,accessibilityRole,href,style}:any)=>React.createElement(href?'a':'span',{href,role:accessibilityRole,style},children)}));
vi.mock('../../frontend/src/ThemeContext',()=>({useThemeColors:()=>({paper:'#fff',ink:'#222',line:'#ddd',muted:'#555'})}));
import MapAttribution,{ProfileMapCredits} from '../../frontend/src/MapAttribution';
test('TC-MAP-CREDITS-001 map has one OSM link and My shows only active source notices',()=>{
 const html=renderToStaticMarkup(React.createElement(MapAttribution));
 expect(html.match(/href=/g)).toHaveLength(1);
 expect(html).toContain('href="https://www.openstreetmap.org/copyright"');
 expect(html).toContain('© OpenStreetMap');
 const profile=renderToStaticMarkup(React.createElement(ProfileMapCredits));
 for(const label of ['OpenStreetMap','Natural Earth','MapLibre','Photon','Kakao Local','Noto Sans','TourAPI'])expect(profile).toContain(label);
 for(const removed of ['브이월드','Geoapify','vuski'])expect(profile).not.toContain(removed);
});

import notices from '../../frontend/src/data/maps/map-notices.json';
test('TC-MAP-OFM-001 bundled notices include active map open-source licenses',()=>{
 for(const item of ['OpenStreetMap','Natural Earth','MapLibre','Noto Sans','fflate'])expect(notices.text).toContain(item);
 expect(renderToStaticMarkup(React.createElement(ProfileMapCredits))).toContain('지도 오픈소스 고지 보기');
});
