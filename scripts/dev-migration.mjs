// Local dummy data only; no DATABASE_URL is read and nothing is persisted.
import { createServer } from 'vite';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { localBackend } from '../tests/helpers/neon.mjs';
import { createHandler } from '../api/rsvp.js';
import { validateGuestLists } from '../server/additiveGuests.js';
import { assignSponsorSeats } from '../server/sponsorSeats.js';
const backend=await localBackend();
const sponsorDemo=process.argv.includes('--sponsors');
if(sponsorDemo){
 const pairs=JSON.parse(await readFile(new URL('../private-rsvp/principal-sponsors.json',import.meta.url),'utf8'));
 const guests=JSON.parse(await readFile(new URL('../private-rsvp/updated-guests.json',import.meta.url),'utf8'));
 const names=validateGuestLists(guests,pairs).pairs.flat();
 for(const [index,name] of names.entries()){
  const id='demo-sponsor-'+(index+1);
  const digest=createHash('sha256').update('local-demo:'+id).digest('hex');
  await backend.db.query("INSERT INTO invitations(invitation_id,group_label,invitation_type,reserved_seats,code_digest,code_version,active,updates_allowed,created_at,updated_at) VALUES($1,$2,'individual',1,$3,1,true,false,'','')",[id,name,digest]);
  await backend.db.query('INSERT INTO guest_names(name_id,invitation_id,display_name,normalized_name,lookup_enabled) VALUES($1,$2,$3,$4,true)',['demo-name-'+(index+1),id,name,name.toLowerCase().replace(/\s+/g,' ').trim()]);
 }
 const twoSeatSponsors=JSON.parse(await readFile(new URL('../private-rsvp/two-seat-sponsors.json',import.meta.url),'utf8'));
 const database={async transaction(fn){
  await backend.db.exec('BEGIN');
  try{const result=await fn(backend.db);await backend.db.exec('COMMIT');return result;}
  catch(error){await backend.db.exec('ROLLBACK');throw error;}
 }};
 const seatReview=await assignSponsorSeats(database,twoSeatSponsors);
 await assignSponsorSeats(database,twoSeatSponsors,{apply:true,reviewedDigest:seatReview.digest});
}
const handler=createHandler({service:backend.call});
const port=Number(process.env.RSVP_MIGRATION_PORT || 1012);
const server=await createServer({
 define:{'import.meta.env.VITE_RSVP_API_URL':JSON.stringify('/api/rsvp')},
 server:{host:'127.0.0.1',port,strictPort:true},
 plugins:[{name:'local-rsvp-api',configureServer(vite){
  vite.middlewares.use((req,res,next)=>{
   if(req.url==='/__test/shutdown' && process.env.RSVP_BROWSER_TEST==='true' && req.method==='POST') {
    res.end('ok');
    setTimeout(()=>{ void close(); setTimeout(()=>process.exit(0),2000).unref(); },100);
    return;
   }
   if(req.url==='/api/rsvp') return void handler(req,res);
   if(req.url==='/__test/reset' && process.env.RSVP_BROWSER_TEST==='true' && req.method==='POST') {
    return void backend.reset().then(()=>res.end('ok')).catch(()=>{res.statusCode=500;res.end('reset failed');});
   }
   next();
  });
 }}]
});
await server.listen();
console.log(`Local RSVP preview: http://127.0.0.1:${port} (${sponsorDemo ? 'principal sponsor demo records' : 'Dummy Guest'}; in-memory database)`);
const close=async()=>{await server.close();await backend.db.close();process.exit(0);};
process.on('SIGINT',close);process.on('SIGTERM',close);
