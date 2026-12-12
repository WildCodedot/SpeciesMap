// Dependency-free Node.js backend. Requires Node.js 22.13+ (built-in node:sqlite).
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');
const { DatabaseSync } = require('node:sqlite');
const ROOT = __dirname;
const DATA = path.join(ROOT, 'data');
const PORT = Number(process.env.PORT || 8000);
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';
fs.mkdirSync(DATA, { recursive: true });
const db = new DatabaseSync(path.join(DATA, 'speciesmap.sqlite'));
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS sightings (
 id INTEGER PRIMARY KEY AUTOINCREMENT, species_name TEXT NOT NULL, description TEXT NOT NULL,
 observed_on TEXT NOT NULL, life_group TEXT NOT NULL, latitude REAL NOT NULL, longitude REAL NOT NULL,
 photo_url TEXT, status TEXT NOT NULL DEFAULT 'pending', reviewer_note TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, reviewed_at TEXT
);`);
const insert = db.prepare('INSERT INTO sightings (species_name,description,observed_on,life_group,latitude,longitude,photo_url) VALUES (?,?,?,?,?,?,?)');
const publicSelect = db.prepare("SELECT id,species_name AS speciesName,description,observed_on AS observedOn,life_group AS lifeGroup,round(latitude,3) AS publicLatitude,round(longitude,3) AS publicLongitude,photo_url AS photoUrl,created_at AS createdAt FROM sightings WHERE status='approved' AND latitude BETWEEN ? AND ? AND longitude BETWEEN ? AND ? ORDER BY observed_on DESC LIMIT 300");
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.ico':'image/x-icon'};
const submissions = new Map();
function send(res,status,data){const body=JSON.stringify(data);res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Length':Buffer.byteLength(body)});res.end(body)}
function admin(req,res){if(!ADMIN_TOKEN){send(res,503,{error:'Reviewer access is not configured. Set ADMIN_TOKEN on the server.'});return false}if((req.headers.authorization||'').replace(/^Bearer\s+/i,'')!==ADMIN_TOKEN){send(res,401,{error:'Invalid reviewer token.'});return false}return true}
function readBody(req){return new Promise((resolve,reject)=>{let body='',size=0;req.on('data',chunk=>{size+=chunk.length;if(size>30000){reject(Error('Request body too large'));req.destroy();return}body+=chunk});req.on('end',()=>{try{resolve(JSON.parse(body||'{}'))}catch{reject(Error('Invalid JSON body'))}});req.on('error',reject)})}
function rateAllowed(ip){const now=Date.now(),recent=(submissions.get(ip)||[]).filter(t=>now-t<3600000);if(recent.length>=8){submissions.set(ip,recent);return false}recent.push(now);submissions.set(ip,recent);return true}
async function handler(req,res){const url=new URL(req.url,'http://localhost');const p=url.pathname;
  if(p.startsWith('/api/')){
    if(req.method==='GET'&&p==='/api/health')return send(res,200,{ok:true,service:'SpeciesMap API'});
    if(req.method==='GET'&&p==='/api/species'){const name=String(url.searchParams.get('name')||'').trim();if(!name||name.length>180)return send(res,400,{error:'A valid species name is required.'});const rows=db.prepare("SELECT life_group AS lifeGroup,observed_on AS observedOn,photo_url AS photoUrl,round(latitude,2) AS lat,round(longitude,2) AS lon FROM sightings WHERE status='approved' AND lower(species_name)=lower(?) ORDER BY observed_on DESC LIMIT 500").all(name);const regions=[...new Set(rows.map(r=>{const lat=Number(r.lat),lon=Number(r.lon);if(lat>=8&&lat<=13&&lon>=74&&lon<=78)return 'Kerala, India';if(lat>=6&&lat<=38&&lon>=68&&lon<=98)return 'India';return 'Other reported regions'}))];return send(res,200,{speciesName:name,count:rows.length,lifeGroup:rows[0]?.lifeGroup||null,firstObserved:rows.length?rows[rows.length-1].observedOn:null,lastObserved:rows[0]?.observedOn||null,photoUrl:rows.find(r=>r.photoUrl)?.photoUrl||null,regions});}
    if(req.method==='GET'&&p==='/api/community'){const vals=['south','north','west','east'].map(k=>Number(url.searchParams.get(k)));if(!vals.every(Number.isFinite))return send(res,400,{error:'Valid map bounds are required.'});const [south,north,west,east]=vals;const results=publicSelect.all(south,north,west,east).map(r=>({...r,recordId:`community-${r.id}`}));return send(res,200,{results,count:results.length,visibility:'approved-only'});}
    if(req.method==='POST'&&p==='/api/community'){const ip=req.socket.remoteAddress||'unknown';if(!rateAllowed(ip))return send(res,429,{error:'Too many submissions from this connection. Try again later.'});let b;try{b=await readBody(req)}catch(e){return send(res,400,{error:e.message})}if(b.website)return send(res,400,{error:'Invalid submission.'});const species=String(b.speciesName||'').trim(),description=String(b.description||'').trim(),date=String(b.observedOn||''),group=String(b.lifeGroup||'Other').trim(),lat=Number(b.latitude),lon=Number(b.longitude),photo=String(b.photoUrl||'').trim();if(!species||species.length>180)return send(res,400,{error:'Enter a species name (maximum 180 characters).'});if(!description||description.length>1200)return send(res,400,{error:'Add a description (maximum 1,200 characters).'});if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(Date.parse(date)))return send(res,400,{error:'Enter a valid observation date.'});if(!Number.isFinite(lat)||lat < -90||lat>90||!Number.isFinite(lon)||lon < -180||lon>180)return send(res,400,{error:'Enter valid latitude and longitude values.'});if(b.consent!==true)return send(res,400,{error:'Consent is required.'});if(photo){try{const u=new URL(photo);if(!['http:','https:'].includes(u.protocol))throw Error()}catch{return send(res,400,{error:'Photo URL must be a valid HTTP or HTTPS URL.'})}}const result=insert.run(species,description,date,group,lat,lon,photo||null);return send(res,201,{ok:true,id:Number(result.lastInsertRowid),status:'pending',message:'Submitted for review.'});}
    if(req.method==='GET'&&p==='/api/admin/sightings'){if(!admin(req,res))return;const status=['pending','approved','rejected','all'].includes(url.searchParams.get('status'))?url.searchParams.get('status'):'pending';const rows=status==='all'?db.prepare('SELECT * FROM sightings ORDER BY created_at DESC LIMIT 500').all():db.prepare('SELECT * FROM sightings WHERE status=? ORDER BY created_at DESC LIMIT 500').all(status);return send(res,200,{results:rows});}
    const match=p.match(/^\/api\/admin\/sightings\/(\d+)$/);if(req.method==='PATCH'&&match){if(!admin(req,res))return;let b;try{b=await readBody(req)}catch(e){return send(res,400,{error:e.message})}const status=String(b.status||''),note=String(b.reviewerNote||'').slice(0,500),id=Number(match[1]);if(!['approved','rejected'].includes(status))return send(res,400,{error:'Status must be approved or rejected.'});const result=db.prepare('UPDATE sightings SET status=?,reviewer_note=?,reviewed_at=CURRENT_TIMESTAMP WHERE id=?').run(status,note,id);if(!result.changes)return send(res,404,{error:'Sighting not found.'});return send(res,200,{ok:true,id,status});}
    return send(res,404,{error:'API route not found.'});
  }
  if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,{'Allow':'GET, HEAD'});return res.end('Method not allowed')}
  let requested=decodeURIComponent(p==='/'?'/index.html':p);let file=path.resolve(ROOT,'.'+requested);if(!file.startsWith(ROOT+path.sep)||file.includes(path.sep+'data'+path.sep)){res.writeHead(404);return res.end('Not found')}
  fs.stat(file,(err,stat)=>{if(err||!stat.isFile()){res.writeHead(404,{'Content-Type':'text/plain'});return res.end('Not found')};res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'});if(req.method==='HEAD')return res.end();fs.createReadStream(file).pipe(res)});
}
http.createServer((req,res)=>{handler(req,res).catch(err=>{console.error(err);if(!res.headersSent)send(res,500,{error:'Internal server error.'});else res.end()})}).listen(PORT,()=>console.log(`SpeciesMap running at http://localhost:${PORT}`));
