import {handleKakaoSearch} from '../_shared/kakao.ts';
Deno.serve(request => handleKakaoSearch(request, name => Deno.env.get(name)));
