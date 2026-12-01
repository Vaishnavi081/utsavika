const app = document.querySelector('#app');
const api = window.API_URL;
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]);
const pad = n => String(n).padStart(2, '0');
const monthOf = date => date.getFullYear() + '-' + pad(date.getMonth() + 1);
const dateOf = iso => new Date(iso + 'T12:00:00');
const format = (iso, options) => dateOf(iso).toLocaleDateString('en-IN', options);
const nameOf = entry => entry.te || entry.en;
const bilingualName = entry => [entry.te, entry.en].filter(Boolean).join(' · ');
const indiaDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit'
});
function indianDay(now) {
  const parts = Object.fromEntries(indiaDate.formatToParts(now).map(p => [p.type, p.value]));
  return [parts.year, parts.month, parts.day].join('-');
}
let today = indianDay(new Date());
let entries = [], months = [], month = today.slice(0,7), message = '';
let midnightTimer;

function syncIndianDate() {
  const now = new Date();
  const previous = today;
  today = indianDay(now);
  if (previous !== today) {
    if (!location.hash.slice(1) && month !== today.slice(0,7)) {
      render();
    } else {
      app.querySelector('.day[aria-current="date"]')?.removeAttribute('aria-current');
      app.querySelector('.day[href="#day/'+today+'"]')?.setAttribute('aria-current','date');
    }
  }
  clearTimeout(midnightTimer);
  const nextMidnight = Date.parse(today+'T00:00:00+05:30') + 86400000;
  midnightTimer = setTimeout(syncIndianDate, nextMidnight - now.getTime());
}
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
function masamOn(day) {
  return lunarMonths.find(period => period.start <= day && day <= period.end);
}
let calendarRoute = '';
function cell(day, lunar) {
  const i = Number(day.slice(-2));
  const period = masamOn(day);
  const boundary = period?.start === day;
  const events = byDay.get(day) || [];
  const names = events.map(bilingualName).join(' · ');
  const label = format(day, {dateStyle:'full'}) + (names ? ', ' + names : ', share a tradition');
  return '<td><a class="day '+(events.length ? 'occasion' : '')+'" href="#day/'+day+
    '" aria-label="'+escapeHTML(label)+'" '+(day===today?'aria-current="date"':'')+'><b>'+i+'</b>'+
    (lunar && (i===1 || day===lunar.start) ? '<small>'+format(day,{month:'short'})+'</small>' : '')+
    (!lunar && boundary ? '<small class="boundary" lang="te">'+period.te+'</small>' : '')+
    (events.length ? '<span class="festival">'+escapeHTML(nameOf(events[0]))+'</span>'+
    (events.length>1?'<small>+'+(events.length-1)+'</small>':'')+
    '<span class="tip" aria-hidden="true">'+escapeHTML(names)+'</span>' : '')+'</a></td>';
}
function calendar(lunar) {
  const start = lunar?.start || month+'-01';
  const first = dateOf(start);
  const lastDay = new Date(first.getFullYear(), first.getMonth()+1, 0).getDate();
  const end = lunar?.end || month+'-'+pad(lastDay);
  const overlapping = lunarMonths.filter(p => p.start <= end && p.end >= start);
  const year = start.slice(0,4);
  const options = lunarMonths.filter(p => p.start.slice(0,4)===year || p===overlapping[0]);
  const index = lunarMonths.indexOf(lunar);
  const route = offset => lunar ? (lunarMonths[index+offset] ? 'masam/'+lunarMonths[index+offset].start : '') : 'month/'+moveMonth(offset);
  const arrow = (offset,label,glyph) => route(offset) ? '<a aria-label="'+label+'" href="#'+route(offset)+'">'+glyph+'</a>' : '';
  calendarRoute = lunar ? 'masam/'+start : 'month/'+month;
  const blanks = (first.getDay()+6)%7;
  const cells = Array(blanks).fill('<td></td>');
  for(const d=new Date(first); ; d.setDate(d.getDate()+1)){
    const iso=monthOf(d)+'-'+pad(d.getDate());
    if(iso>end) break;
    cells.push(cell(iso,lunar));
  }
  while(cells.length%7) cells.push('<td></td>');
  const rows=[];
  while(cells.length) rows.push('<tr>'+cells.splice(0,7).join('')+'</tr>');
  const title = lunar ? lunar.te+' · '+lunar.en : format(start,{month:'long',year:'numeric'});
  const subtitle = lunar ? [start,end].map(d=>format(d,{dateStyle:'medium'})).join(' – ') :
    overlapping.map(p=>p.te+' · '+p.en).join(' / ');
  const recorded = entries.filter(entry => entry.day >= start && entry.day <= end);
  const festivalLinks = recorded.map(entry => '<a class="index-entry" href="#entry/'+entry.id+'"><time datetime="'+entry.day+'">'+
    format(entry.day,{day:'numeric',month:'short'})+'</time><span>'+escapeHTML(bilingualName(entry))+'</span></a>').join('');
  app.innerHTML = (message?'<p role="status" class="notice">'+message+'</p>':'')+
    '<div class="masthead"><div><h1 lang="te">తెలుగు పండుగలు</h1><p>A community calendar of Telugu festivals</p></div><i class="muggu" aria-hidden="true"></i></div>'+
    '<div class="calendar-spread"><div class="calendar-sheet"><div class="pager">'+arrow(-1,'Previous month','‹')+'<div><h2>'+title+'</h2><span>'+subtitle+'</span></div>'+arrow(1,'Next month','›')+'</div>'+
    '<table aria-label="'+title+' festival calendar"><thead><tr>'+['సోమ Mon','మంగళ Tue','బుధ Wed','గురు Thu','శుక్ర Fri','శని Sat','ఆది Sun'].map(d=>'<th scope="col"><span lang="te">'+d.split(' ')[0]+'</span>'+d.split(' ')[1]+'</th>').join('')+
    '</tr></thead><tbody>'+rows.join('')+'</tbody></table>'+
    '</div><aside class="calendar-index"><h2><span lang="te">నెల ఎంచుకోండి</span><small>Browse months</small></h2><div class="selectors">'+
    '<label>Gregorian month<input id="jump" type="month" value="'+month+'"></label>'+
    (options.length?'<label>తెలుగు మాసం · Telugu month<select id="masam"><option value="">Choose a masam</option>'+options.map(p=>
      '<option value="'+p.start+'" '+(p===lunar?'selected':'')+'>'+p.te+' · '+p.en+' ('+p.start.slice(0,4)+')</option>').join('')+'</select></label>':'')+
    '<label>Recorded months<select id="recorded"><option value="">Choose a month</option>'+months.map(m=>'<option value="'+m+'">'+
    format(m+'-01',{month:'long',year:'numeric'})+'</option>').join('')+'</select></label>'+
    '</div><h2><span lang="te">ఈ నెల పండుగలు</span><small>Festivals this month</small></h2>'+
    (festivalLinks || '<p>Know a local tradition for this month? Select its date to share it.</p>')+'</aside></div>'+
    '<label>Find a festival or place<input id="search" type="search" placeholder="English or తెలుగు"></label><div id="matches" aria-live="polite"></div>';
  const selector=app.querySelector('#masam');
  if(selector) selector.onchange=()=>{if(selector.value) location.hash='masam/'+selector.value;};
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
  return '<article><h2 '+(r.te?'lang="te"':'')+'>'+escapeHTML(nameOf(r))+'</h2>'+(r.en&&r.te?'<p class="english-name">'+escapeHTML(r.en)+'</p>':'')+
    '<p class="meta">'+[r.masam,r.place,r.community].filter(Boolean).map(escapeHTML).join(' · ')+'</p>'+
    section('తెలుగులో',r.telugu,'te')+section('Festival account',r.story)+section('ప్రాముఖ్యం · Significance',r.significance)+section('ఆచారాలు · Cultural facts and customs',r.customs)+
    '<p class="meta">'+[r.origin?'Historical archive date':'Community record',r.credit,r.source].filter(Boolean).map(escapeHTML).join(' · ')+'</p>'+
    (r.archive_reference && /^https:\/\//.test(r.archive_reference)?'<p><a href="'+escapeHTML(r.archive_reference)+'">Read the cultural reference</a></p>':'')+
    '<a href="#share/'+r.id+'">Suggest a correction</a></article>';
}
function dayView(day, records) {
  month=day.slice(0,7);
  const period=masamOn(day);
  const back=calendarRoute==='masam/'+period?.start ? calendarRoute : 'month/'+month;
  app.innerHTML='<a href="#'+back+'">← Back to month</a><h1>'+format(day,{day:'numeric',month:'long',year:'numeric'})+'</h1>'+
    (period?'<p class="masam-line"><span lang="te">'+period.te+'</span> · '+period.en+' · Hyderabad calendar</p>':'')+
    (records.length?records.map(detail).join(''):'<p>No festival has been recorded for this date yet.</p>')+
    '<a class="action" href="#contribute/'+day+'">Share a tradition for this date</a>';
}
function form(item, day) {
  app.innerHTML='<a href="#month/'+month+'">← Calendar</a><h1 lang="te">'+(item?'సవరణ సూచించండి':'మీ ఊరి పండుగ')+
    '</h1><p>'+ (item?'Suggest a correction. ':'Share a local tradition. ') +'Include a festival name and an account in Telugu or English. Each contribution goes to a reviewer before publication.</p><form>'+
    Object.entries(fields).map(([key,label])=>{
      const value=escapeHTML(item?.[key] || (key==='day'?day:key==='masam' && !item?masamOn(day)?.en || '':''));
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
  if (!view) month=today.slice(0,7);
  const item=entries.find(r=>r.id===Number(id));
  const validDay=/^\d{4}-\d{2}-\d{2}$/.test(id)&&!Number.isNaN(+dateOf(id));
  if(view==='day'&&validDay)dayView(id,byDay.get(id)||[]);
  else if(view==='entry'&&item)dayView(item.day,[item]);
  else if(view==='share'||(view==='contribute'&&validDay))form(view==='share'?item:null,view==='contribute'?id:'');
  else {
    if(view==='month'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(id))month=id;
    const lunar=view==='masam' ? lunarMonths.find(p=>p.start===id) : null;
    if(lunar) month=lunar.start.slice(0,7);
    calendar(lunar);message='';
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
    today = indianDay(new Date());
    syncIndianDate();
    window.addEventListener('pageshow',syncIndianDate);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden) syncIndianDate();});
    render();window.addEventListener('hashchange',()=>{render();app.focus();});
  } catch {app.innerHTML='<p>The calendar could not load.</p><button id="retry">Try again</button>';document.querySelector('#retry').onclick=()=>location.reload();}
}
start();
