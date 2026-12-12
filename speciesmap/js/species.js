const params=new URLSearchParams(location.search),query=params.get('name')||'';
const $=id=>document.getElementById(id);
function safe(v=''){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function cell(k,v){return `<div class="profile-item"><small>${safe(k)}</small><strong>${safe(v||'Not recorded')}</strong></div>`}
async function load(){
 if(!query){$('name').textContent='No species selected';$('summary').textContent='Return to the map and select a species marker.';return}
 $('name').textContent=query;$('latin').textContent='Community species profile';
 $('summary').textContent='Species information is based on reviewed SpeciesMap community reports. Taxonomic details have not yet been independently verified.';
 try{const u=new URL('/api/species',location.origin);u.searchParams.set('name',query);const res=await fetch(u);if(!res.ok)throw Error('SpeciesMap database unavailable');const data=await res.json();
 $('taxonomy').innerHTML=[['Life group',data.lifeGroup],['Approved sightings',String(data.count||0)],['First reported',data.firstObserved],['Most recent report',data.lastObserved]].map(x=>cell(...x)).join('');
 $('occurrences').textContent=data.count?`${Number(data.count).toLocaleString()} approved community sighting(s) are recorded for this name.`:'No approved community sightings are recorded for this species yet.';
 $('range').textContent=data.regions?.length?`Reported in: ${data.regions.join(', ')}.`:'No public region summary is available yet.';
 if(data.photoUrl)$('photo').innerHTML=`<img class="profile-photo" src="${safe(data.photoUrl)}" alt="${safe(query)}" referrerpolicy="no-referrer">`;
 }catch(e){$('taxonomy').innerHTML=cell('Species name',query);$('occurrences').textContent='Could not load approved sightings. Make sure the SpeciesMap backend is running.';}
}
load();
