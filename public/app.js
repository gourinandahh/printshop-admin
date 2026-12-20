const $=s=>document.querySelector(s),e=v=>String(v??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const get=(o,p)=>p.split('.').reduce((a,k)=>a?.[k],o);
let token=localStorage.pt,LK={};
const toast=(m,er)=>{const t=$('#toast');t.textContent=m;t.className='s'+(er?' er':'');setTimeout(()=>t.className='',2600)};
async function api(p,o={}){const h={Authorization:'Bearer '+token};if(o.json){h['Content-Type']='application/json';o.body=JSON.stringify(o.json)}
 const r=await fetch('/api/'+p,{method:o.method,headers:h,body:o.body,cache:'no-store'});if(r.status===401){logout();throw new Error('Session expired')}
 const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||'Request failed');return j}
const logout=()=>{localStorage.removeItem('pt');token=null;boot()};
const badge=v=>{const t=v===true?'Active':v===false?'Inactive':v;return `<span class="badge b-${String(t).replace(' ','-')}">${e(t)}</span>`};
const img=u=>u?`<img src="${e(u)}" alt="">`:'';
const money=v=>v==null||v===''?'':'₹'+v;
const ST=[['true','Active'],['false','Inactive']],ENQ=['New','Contacted','In Progress','Completed','Rejected'];
async function lookups(){const[c,s]=await Promise.all([api('categories?limit=200'),api('services?limit=200')]);LK={categories:c.items.map(x=>[x._id,x.name]),services:s.items.map(x=>[x._id,x.name])}}
const opts=(o,sel)=>(typeof o==='string'?LK[o]:o).map(x=>Array.isArray(x)?x:[x,x]).map(([v,l])=>`<option value="${e(v)}" ${String(v)===String(sel)?'selected':''}>${e(l)}</option>`).join('');
const modal=h=>{const m=document.createElement('div');m.className='ov';m.innerHTML=`<div class="md"><button class="cl" aria-label="Close">✕</button>${h}</div>`;m.close=()=>m.remove();m.querySelector('.cl').onclick=m.close;document.body.append(m);return m};

/* ---------- resource config ---------- */
const EDC={bulk:[['minQty','Min qty'],['maxQty','Max qty'],['price','Price per page']],extras:[['name','Charge name'],['amount','Amount']]};
const edRow=(k,v={})=>`<div class="edrow">${EDC[k].map(([n,l])=>`<input data-n="${n}" type="${n==='name'?'text':'number'}" step="any" placeholder="${l}" aria-label="${l}" value="${e(v[n])}">`).join('')}<button type="button" class="x" aria-label="Remove" onclick="this.parentNode.remove()">✕</button></div>`;
const edGet=el=>[...el.querySelectorAll('.edrow')].map(r=>Object.fromEntries([...r.querySelectorAll('input')].map(i=>[i.dataset.n,i.type==='number'?(i.value===''?undefined:+i.value):i.value]))).filter(r=>Object.values(r).some(v=>v!==undefined&&v!==''));
const UNITS=['Per page','Per copy','Per piece','Per photo','Per hour','Per sq.ft','Per project'],DELIV=['Same day','1 day','2-3 days','3-5 days','1 week','2 weeks','Custom'];
const RES={
services:{t:'Service',h:'Services',a:'services',add:1,search:1,hideTitle:1,
 filters:[{k:'category',l:'All categories',o:'categories'},{k:'active',l:'Any status',o:ST}],
 cols:[['',r=>img(r.image)],['Service',r=>`<b>${e(r.name)}</b><br><small>${e(r.shortDescription)}</small>`],['Category','category.name'],['Starting price',r=>money(r.startingPrice)+(r.pricingUnit?' / '+e(r.pricingUnit.replace('Per ','')):'')],['Delivery','deliveryTime'],['Status',r=>badge(r.active)]],
 fields:[{k:'name',l:'Service name',t:'text',req:1},{k:'category',l:'Service category',t:'select',o:'categories',req:1},{k:'shortDescription',l:'Short description',t:'textarea',full:1},{k:'description',l:'Detailed description',t:'rich',full:1},{k:'image',l:'Service image',t:'image'},{k:'startingPrice',l:'Starting price (₹)',t:'number'},{k:'pricingUnit',l:'Pricing unit',t:'select',o:UNITS},{k:'deliveryTime',l:'Estimated delivery time',t:'select',o:DELIV},{k:'active',l:'Status',t:'status'}]},
gallery:{t:'Project',h:'Gallery Management',a:'gallery',add:1,search:0,gallery:1,
 filters:[{k:'category',l:'All categories',o:'categories'},{k:'active',l:'Any status',o:ST}],
 cols:[['',r=>img(r.image)],['Project','title'],['Category','category.name'],['Before / After',r=>img(r.beforeImage)+img(r.afterImage)],['Order','displayOrder'],['Status',r=>badge(r.active)]],
 fields:[{k:'title',l:'Project title',t:'text',req:1},{k:'category',l:'Category',t:'select',o:'categories'},{k:'image',l:'Image',t:'image'},{k:'displayOrder',l:'Display order',t:'number'},{k:'description',l:'Description',t:'textarea',full:1},{k:'beforeImage',l:'Before image',t:'image'},{k:'afterImage',l:'After image',t:'image'},{k:'active',l:'Status',t:'status'}]},
pricing:{t:'Pricing',h:'Pricing Management',a:'pricing',add:1,description:'A service can have many configurations, one per paper size, print type and side.',
 filters:[],
 cols:[['Service','service.name'],['Paper',r=>e(r.paperSize==='Custom'?'Custom '+(r.customSize||''):r.paperSize)],['Print type','printType'],['Per page',r=>money(r.perPagePrice)],['Bulk slabs',r=>(r.bulk||[]).map(b=>`${b.minQty}–${b.maxQty||'+'}: ₹${b.price}`).map(e).join('<br>')],['Extra charges',r=>(r.extras||[]).map(b=>`${e(b.name)}: ₹${b.amount}`).join('<br>')]],
 fields:[{k:'service',l:'Service',t:'select',o:'services',req:1},{k:'paperSize',l:'Paper size',t:'select',o:['A4','A3','Custom']},{k:'customSize',l:'Custom size (if Custom)',t:'text'},{k:'printType',l:'Print type',t:'select',o:['Black & White','Colour']},{k:'side',l:'Printing side',t:'select',o:['Single-sided','Double-sided']},{k:'perPagePrice',l:'Per-page price (₹)',t:'number'},{k:'bulk',l:'Bulk pricing slabs',t:'bulk',full:1},{k:'extras',l:'Additional charges',t:'extras',full:1}]},
enquiries:{t:'Enquiry',h:'Enquiry Management',a:'enquiries',search:1,dates:1,
 filters:[{k:'service',l:'All services',o:'services'},{k:'status',l:'Any status',o:ENQ}],
 cols:[['Date',r=>new Date(r.createdAt).toLocaleDateString('en-IN')],['Customer',r=>`<b>${e(r.customerName)}</b><br><small>${e(r.phone)}</small>`],['Service','service.name'],['Pages','pages'],['Status',r=>badge(r.status)]],view:1}};

function fld(f,it){
 const raw=f.t==='status'?String(it?.active??true):(it?.[f.k]?._id??it?.[f.k]??'');
 const v=raw==null?'':raw,id='f_'+f.k;
 let control='';
 if(f.t==='select'||f.t==='status') control=`<select id="${id}" ${f.req?'required':''}>${f.t==='status'?opts(ST,v):'<option value="">Select…</option>'+opts(f.o,v)}</select>`;
 else if(f.t==='textarea') control=`<textarea id="${id}" rows="3" ${f.req?'required':''}>${e(v)}</textarea>`;
 else if(f.t==='rich') control=`<div id="${id}" class="rich-editor"></div>`;
 else if(f.t==='image') control=`<input id="${id}" type="file" accept="image/jpeg,image/png,image/webp,image/gif">${v?`<small>Current: <a href="${e(v)}" target="_blank" rel="noopener">view image</a> (choose a file to replace)</small>`:''}`;
 else if(EDC[f.t]) control=`<div id="${id}">${(it?.[f.k]||[]).map(x=>edRow(f.t,x)).join('')}</div><button type="button" class="btn sm" onclick="this.previousElementSibling.insertAdjacentHTML('beforeend',edRow('${f.t}'))">+ Add row</button>`;
 else control=`<input id="${id}" type="${f.t}" ${f.t==='number'?'step="any" min="0"':''} value="${e(v)}" ${f.req?'required':''}>`;
 return `<div class="field ${f.full||f.t==='rich'?'full':''}"><label for="${id}">${e(f.l)}${f.req?' *':''}</label>${control}</div>`;
}
async function openForm(c,it){await lookups();const m=modal(`<h3>${it?'Edit':'Add'} ${c.t.toLowerCase()}</h3><form class="grid">${c.fields.map(f=>fld(f,it)).join('')}<div class="full"><button class="btn pri">Save changes</button></div></form>`),qs={};
 // labels wrap rich/edit blocks; use div wrappers for those so clicks don't retarget
 c.fields.filter(f=>f.t==='rich').forEach(f=>{const host=m.querySelector('#f_'+f.k);if(window.Quill){qs[f.k]=new Quill(host,{theme:'snow'});qs[f.k].root.innerHTML=it?.[f.k]||''}else{qs[f.k]=null;host.innerHTML=`<textarea rows=6 aria-label="${e(f.l)}">${e(it?.[f.k]||'')}</textarea>`}});
 m.querySelector('form').onsubmit=async ev=>{ev.preventDefault();const fd=new FormData();
  for(const f of c.fields){const el=m.querySelector('#f_'+f.k);if(f.t==='rich')fd.append(f.k,qs[f.k]?qs[f.k].root.innerHTML:el.querySelector('textarea').value);else if(f.t==='image'){if(el.files[0])fd.append(f.k,el.files[0])}else if(EDC[f.t])fd.append(f.k,JSON.stringify(edGet(el)));else if(f.t==='status')fd.append('active',el.value);else fd.append(f.k,el.value)}
  try{await api(c.a+(it?'/'+it._id:''),{method:it?'PUT':'POST',body:fd});m.close();toast('Saved');c.reload()}catch(x){toast(x.message,1)}}}

function enqView(r,reload){const m=modal(`<h3>Enquiry from ${e(r.customerName)}</h3><dl class="dl"><dt>Date</dt><dd>${new Date(r.createdAt).toLocaleString('en-IN')}</dd><dt>Phone</dt><dd>${e(r.phone)}</dd><dt>Email</dt><dd>${e(r.email)}</dd><dt>Service</dt><dd>${e(r.service?.name)}</dd><dt>Pages</dt><dd>${e(r.pages)}</dd><dt>Language</dt><dd>${e(r.language)}</dd><dt>Requirements</dt><dd>${e(r.requirements)}</dd><dt>Document</dt><dd>${r.document?'<button class="btn sm" id="dd">Download document</button>':'None uploaded'}</dd><dt>Status</dt><dd><select id="es" style="width:auto">${opts(ENQ,r.status)}</select> <button class="btn pri sm" id="eu">Update status</button></dd></dl>`);
 if(r.document)m.querySelector('#dd').onclick=()=>dl(`enquiries/${r._id}/document`,'enquiry-'+r._id.slice(-5)+'-document');
 m.querySelector('#eu').onclick=async()=>{try{await api('enquiries/'+r._id,{method:'PUT',json:{status:m.querySelector('#es').value}});toast('Status updated');m.close();reload()}catch(x){toast(x.message,1)}}}
async function dl(p,name){try{const r=await fetch('/api/'+p,{headers:{Authorization:'Bearer '+token}});if(!r.ok)throw new Error((await r.json()).error||'Download failed');const a=document.createElement('a');const url=URL.createObjectURL(await r.blob());a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(x){toast(x.message,1)}}

const pager=(p,go)=>`<div class="pg"><span>${p.total} record${p.total==1?'':'s'}</span><button class="btn sm" ${p.page<=1?'disabled':''} data-p="${p.page-1}">Previous</button><span>Page ${p.page} of ${p.pages||1}</span><button class="btn sm" ${p.page>=p.pages?'disabled':''} data-p="${p.page+1}">Next</button></div>`;
const cell=(c,r)=>typeof c[1]==='function'?c[1](r):e(get(r,c[1]));
async function listPage(c){await lookups();const M=$('#main');let page=1;
 const controls=c.search||c.filters.length||c.dates;
 M.innerHTML=`${c.hideTitle?'':`<h2>${c.h}</h2>`}${c.description?`<div class="page-intro"><p>${e(c.description)}</p><button type="button" class="btn pri" id="ad">+ Add ${c.t.toLowerCase()}</button></div>`:''}${controls?`<form class="bar" id="fl">${c.search?'<input class="grow" name="q" placeholder="Search…" aria-label="Search">':''}${c.filters.map(f=>`<select name="${f.k}" aria-label="${f.l}"><option value="">${f.l}</option>${opts(f.o)}</select>`).join('')}${c.dates?'<label>From<input type="date" name="from"></label><label>To<input type="date" name="to"></label>':''}${c.add&&!c.description?'<button type="button" class="btn pri" id="ad" style="margin-left:auto">+ Add '+c.t.toLowerCase()+'</button>':''}</form>`:''}<div id="tb"></div>`;
 async function load(){const f=$('#fl'),qs=new URLSearchParams(f?[...new FormData(f)].filter(x=>x[1]):[]);qs.set('page',page);
  try{const p=await api(c.a+'?'+qs);
   const table=p.items.length?`<div class="tw"><table><thead><tr>${c.cols.map(x=>`<th>${x[0]}</th>`).join('')}<th></th></tr></thead><tbody>${p.items.map((r,i)=>`<tr>${c.cols.map(x=>`<td>${cell(x,r)}</td>`).join('')}<td class="act"><button class="btn sm" data-a="e" data-i="${i}">${c.view?'View':'Edit'}</button> <button class="btn sm del" data-a="d" data-i="${i}">Delete</button></td></tr>`).join('')}</tbody></table></div>${pager(p)}`:`<div class="tw empty">Nothing here yet${c.add?'. Use “Add” to create the first one.':'.'}</div>`;
   const cards=p.items.length?`<div class="gallery-grid">${p.items.map((r,i)=>`<article class="gallery-card"><div class="gallery-image">${r.image?`<img src="${e(r.image)}" alt="">`:''}</div><div class="gallery-content"><h3>${e(r.title)} ${badge(r.active)}</h3><small>${e(r.category?.name||'No category')}</small><p>${e(r.description||'Completed for a local client.')}</p><div class="gallery-actions"><button class="btn sm" data-a="e" data-i="${i}">Edit</button><button class="btn sm del" data-a="d" data-i="${i}">Delete</button></div></div></article>`).join('')}</div>${pager(p)}`:`<div class="tw empty">Nothing here yet. Use “Add project” to create the first one.</div>`;
   $('#tb').innerHTML=c.gallery?cards:table;
   $('#tb').onclick=async ev=>{const b=ev.target.closest('button');if(!b)return;if(b.dataset.p){page=+b.dataset.p;return load()}const r=p.items[b.dataset.i];
    if(b.dataset.a==='d'){if(confirm('Delete this '+c.t.toLowerCase()+'? This cannot be undone.')){await api(c.a+'/'+r._id,{method:'DELETE'});toast('Deleted');load()}}
    else c.view?enqView(r,load):openForm(c,r)}}catch(x){toast(x.message,1)}}
 c.reload=load;if($('#fl')){$('#fl').oninput=()=>{page=1;load()};$('#fl').onsubmit=ev=>ev.preventDefault()}if(c.add)$('#ad').onclick=()=>openForm(c);load()}

/* ---------- categories ---------- */
const CAT={t:'Category',a:'categories',fields:[{k:'name',l:'Category name',t:'text',req:1},{k:'active',l:'Status',t:'status'}]};
async function catPage(){const M=$('#main');CAT.reload=load;M.innerHTML=`<h2>Service Categories</h2><div class="bar"><button class="btn pri" id="ad" style="margin-left:auto">+ Add category</button></div><div id="tb"></div>`;$('#ad').onclick=()=>openForm(CAT);
 M.querySelector('.bar').insertAdjacentHTML('afterbegin','<p class="page-note">Use Up and Down to set the order customers see.</p>');
 async function load(){const[p,s]=await Promise.all([api('categories?limit=200'),api('services?limit=200')]),it=p.items,count={};
  s.items.forEach(r=>{count[r.category?._id||r.category]=(count[r.category?._id||r.category]||0)+1});
  $('#tb').innerHTML=`<div class="tw"><table><thead><tr><th>Order</th><th>Category</th><th>Services</th><th>Status</th><th></th></tr></thead><tbody>${it.map((r,i)=>`<tr><td><span class="ord"><button class="btn sm" aria-label="Move up" ${i?'':'disabled'} data-a="u" data-i="${i}">↑</button><button class="btn sm" aria-label="Move down" ${i<it.length-1?'':'disabled'} data-a="v" data-i="${i}">↓</button></span> ${i+1}</td><td><b>${e(r.name)}</b></td><td>${count[r._id]||0}</td><td>${badge(r.active)}</td><td class="act"><button class="btn sm" data-a="t" data-i="${i}">${r.active?'Deactivate':'Activate'}</button> <button class="btn sm" data-a="e" data-i="${i}">Edit</button> <button class="btn sm del" data-a="d" data-i="${i}">Delete</button></td></tr>`).join('')}</tbody></table></div>`;
  $('#tb').onclick=async ev=>{const b=ev.target.closest('button');if(!b)return;const i=+b.dataset.i,r=it[i],a=b.dataset.a;try{
   if(a==='e')return openForm(CAT,r);
   if(a==='t')await api('categories/'+r._id,{method:'PUT',json:{active:!r.active}});
   if(a==='d'){if(!confirm(`Delete “${r.name}”? Services using it will lose their category.`))return;await api('categories/'+r._id,{method:'DELETE'})}
   if(a==='u'||a==='v'){const j=a==='u'?i-1:i+1;[it[i],it[j]]=[it[j],it[i]];await api('categories/reorder',{method:'PUT',json:{ids:it.map(x=>x._id)}})}
   load()}catch(x){toast(x.message,1)}}}load()}

/* ---------- dashboard ---------- */
async function dash(){const d=await api('dashboard'),L=[['Total services',d.totalServices],['Active services',d.activeServices],['Total enquiries',d.totalEnquiries],['New enquiries',d.newEnquiries],['In progress',d.inProgressEnquiries],['Completed',d.completedEnquiries],['Gallery projects',d.totalGallery]];
 $('#main').innerHTML=`<h2>Dashboard</h2><div class="cards">${L.map(([l,v])=>`<div class="card"><b>${v}</b>${l}</div>`).join('')}</div><section class="recent"><h3>Recent enquiries</h3>${d.recent.length?`<div class="tw"><table><thead><tr><th>Customer</th><th>Service</th><th>Date</th><th>Status</th></tr></thead><tbody>${d.recent.map(r=>`<tr><td>${e(r.customerName)} · ${e(r.phone)}</td><td>${e(r.service?.name)}</td><td>${new Date(r.createdAt).toLocaleDateString('en-IN')}</td><td>${badge(r.status)}</td></tr>`).join('')}</tbody></table></div>`:'<div class="tw empty">No enquiries yet.</div>'}</section>`}

/* ---------- reports ---------- */
const RT={services:'Services Report',categories:'Categories Report',gallery:'Gallery Report',enquiries:'Enquiry Report',pricing:'Pricing Report'};
const RF={services:['category','service','active'],categories:['category','active'],gallery:['category','active'],enquiries:['from','to','service','status','name','phone'],pricing:['category','service']};
const RC={from:()=>'<label>From<input type="date" name="from"></label>',to:()=>'<label>To<input type="date" name="to"></label>',category:()=>`<label>Service category<select name="category"><option value="">All</option>${opts('categories')}</select></label>`,service:()=>`<label>Service<select name="service"><option value="">All</option>${opts('services')}</select></label>`,active:()=>`<label>Active / Inactive<select name="active"><option value="">All</option>${opts(ST)}</select></label>`,status:()=>`<label>Enquiry status<select name="status"><option value="">All</option>${opts(ENQ)}</select></label>`,name:()=>'<label>Customer name<input name="name"></label>',phone:()=>'<label>Phone number<input name="phone"></label>'};
async function reports(){await lookups();let page=1;const M=$('#main');
 M.innerHTML=`<h2>Reports & Downloads</h2><div class="report-tabs" id="rt">${Object.entries(RT).map(([k,v])=>`<button type="button" data-report="${k}">${v}</button>`).join('')}</div><div class="report-toolbar"><form class="bar report-filters" id="rf"></form><div class="report-actions"><button class="btn" data-f="xlsx">Excel</button><button class="btn" data-f="csv">CSV</button><button class="btn pri" data-f="pdf">PDF</button></div></div><div id="tb"></div>`;
 let type='services';
 const qs=f=>{const q=new URLSearchParams([...new FormData($('#rf'))].filter(x=>x[1]));if(f)q.set('format',f);else q.set('page',page);return q};
 async function load(){try{const p=await api(`reports/${type}?${qs()}`);$('#tb').innerHTML=p.rows.length?`<div class="tw"><table><thead><tr>${p.head.map(h=>`<th>${e(h)}</th>`).join('')}</tr></thead><tbody>${p.rows.map(r=>`<tr>${r.map(c=>`<td>${e(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${pager(p)}`:'<div class="tw empty">No records match these filters.</div>'}catch(x){toast(x.message,1)}}
 const draw=()=>{$('#rf').innerHTML=RF[type].map(k=>RC[k]()).join('');$('#rt').querySelectorAll('[data-report]').forEach(b=>b.classList.toggle('on',b.dataset.report===type));page=1;load()};
 $('#rt').onclick=ev=>{const b=ev.target.closest('[data-report]');if(!b)return;type=b.dataset.report;draw()};
 $('#rf').oninput=()=>{page=1;load()};$('#rf').onsubmit=ev=>ev.preventDefault();
 $('#tb').onclick=ev=>{const b=ev.target.closest('[data-p]');if(b){page=+b.dataset.p;load()}};
 M.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>dl(`reports/${type}?${qs(b.dataset.f)}`,`${type}-report.${b.dataset.f}`));draw()}

/* ---------- router ---------- */
const PAGES={dashboard:['Dashboard',dash],services:['Services Management',()=>listPage(RES.services)],categories:['Service Categories',catPage],gallery:['Gallery Management',()=>listPage(RES.gallery)],enquiries:['Enquiry Management',()=>listPage(RES.enquiries)],pricing:['Pricing Management',()=>listPage(RES.pricing)],reports:['Reports & Downloads',reports]};
async function route(){const k=location.hash.slice(1)||'dashboard',p=PAGES[k]||PAGES.dashboard;
 $('#nav').innerHTML=Object.entries(PAGES).map(([id,[l]])=>`<a href="#${id}" class="${id===k?'on':''}">${l}</a>`).join('');try{await p[1]();const h=$('#main').querySelector('h2');if(h){const head=document.createElement('header'),date=document.createElement('time');head.className='page-head';date.textContent=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric'}).format(new Date());h.replaceWith(head);head.append(h,date)}}catch(x){toast(x.message,1)}}
function boot(){$('#login').hidden=!!token;$('#app').hidden=!token;if(token)route()}
window.onhashchange=()=>token&&route();$('#out').onclick=logout;

$('#lf').onsubmit = async ev => {
  ev.preventDefault();
  $('#le').textContent = '';

  try {
    const r = await fetch('/api/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(
        Object.fromEntries(new FormData(ev.target))
      )
    });

    const text = await r.text();

    let j = {};
    try {
      j = text ? JSON.parse(text) : {};
    } catch {
      throw new Error('Server returned an invalid response.');
    }

    if (!r.ok) {
      throw new Error(j.error || 'Login failed. Check your credentials.');
    }

    if (!j.token) {
      throw new Error('Login successful, but authentication token is missing.');
    }

    token = j.token;
    localStorage.setItem('pt', token);

    boot();

  } catch (x) {
    $('#le').textContent = x.message;
  }
};
boot();
