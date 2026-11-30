const app = document.querySelector('#app');
const api = window.API_URL;
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]);
const pad = n => String(n).padStart(2, '0');
const monthOf = date => date.getFullYear() + '-' + pad(date.getMonth() + 1);
const dateOf = iso => new Date(iso + 'T12:00:00');
const format = (iso, options) => dateOf(iso).toLocaleDateString('en-IN', options);
const nameOf = entry => entry.en || entry.te;
const now = new Date();
const today = monthOf(now) + '-' + pad(now.getDate());
let entries = [], months = [], month = monthOf(now), message = '';
const byDay = new Map();
const fields = {
  en: 'Festival name in English', te: 'పండుగ పేరు · Telugu name', day: 'Date observed',
  place: 'Village, town or neighbourhood', community: 'Community (optional)',
  masam: 'తెలుగు మాసం · Telugu month (optional)', story: 'Your account in English',
  telugu: 'మీ ఊరి ఆచారం తెలుగులో · Your account in Telugu',
  significance: 'Why does this festival matter locally? (optional)',
  customs: 'Cultural facts, foods or customs (optional)', credit: 'Public credit (optional)',
  source: 'Source, personal observation or oral account'
};
const narratives = ['story', 'telugu', 'significance', 'customs'];
function moveMonth(offset) {
  const day = dateOf(month + '-01');
  day.setMonth(day.getMonth() + offset);
  return monthOf(day);
}
function cell(i) {
  const day = month + '-' + pad(i);
  const events = byDay.get(day) || [];
  const names = events.map(nameOf).join(' · ');
  const label = format(day, {dateStyle:'full'}) + (names ? ', ' + names : ', share a tradition');
  return '<td><a class="day '+(events.length ? 'occasion' : '')+'" href="#day/'+day+
    '" aria-label="'+escapeHTML(label)+'" '+(day===today?'aria-current="date"':'')+'><b>'+i+'</b>'+
    (events.length ? '<span class="festival">'+escapeHTML(nameOf(events[0]))+'</span>'+
    (events.length>1?'<small>+'+(events.length-1)+'</small>':'')+
    '<span class="tip" aria-hidden="true">'+escapeHTML(names)+'</span>' : '')+'</a></td>';
}
function calendar() {
  const first = dateOf(month+'-01');
  const last = new Date(first.getFullYear(), first.getMonth()+1, 0).getDate();
  const blanks = (first.getDay()+6)%7;
  const cells = Array(blanks).fill('<td></td>');
  for(let i=1;i<=last;i++) cells.push(cell(i));
  while(cells.length%7) cells.push('<td></td>');
  const rows=[];
  while(cells.length) rows.push('<tr>'+cells.splice(0,7).join('')+'</tr>');
  const title = format(month+'-01',{month:'long',year:'numeric'});
  app.innerHTML = (message?'<p role="status" class="notice">'+message+'</p>':'')+
    '<h1>Festival calendar</h1><p>Explore Telugu traditions by date. Hover to preview a festival, or select a day to read and contribute.</p>'+
    '<div class="toolbar"><div class="pager"><a aria-label="Previous month" href="#month/'+moveMonth(-1)+'">‹</a><h2>'+title+
    '</h2><a aria-label="Next month" href="#month/'+moveMonth(1)+'">›</a></div><label>Go to month<input id="jump" type="month" value="'+month+'"></label>'+
    '<label>Recorded months<select id="recorded"><option value="">Choose a month</option>'+months.map(m=>'<option value="'+m+'">'+
    format(m+'-01',{month:'long',year:'numeric'})+'</option>').join('')+'</select></label></div>'+
    '<table aria-label="'+title+' festival calendar"><thead><tr>'+['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=>'<th scope="col">'+d+'</th>').join('')+
    '</tr></thead><tbody>'+rows.join('')+'</tbody></table>'+
    (months.includes(month)?'':'<p>No traditions have been recorded for this month. Select a date to share the first.</p>')+
    '<label>Find a festival or place<input id="search" type="search" placeholder="English or తెలుగు"></label><div id="matches" aria-live="polite"></div>';
  for(const control of app.querySelectorAll('#jump,#recorded')) control.onchange=()=>{if(control.value) location.hash='month/'+control.value;};
  app.querySelector('#search').oninput=e=>{
    const term=e.target.value.trim().toLowerCase();
    const matches=entries.filter(r=>['en','te','community','place','masam'].some(k=>r[k]?.toLowerCase().includes(term)));
    document.querySelector('#matches').innerHTML=term?(matches.map(r=>'<p><a href="#entry/'+r.id+'">'+escapeHTML(nameOf(r))+' · '+r.day+'</a></p>').join('')||'<p>No matching entries.</p>'):'';
  };
}
function section(title, body, lang) {
  return body?'<section><h3>'+title+'</h3><p '+(lang?'lang="'+lang+'"':'')+'>'+escapeHTML(body)+'</p></section>':'';
}
function detail(r) {
  return '<article><h2>'+escapeHTML(nameOf(r))+'</h2>'+(r.en&&r.te?'<p lang="te">'+escapeHTML(r.te)+'</p>':'')+
    '<p class="meta">'+[r.masam,r.place,r.community].filter(Boolean).map(escapeHTML).join(' · ')+'</p>'+
    section('Festival account',r.story)+section('తెలుగులో',r.telugu,'te')+section('Significance',r.significance)+section('Cultural facts and customs',r.customs)+
    '<p class="meta">'+[r.origin?'Historical archive date':'Community record',r.credit,r.source].filter(Boolean).map(escapeHTML).join(' · ')+'</p>'+
    (r.archive_reference && /^https:\/\//.test(r.archive_reference)?'<p><a href="'+escapeHTML(r.archive_reference)+'">Read the cultural reference</a></p>':'')+
    '<a href="#share/'+r.id+'">Suggest a correction</a></article>';
}
function dayView(day, records) {
  month=day.slice(0,7);
  app.innerHTML='<a href="#month/'+month+'">← Back to month</a><h1>'+format(day,{day:'numeric',month:'long',year:'numeric'})+'</h1>'+
    (records.length?records.map(detail).join(''):'<p>No festival has been recorded for this date yet.</p>')+
    '<a class="action" href="#contribute/'+day+'">Share a tradition for this date</a>';
}
function form(item, day) {
  app.innerHTML='<a href="#month/'+month+'">← Calendar</a><h1>'+(item?'Suggest a correction':'Share a tradition')+
    '</h1><p>Include a festival name and an account in Telugu or English. Each contribution goes to a reviewer before publication.</p><form>'+
    Object.entries(fields).map(([key,label])=>{
      const value=escapeHTML(item?.[key] || (key==='day'?day:''));
      return '<label>'+label+(narratives.includes(key)?'<textarea maxlength="4000" name="'+key+'">'+value+'</textarea>':
        '<input name="'+key+'" maxlength="300" type="'+(key==='day'?'date':'text')+'" value="'+value+'" '+(['place','day','source'].includes(key)?'required':'')+'>')+'</label>';
    }).join('')+'<button>Submit for review</button><p role="status"></p></form>';
  app.querySelector('form').onsubmit=async e=>{
    e.preventDefault();
    const f=e.target, data=Object.fromEntries(new FormData(f)), status=f.querySelector('[role=status]');
    if(!(data.en.trim()||data.te.trim())||!(data.story.trim()||data.telugu.trim())){
      status.textContent='Please include a festival name and an account in either language.';return;
    }
    if(item)data.parent=item.id;
    f.querySelector('button').disabled=true;
    try {
      const res=await fetch(api+'/api/submissions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
      if(!res.ok)throw Error();
      message='ధన్యవాదాలు! Your contribution is awaiting review.';
      location.hash='month/'+data.day.slice(0,7);
    } catch {status.textContent='Submission failed. Your draft is still here. Please try again.';}
    finally {f.querySelector('button').disabled=false;}
  };
}
function render(){
  const [view,id='']=location.hash.slice(1).split('/');
  const item=entries.find(r=>r.id===Number(id));
  const validDay=/^\d{4}-\d{2}-\d{2}$/.test(id)&&!Number.isNaN(+dateOf(id));
  if(view==='day'&&validDay)dayView(id,byDay.get(id)||[]);
  else if(view==='entry'&&item)dayView(item.day,[item]);
  else if(view==='share'||(view==='contribute'&&validDay))form(view==='share'?item:null,view==='contribute'?id:'');
  else {
    if(view==='month'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(id))month=id;
    calendar();message='';
  }
}
async function start(){
  try {
    const response=await fetch(api+'/api/entries');
    if(!response.ok)throw Error();
    entries=await response.json();
    for(const row of entries){
      if(!byDay.has(row.day))byDay.set(row.day,[]);
      byDay.get(row.day).push(row);
    }
    months=[...new Set(entries.map(r=>r.day.slice(0,7)))].sort();
    if(months.length&&!months.includes(month)){
      const nearest=entries.reduce((a,b)=>Math.abs(dateOf(a.day)-now)<=Math.abs(dateOf(b.day)-now)?a:b);
      month=nearest.day.slice(0,7);
    }
    render();window.addEventListener('hashchange',()=>{render();app.focus();});
  } catch {app.innerHTML='<p>The calendar could not load.</p><button id="retry">Try again</button>';document.querySelector('#retry').onclick=()=>location.reload();}
}
start();
