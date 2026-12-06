import {handlePushDispatch} from '../_shared/fcm.ts';
Deno.serve(request => handlePushDispatch(request, name => Deno.env.get(name)));
