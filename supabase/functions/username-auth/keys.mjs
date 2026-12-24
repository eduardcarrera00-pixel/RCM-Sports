// Lee las claves del proyecto: primero las nuevas; si no están, las antiguas.
export function readKeys(env) {
 const values=name=>{
  try{const all=JSON.parse(env(name)||'{}');
   return [all.default,...Object.values(all)].filter(v=>typeof v==='string'&&v);
  }catch{return [];}
 };
 const publicKeys=[...new Set([...values('SUPABASE_PUBLISHABLE_KEYS'),env('SUPABASE_ANON_KEY')].filter(Boolean))];
 return {
  serviceKey:values('SUPABASE_SECRET_KEYS')[0]||env('SUPABASE_SERVICE_ROLE_KEY'),
  anonKey:publicKeys[0],
  publicKeys
 };
}
