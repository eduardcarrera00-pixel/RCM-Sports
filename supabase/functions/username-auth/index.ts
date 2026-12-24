import {createClient} from '@supabase/supabase-js';
import {makeHandler} from './handler.mjs';
import {readKeys} from './keys.mjs';
// Claves nuevas de Supabase (sb_publishable_/sb_secret_). Las antiguas (anon/service_role)
// se retiran a principios de 2027 y aquí solo quedan de reserva mientras existan.
Deno.serve(makeHandler({url:Deno.env.get('SUPABASE_URL')!,...readKeys((name:string)=>Deno.env.get(name)),createClient}));
