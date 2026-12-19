const M=require('./models'),ExcelJS=require('exceljs'),PDF=require('pdfkit');
const rx=v=>new RegExp(String(v).replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i');
const dt=(q,f={})=>{if(q.from||q.to)f.createdAt={...(q.from&&{$gte:new Date(q.from)}),...(q.to&&{$lte:new Date(q.to+'T23:59:59.999')})};return f};
const act=(q,f)=>{if(q.active)f.active=q.active==='true';return f};
const d=v=>v?new Date(v).toLocaleDateString('en-IN'):'';
const st=v=>v?'Active':'Inactive';
const R={
services:{title:'Services Report',model:M.Service,pop:'category',
 filter:async q=>{const f=act(q,dt(q));if(q.category)f.category=q.category;if(q.service)f._id=q.service;return f},
 cols:[['Service',x=>x.name],['Category',x=>x.category?.name],['Starting price',x=>x.startingPrice],['Pricing unit',x=>x.pricingUnit],['Delivery time',x=>x.deliveryTime],['Status',x=>st(x.active)]]},
categories:{title:'Categories Report',model:M.Category,sort:'order',
 filter:async q=>{const f=act(q,dt(q));if(q.category)f._id=q.category;return f},
 ctx:async()=>{const a=await M.Service.aggregate([{$group:{_id:'$category',total:{$sum:1},active:{$sum:{$cond:['$active',1,0]}}}}]);return Object.fromEntries(a.map(x=>[x._id,x]))},
 cols:[['Category',x=>x.name],['Order',x=>x.order],['Status',x=>st(x.active)],['Total services',(x,c)=>c[x._id]?.total||0],['Active services',(x,c)=>c[x._id]?.active||0]]},
gallery:{title:'Gallery Report',model:M.Gallery,pop:'category',sort:'displayOrder',
 filter:async q=>{const f=act(q,dt(q));if(q.category)f.category=q.category;return f},
 cols:[['Project title',x=>x.title],['Category',x=>x.category?.name],['Display order',x=>x.displayOrder],['Display status',x=>st(x.active)],['Added',x=>d(x.createdAt)]]},
enquiries:{title:'Enquiry Report',model:M.Enquiry,pop:'service',
 filter:async q=>{const f=dt(q);if(q.status)f.status=q.status;if(q.service)f.service=q.service;if(q.name)f.customerName=rx(q.name);if(q.phone)f.phone=rx(q.phone);return f},
 cols:[['Date',x=>d(x.createdAt)],['Customer',x=>x.customerName],['Phone',x=>x.phone],['Email',x=>x.email],['Service',x=>x.service?.name],['Pages',x=>x.pages],['Language',x=>x.language],['Requirements',x=>x.requirements],['Status',x=>x.status]]},
pricing:{title:'Pricing Report',model:M.Pricing,pop:'service',sort:'service',
 filter:async q=>{const f={};if(q.service)f.service=q.service;if(q.category)f.service={$in:await M.Service.find({category:q.category}).distinct('_id')};return f},
 cols:[['Service',x=>x.service?.name],['Paper size',x=>x.paperSize==='Custom'?'Custom '+(x.customSize||''):x.paperSize],['Print type',x=>x.printType],['Side',x=>x.side],['Per-page price',x=>x.perPagePrice],['Bulk slabs',x=>(x.bulk||[]).map(b=>`${b.minQty}-${b.maxQty||'+'}: ${b.price}`).join('; ')],['Additional charges',x=>(x.extras||[]).map(b=>`${b.name}: ${b.amount}`).join('; ')]]}};
exports.rx=rx;exports.dt=dt;
exports.run=async(type,q,all)=>{const r=R[type];if(!r)return null;const f=await r.filter(q),page=Math.max(+q.page||1,1),limit=Math.min(+q.limit||10,100);
 let qr=r.model.find(f).sort(r.sort||'-createdAt');if(r.pop)qr=qr.populate(r.pop);if(!all)qr=qr.skip((page-1)*limit).limit(limit);
 const [docs,total]=await Promise.all([qr.lean(),r.model.countDocuments(f)]),c=r.ctx?await r.ctx():{};
 return{title:r.title,head:r.cols.map(c=>c[0]),rows:docs.map(x=>r.cols.map(k=>k[1](x,c)??'')),total,page,pages:Math.ceil(total/limit)}};
const csvc=v=>{v=String(v??'');if(/^[\s]*[=+@-]/.test(v))v="'"+v;return /[",\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
exports.send=async(res,type,fmt,r,q)=>{const biz=process.env.BUSINESS_NAME||'Print Shop',fn=`${type}-report-${new Date().toISOString().slice(0,10)}`;
 if(fmt==='csv'){res.setHeader('Content-Type','text/csv');res.setHeader('Content-Disposition',`attachment; filename=${fn}.csv`);return res.send('\ufeff'+[r.head,...r.rows].map(x=>x.map(csvc).join(',')).join('\n'))}
 if(fmt==='xlsx'){const wb=new ExcelJS.Workbook(),ws=wb.addWorksheet(r.title.slice(0,31));ws.addRow(r.head).font={bold:true};r.rows.forEach(x=>ws.addRow(x));
  ws.columns.forEach((c,i)=>c.width=Math.min(45,Math.max(r.head[i].length+4,...r.rows.slice(0,200).map(x=>String(x[i]??'').length+2))));ws.autoFilter={from:{row:1,column:1},to:{row:1,column:r.head.length}};ws.views=[{state:'frozen',ySplit:1}];
  res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');res.setHeader('Content-Disposition',`attachment; filename=${fn}.xlsx`);await wb.xlsx.write(res);return res.end()}
 res.setHeader('Content-Type','application/pdf');res.setHeader('Content-Disposition',`attachment; filename=${fn}.pdf`);
 const p=new PDF({size:'A4',layout:'landscape',margin:30});p.pipe(res);
 p.font('Helvetica-Bold').fontSize(16).text(biz,{align:'center'}).fontSize(13).text(r.title,{align:'center'}).font('Helvetica').fontSize(9)
  .text(`Date range: ${q.from||'Beginning'} to ${q.to||'Today'}   |   Generated: ${new Date().toLocaleString('en-IN')}   |   Records: ${r.total}`,{align:'center'}).moveDown();
 const w=(p.page.width-60)/r.head.length,row=(cells,b)=>{if(p.y>p.page.height-60){p.addPage();head()}const y=p.y;p.font(b?'Helvetica-Bold':'Helvetica').fontSize(8);cells.forEach((c,i)=>p.text(String(c??''),30+i*w,y,{width:w-5,height:22,ellipsis:true}));p.y=y+24;if(!b)p.moveTo(30,y+20).lineTo(p.page.width-30,y+20).strokeColor('#ddd').stroke()},head=()=>row(r.head,1);
 head();r.rows.forEach(x=>row(x));p.end()};
