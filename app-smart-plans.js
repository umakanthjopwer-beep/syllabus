const SMART_PLAN_API="https://sqgytgudepsgucpkecbl.supabase.co/functions/v1/yearplan-smart-api";
let smartDraft=null;

const _applyRemoteDataSmart=applyRemoteData;
applyRemoteData=function(r){
  _applyRemoteDataSmart(r);
  const rawWeeks=r.weeks||[];
  for(const p of data.plans){
    const pw=rawWeeks.filter(w=>w.year_plan_id===p.id);
    const subjects=[...new Set([p.subject,...pw.map(w=>canonicalSubject(REMOTE.subjectById.get(w.subject_id)?.name||"")).filter(Boolean)])];
    p.subjects=subjects;
    p.weeks=pw.map(w=>({
      week:w.week_label||dateRangeLabel(w.start_date,w.end_date),weekLabel:w.week_label||dateRangeLabel(w.start_date,w.end_date),weekNo:Number(w.week_no||0),
      startDate:w.start_date||"",endDate:w.end_date||"",workingDays:w.working_days==null?null:Number(w.working_days),plannedPeriods:w.planned_periods==null?null:Number(w.planned_periods),
      topic:w.topic||"",grade:w.grade==null?null:Number(w.grade),subject:canonicalSubject(REMOTE.subjectById.get(w.subject_id)?.name||p.subject)
    }));
  }
};

function dateRangeLabel(a,b){
  if(!a)return"";const f=s=>{const d=new Date(s+"T00:00:00");return d.toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"})};
  return !b||a===b?f(a):`${f(a)} - ${f(b)}`;
}
function planSubjects(p){return p.subjects?.length?p.subjects:[p.subject].filter(Boolean)}
function planHasSubject(p,s){return planSubjects(p).some(x=>same(x,s))}
function planRowsFor(section,subject){const g=Number(sectionMeta(section).grade);const p=visiblePlans().find(x=>x.enabled!==false&&x.assignedSections.includes(section)&&planHasSubject(x,subject));if(!p)return{plan:null,rows:[]};return{plan:p,rows:(p.weeks||[]).filter(w=>(w.grade==null||Number(w.grade)===g)&&same(w.subject||p.subject,subject)).sort((a,b)=>String(a.startDate).localeCompare(String(b.startDate)))}}

function smartStyles(){
  if(document.getElementById("smartPlanStyles"))return;const s=document.createElement("style");s.id="smartPlanStyles";s.textContent=`
  .smart-steps{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:18px 0 20px}.smart-step{text-align:center;position:relative;font-size:10px;color:#8793a5;font-weight:800}.smart-step b{width:34px;height:34px;margin:0 auto 7px;border-radius:50%;display:grid;place-items:center;background:#edf1f6;color:#78879c}.smart-step.done b{background:#e5f7ef;color:#14845b}.smart-step.active b{background:#2359a7;color:#fff}.smart-file{border:1px solid #dce4ef;border-radius:14px;padding:15px;display:flex;gap:12px;align-items:center}.smart-file-icon{width:50px;height:50px;border-radius:12px;background:#eaf1fc;color:#1c57a3;display:grid;place-items:center;font-weight:900}.smart-file-info{flex:1;min-width:0}.smart-file-info strong,.smart-file-info small{display:block}.smart-file-info strong{font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.smart-file-info small{font-size:10px;color:#8794a6;margin-top:5px}.smart-detect{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:14px 0}.detect-card{border:1px solid #dce4ef;border-radius:11px;padding:11px}.detect-card small{display:block;color:#8995a6;font-size:8px;text-transform:uppercase;letter-spacing:.5px}.detect-card b{display:block;margin-top:6px;font-size:11px}.smart-choice-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:9px}.smart-choice{border:1px solid #d9e2ee;border-radius:11px;padding:11px;display:flex;gap:9px;align-items:flex-start;background:#fff}.smart-choice.selected{border-color:#3271ce;background:#f2f7ff;box-shadow:inset 0 0 0 1px #3271ce}.smart-choice input{accent-color:#2664bd}.smart-choice b{font-size:10px}.smart-choice small{display:block;font-size:8px;color:#94a0b1;margin-top:4px}.smart-section-title{display:flex;justify-content:space-between;align-items:center;gap:12px;margin:18px 0 10px}.smart-section-title h4{margin:0;font-size:13px}.smart-actions{display:flex;gap:6px;flex-wrap:wrap}.smart-actions button{border:1px solid #d8e1ec;background:#fff;border-radius:9px;padding:7px 9px;color:#28568f;font-size:9px;font-weight:800}.smart-verified{background:#eaf8f1;border:1px solid #bde8d3;color:#19714f;border-radius:12px;padding:12px 14px;font-size:10px;margin:12px 0}.smart-preview{max-height:330px;overflow:auto;border:1px solid #dfe6ef;border-radius:12px}.smart-preview table{min-width:720px}.recovered-chip{background:#fff6db;color:#8b6712}.smart-publish{display:flex;justify-content:space-between;align-items:center;gap:15px;padding-top:17px;border-top:1px solid #e4e9f0;margin-top:17px}.smart-publish strong{font-size:12px}.smart-publish small{display:block;color:#8b96a6;font-size:9px;margin-top:4px}@media(max-width:800px){.smart-detect,.smart-choice-grid{grid-template-columns:1fr 1fr}}@media(max-width:520px){.smart-detect,.smart-choice-grid{grid-template-columns:1fr}.smart-publish{align-items:flex-start;flex-direction:column}.smart-publish .primary{width:100%}}
  `;document.head.appendChild(s)
}
function injectSmartYearPlans(){
  smartStyles();const sec=document.getElementById("yearplans");if(!sec||sec.dataset.smart==="1")return;sec.dataset.smart="1";
  sec.innerHTML=`
  <div class="page-head"><div><div class="eyebrow blue-text">YEAR PLANS</div><h2>Smart Year Plan import</h2><p>Upload the file once. Class, subject, orientation, sections and handling teachers are detected from the plan and existing school mapping.</p></div></div>
  <div class="panel" id="smartImportPanel">
    <div class="panel-head"><div><div class="eyebrow">NEW IMPORT</div><h3>Year-plan file</h3></div><span class="soft-badge">PDF · XLSX · XLS · CSV · ZIP</span></div>
    <div class="smart-steps"><div class="smart-step active" id="sp1"><b>1</b>Upload</div><div class="smart-step" id="sp2"><b>2</b>Review</div><div class="smart-step" id="sp3"><b>3</b>Assign</div><div class="smart-step" id="sp4"><b>4</b>Publish</div></div>
    <div id="smartChooser"><label class="restore-box"><span><b>Choose Year Plan or Monthly Micro Plans</b><br><small class="small-muted">No class, subject or teacher entry is required before upload.</small></span><input id="smartPlanFile" type="file" accept=".pdf,.xlsx,.xls,.csv,.zip" multiple></label></div>
    <div id="smartReview" class="hidden"></div>
  </div>
  <div class="panel"><div class="panel-head"><div><div class="eyebrow">PUBLISHED PLANS</div><h3>Year-plan assignments</h3></div><input id="planSearch" class="search-input" placeholder="Search file, class, subject or section"></div><div id="planCards" class="plan-list"></div></div>`;
  document.getElementById("smartPlanFile").onchange=smartFileSelected;document.getElementById("planSearch").oninput=renderPlans;renderPlans()
}
async function loadPdfJs(){if(window.pdfjsLib)return window.pdfjsLib;await new Promise((resolve,reject)=>{const s=document.createElement("script");s.src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";s.onload=resolve;s.onerror=reject;document.head.appendChild(s)});window.pdfjsLib.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";return window.pdfjsLib}
function romanGrade(v){return({VI:6,VII:7,VIII:8,IX:9,X:10})[String(v||"").toUpperCase()]||null}
function detectGrades(text,name=""){
  const set=new Set();for(const m of text.matchAll(/Class\s*:\s*(VI{1,3}|IX|X)\b/gi)){const g=romanGrade(m[1]);if(g)set.add(g)}
  for(const m of text.matchAll(/Classes?\s+(VI|VII|VIII|IX|X)(?:\s*(?:to|[-–])\s*(VI|VII|VIII|IX|X))?/gi)){const a=romanGrade(m[1]),b=romanGrade(m[2]);if(a)set.add(a);if(a&&b)for(let g=Math.min(a,b);g<=Math.max(a,b);g++)set.add(g)}
  if(!set.size){for(const m of name.matchAll(/\b(6|7|8|9|10)(?:th)?\b/gi))set.add(Number(m[1]))}return[...set].sort((a,b)=>a-b)
}
function detectSubjects(text,name=""){
  const z=(text+" "+name),set=new Set();if(/TL[-\s]*(?:Bal Vatika|Hindi)|Hindi\s*\(TL/i.test(z))set.add("TL Hindi");if(/SL\s*Hindi/i.test(z))set.add("SL Hindi");if(/TL\s*Telugu/i.test(z))set.add("TL Telugu");if(/SL\s*Telugu/i.test(z))set.add("SL Telugu");
  if(/Track\s*[-–]?\s*A/i.test(z))set.add("Track A");if(/Track\s*[-–]?\s*B/i.test(z))set.add("Track B");
  for(const [rx,s] of [[/Subject\s*:\s*Physics|\bPhysics Year Plan/i,"Physics"],[/Subject\s*:\s*Chemistry|chemistry.*Year Plan/i,"Chemistry"],[/Subject\s*:\s*Biology|biology.*Year Plan/i,"Biology"],[/Subject\s*:\s*English|english.*Year Plan/i,"English"],[/Subject\s*:\s*Social|social.*Year Plan/i,"Social"],[/Subject\s*:\s*IT\b|information technology.*Year Plan/i,"IT"]])if(rx.test(z))set.add(s);
  return[...set]
}
function parseDateCell(v){
  const s=String(v??"").replaceAll("‐","-").replaceAll("–","-").replaceAll(".","-");const ds=[...s.matchAll(/(\d{1,2})-(\d{1,2})-(\d{4})/g)].map(m=>`${m[3]}-${m[2].padStart(2,"0")}-${m[1].padStart(2,"0")}`);return ds.length?[ds[0],ds[1]||ds[0]]:[null,null]
}
function excelSmartRows(wb,detectedSubjects){
  const out=[];for(const sn of wb.SheetNames){const ws=wb.Sheets[sn],matrix=XLSX.utils.sheet_to_json(ws,{header:1,defval:"",raw:false});let header=-1,cols={};for(let i=0;i<Math.min(matrix.length,25);i++){const row=matrix[i].map(x=>String(x).trim());const di=row.findIndex(x=>/^date$/i.test(x));if(di>=0){header=i;cols.date=di;cols.days=row.findIndex(x=>/working.*days/i.test(x));cols.period=row.findIndex(x=>/^periods?$/i.test(x));cols.topic=row.findIndex(x=>/^topic|content|syllabus/i.test(x));cols.a=row.findIndex(x=>/track\s*[-–]?\s*a/i.test(x));cols.b=row.findIndex(x=>/track\s*[-–]?\s*b/i.test(x));break}}
    const text=matrix.slice(0,12).flat().join(" "),grades=detectGrades(text+" "+sn);const grade=grades[0]||null;if(header<0)continue;
    for(let i=header+1;i<matrix.length;i++){const r=matrix[i],[start,end]=parseDateCell(r[cols.date]);if(!start)continue;const days=Number(String(r[cols.days]??"").match(/\d+/)?.[0]||0)||null,period=Number(String(r[cols.period]??"").match(/\d+/)?.[0]||0)||null;
      if(cols.a>=0&&String(r[cols.a]||"").trim())out.push({grade,subject:"Track A",startDate:start,endDate:end,workingDays:days,plannedPeriods:period,topic:String(r[cols.a]).trim()});
      if(cols.b>=0&&String(r[cols.b]||"").trim())out.push({grade,subject:"Track B",startDate:start,endDate:end,workingDays:days,plannedPeriods:period,topic:String(r[cols.b]).trim()});
      if(cols.topic>=0&&String(r[cols.topic]||"").trim())out.push({grade,subject:detectedSubjects[0]||"",startDate:start,endDate:end,workingDays:days,plannedPeriods:period,topic:String(r[cols.topic]).trim()});
    }
  }return out
}
async function smartParse(file){
  const ext=file.name.split(".").pop().toLowerCase();let text="",pages=0,rows=[];
  if(["xlsx","xls","csv"].includes(ext)&&window.XLSX){const wb=XLSX.read(await file.arrayBuffer(),{type:"array",cellDates:true});text=wb.SheetNames.map(n=>n+" "+XLSX.utils.sheet_to_csv(wb.Sheets[n])).join("\n");let subjects=detectSubjects(text,file.name);rows=excelSmartRows(wb,subjects);return smartDetection(file,text,wb.SheetNames.length,rows)}
  if(ext==="pdf"){const pdfjs=await loadPdfJs(),pdf=await pdfjs.getDocument({data:await file.arrayBuffer()}).promise;pages=pdf.numPages;const chunks=[];for(let i=1;i<=pdf.numPages;i++){const pg=await pdf.getPage(i),tc=await pg.getTextContent();chunks.push(tc.items.map(x=>x.str).join(" "))}text=chunks.join("\n");return smartDetection(file,text,pages,[])}
  text=await file.text();return smartDetection(file,text,1,[])
}
function smartDetection(file,text,pages,rows){
  const grades=detectGrades(text,file.name),subjects=detectSubjects(text,file.name);if(rows.length){for(const r of rows){if(r.grade&&!grades.includes(r.grade))grades.push(r.grade);if(r.subject&&!subjects.includes(r.subject))subjects.push(r.subject)}}grades.sort((a,b)=>a-b);
  let maps=data.setup.handlingMappings.filter(m=>m.activeForSyllabus&&grades.includes(Number(sectionMeta(m.section).grade))&&subjects.some(s=>same(s,m.subject)));
  let sections=[...new Set(maps.map(m=>m.section))];if(!sections.length)sections=SECTIONS.filter(s=>grades.includes(Number(s.grade))).map(s=>s.section);
  const orientations=[...new Set(sections.map(s=>sectionMeta(s).program).filter(Boolean))];const dateTokens=[...text.matchAll(/\b\d{1,2}[.\-]\d{1,2}[.\-]20\d{2}\b/g)].length;
  return{file,pages,text,grades,subjects,sections,orientations,rows,dateTokens}
}
// Bulk imports retain original files, require human review of extracted mappings,
 // and publish only approved rows through the existing authenticated save API.
let microBatch=[];
let microZipLoader;
async function loadMicroZip(){
  if(window.JSZip)return window.JSZip;
  if(!microZipLoader)microZipLoader=new Promise((resolve,reject)=>{
    const tag=document.createElement("script");tag.src="https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js";tag.onload=()=>window.JSZip?resolve(window.JSZip):reject(new Error("ZIP library unavailable"));tag.onerror=()=>reject(new Error("Could not load ZIP reader"));document.head.appendChild(tag);
  }).catch(e=>{microZipLoader=null;throw e});
  return microZipLoader;
}
async function expandMicroFiles(files){
  const out=[];let total=0;
  for(const f of files){
    if(!/\.zip$/i.test(f.name)){out.push(f);continue}
    if(f.size>80*1024*1024)throw new Error("ZIP exceeds 80 MB; split the archive.");
    const Z=await loadMicroZip(),z=await Z.loadAsync(await f.arrayBuffer());
    for(const entry of Object.values(z.files)){
      if(entry.dir||/(^|\/)(__MACOSX|\.)/.test(entry.name)||!/\.pdf$/i.test(entry.name))continue;
      if(out.length>=300)throw new Error("Maximum 300 PDFs per batch.");
      const estimated=entry._data?.uncompressedSize;
      if(!Number.isFinite(estimated)||estimated>20*1024*1024||total+estimated>150*1024*1024)throw new Error("Archive expanded-size limit exceeded.");
      const blob=await entry.async("blob");total+=blob.size;const pdf=new File([blob],entry.name.split("/").pop(),{type:"application/pdf"});Object.defineProperty(pdf,"microArchivePath",{value:entry.name});out.push(pdf);
    }
  }
  return out;
}
// Monthly PDFs use merged week cells and numbered period rows, not annual-plan date columns.
function microPathSubject(file){
  const p=String(file.microArchivePath||file.name);
  if(/(?:^|\/)Chemistry(?:\/|$)|\bChemistry\b/i.test(p))return "Chemistry";
  if(/(?:^|\/)Physics(?:\/|$)|\bPhysics\b/i.test(p))return "Physics";
  if(/(?:^|\/)Biology(?:\/|$)|\bBiology\b/i.test(p))return "Biology";
  if(/(?:^|\/)Social(?:\/|$)|\bSocial\b/i.test(p))return "Social";
  if(/(?:^|\/)English(?:\/|$)|\bEnglish\b/i.test(p))return "English";
  if(/(?:^|\/)Hindi(?:\/|$)|\bHindi\b/i.test(p))return /\bTL\b|third.language/i.test(file.name)?"TL Hindi":/\bSL\b|second.language/i.test(file.name)?"SL Hindi":"";
  if(/\bTelugu\b/i.test(p)&&/\b(?:TG|Telangana)\b/i.test(p)&&!/\b(?:AP|Andhra Pradesh)\s*(?:CBSE\s*)?(?:SL|TL)\s*Telugu/i.test(file.name))return /\bTL\b|third.language/i.test(p)?"TL Telugu":/\bSL\b|second.language/i.test(p)?"SL Telugu":"";
  return "";
}
async function parseMonthlyPeriodTable(file){
  let subject=microPathSubject(file);
  const title=file.name,code=title.match(/\b[CL]\s*([2-5])\b/i),roman=title.match(/\b(?:Class(?:es)?\s+)?(VIII|VII|VI|IX)\b/i);
  const grade=code?11-Number(code[1]):roman?romanGrade(roman[1]):null;if(!grade)return null;
  const lib=await loadPdfJs(),pdf=await lib.getDocument({data:await file.arrayBuffer()}).promise;
  const groups=[],allText=[];let current=null,previous=null,uncertain=false;
  const clean=s=>String(s||"").replace(/\s+/g," ").trim();
  const date=s=>{const m=s.match(/^(\d{1,2})[.\/-](\d{1,2})[.\/-](2026)$/);return m?m[3]+"-"+m[2].padStart(2,"0")+"-"+m[1].padStart(2,"0"):""};
  for(let pn=1;pn<=pdf.numPages;pn++){
    const pg=await pdf.getPage(pn),tc=await pg.getTextContent(),items=tc.items.map(t=>({s:clean(t.str),x:t.transform[4],y:t.transform[5],w:t.width||0})).filter(t=>t.s);
    const pageText=items.map(t=>t.s).join(" ");allText.push(pageText);
    if(!subject&&/Hindi/i.test(file.microArchivePath||"")&&/मल्हार|क्षितिज|स्पर्श|कृतिका|संचयन/.test(pageText))subject="SL Hindi";
    if(!subject&&/TG Telugu/i.test(file.microArchivePath||"")&&/SL\s*[-–]?\s*Telugu/i.test(pageText))subject="SL Telugu";
    const head=items.find(t=>/^PERIOD$/i.test(t.s)),topic=items.find(t=>/^TOPIC$/i.test(t.s)),work=items.find(t=>/^WORKING$/i.test(t.s));
    if(head&&topic&&work){const h=head.x+head.w/2;previous={left:h-35,right:h+30,top:Math.min(head.y,topic.y,work.y)};}
    if(!previous){uncertain=true;continue}
    const l=previous,top=head&&topic&&work?l.top-20:Infinity;
    const dates=items.filter(t=>t.x<l.left&&t.y<top&&date(t.s)).sort((a,b)=>b.y-a.y);
    const days=items.filter(t=>t.x<l.left&&t.y<top&&/\d+\s*DAYS/i.test(t.s)).sort((a,b)=>b.y-a.y);
    const anchors=items.filter(t=>t.x>=l.left&&t.x<l.right&&t.y<top&&/^Period\s*[-–:]?\s*\d+$/i.test(t.s)).sort((a,b)=>b.y-a.y);
    if(!anchors.length){uncertain=true;continue}
    const starts=anchors.filter(t=>Number(t.s.match(/\d+/)[0])===1);
    if(dates.length!==starts.length*2||days.length!==starts.length){uncertain=true;continue}
    for(let k=0;k<starts.length;k++){
      const start=starts[k],end=starts[k+1],a=anchors.filter(t=>t.y<=start.y&&(!end||t.y>end.y)),n=Number(days[k].s.match(/\d+/)[0]);
      if(a.some((t,i)=>Number(t.s.match(/\d+/)[0])!==i+1)){uncertain=true;continue}
      const texts=[];
      for(let i=0;i<a.length;i++){
        const hi=i===0?(anchors.indexOf(a[i])>0?(anchors[anchors.indexOf(a[i])-1].y+a[i].y)/2:top):(a[i-1].y+a[i].y)/2;
        const next=anchors[anchors.indexOf(a[i])+1],lo=next?(next.y+a[i].y)/2:-Infinity;
        const ts=items.filter(t=>t.x>=l.right&&t.y<=hi&&t.y>lo).sort((a,b)=>Math.abs(a.y-b.y)<2?a.x-b.x:b.y-a.y).map(t=>t.s).join(" ");
        if(!ts){uncertain=true;break}texts.push("Period "+(i+1)+": "+ts);
      }
      if(texts.length===a.length)groups.push({grade,subject,startDate:date(dates[k*2].s),endDate:date(dates[k*2+1].s),workingDays:n,plannedPeriods:a.length,topic:texts.join(" | ")});
    }
  }
  if(uncertain||!groups.length||!subject)return null;
  return {file,pages:pdf.numPages,text:allText.join("\n"),grades:[grade],subjects:[subject],rows:groups,captureIncomplete:false};
}
function microMappings(d){
  const name=d.file.name,head=String(d.text||"").slice(0,1600),label=name+" "+head,path=String(d.file.microArchivePath||name);
  const codes=[...new Set([...name.matchAll(/\b([CL])\s*([2-5])\b/gi)].map(m=>m[1].toUpperCase()+m[2]))];
  const programs=[...new Set([...(/\bC\s*[- ]?Batch\b/i.test(label)||codes.some(c=>c[0]==="C")?["C Batch"]:[]),...(/\bLead\b/i.test(label)||codes.some(c=>c[0]==="L")?["Lead"]:[]),...(/\bTechno\b/i.test(label)?["Techno"]:[])])];
  if(!programs.length&&/\bLEAD\b/i.test(path))programs.push("Lead");
  const codeGrades=codes.map(c=>11-Number(c[1]));
  const grades=[...new Set([...codeGrades,...(d.grades||[])])];
  const subjects=[...new Set((d.rows||[]).map(r=>canonicalSubject(r.subject||"")).filter(s=>REMOTE.subjectIdByName.has(s)))];
  const pairs=(data.setup.handlingMappings||[]).filter(m=>m.activeForSyllabus!==false&&grades.includes(Number(sectionMeta(m.section).grade))&&subjects.includes(canonicalSubject(m.subject))&&(!programs.length||programs.includes(sectionMeta(m.section).program)));
  return {grades,subjects,sections:[...new Set(pairs.map(m=>m.section))],programs,codes};
}
function microRender(){
  const box=document.getElementById("smartReview");if(!box)return;
  box.classList.remove("hidden");
  box.innerHTML='<h3>Monthly Micro Plan review</h3><p>Review extracted dates, subjects and classes. Only explicitly approved, validated files will be published; annual plans remain unchanged.</p><div id="microProgress"></div><div style="max-height:550px;overflow:auto" id="microList"></div><button id="microPublish" class="primary">Publish approved files</button>';
  const list=document.getElementById("microList");
  const counts={};
  for(const it of microBatch){
    const label=it.error?"Needs correction":it.status.split(/ · | — /)[0];
    counts[label]=(counts[label]||0)+1;
  }
  document.getElementById("microProgress").textContent=Object.entries(counts).map(([k,v])=>k+": "+v).join(" · ");
  for(const item of microBatch){
    const el=document.createElement("details");el.style.cssText="padding:10px;border-bottom:1px solid #dce4ef";
    const h=document.createElement("summary");h.textContent=(item.pageInfo?.length?item.pageInfo.join(" | ")+" — ":"")+(item.map?.subjects?.join(" / ")||microPathSubject(item.file)||"Unclassified")+" · "+item.file.name+" — "+(item.error||item.status||"Review required");el.append(h);
    if(item.pageInfo?.length>1){
      const details=document.createElement("ul");
      for(const caption of item.pageInfo){const li=document.createElement("li");li.textContent=caption;details.append(li)}
      el.append(details);
    }
    if(item.d&&!item.error){
      const m=item.map,p=document.createElement("p");p.textContent="Classes: "+m.grades.join(", ")+" | Subjects: "+m.subjects.join(", ")+" | Sections: "+m.sections.join(", ")+" | Rows: "+item.d.rows.length;el.append(p);
      const preview=document.createElement("pre");preview.style.cssText="white-space:pre-wrap;font:inherit;max-height:300px;overflow:auto";preview.textContent=item.d.rows.map(r=>[r.startDate,r.endDate,r.grade,r.subject,r.workingDays??"days not stated",r.plannedPeriods??"periods not stated",r.topic].join(" | ")).join("\n");el.append(preview);
      const l=document.createElement("label"),check=document.createElement("input");check.type="checkbox";check.checked=!!item.approved;check.disabled=!item.valid||item.status==="Published";check.onchange=()=>item.approved=check.checked;l.append(check,document.createTextNode(" I verified these dates, topics and section mappings"));el.append(l);
    }
    list.append(el);
  }
  document.getElementById("microPublish").onclick=microPublishApproved;
}
async function monthlyPageGroups(file){
  const lib=await loadPdfJs(), pdf=await lib.getDocument({data:await file.arrayBuffer()}).promise;
  const groups=[];let active,unassigned=false;
  try{
    for(let page=1;page<=pdf.numPages;page++){
      const pg=await pdf.getPage(page),tc=await pg.getTextContent();
      const lines=new Map();
      for(const t of tc.items){
        if(!t.str?.trim())continue;
        const y=Math.round(t.transform[5]);
        if(!lines.has(y))lines.set(y,[]);
        lines.get(y).push(t);
      }
      const text=[...lines].sort(([a],[b])=>b-a).map(([,ts])=>ts.sort((a,b)=>a.transform[4]-b.transform[4]).map(t=>t.str).join(" ")).join("\n").replace(/[ \t\u00a0]+/g," ");
      const codes=new Set();
      for(const line of text.split("\n")){
        if(!/CBSE|Class|Micro\s*Schedule|Techno|C\s*Batch|LEAD/i.test(line)&&!/^([CL]\s*[2-5]|VIII|VII|VI|IX)$/i.test(line.trim()))continue;
        if(/Exam Dates|Objective Test|Holidays:|Period\s*[-\d]/i.test(line))continue;
        for(const m of line.matchAll(/\b([CL]\s*[-–]?\s*[2-5]|VIII|VII|VI|IX)\b/gi)){
          const code=m[1].replace(/[\s–-]/g,"").toUpperCase();
          if(/^[CL]/.test(code)||/Techno/i.test(text+" "+file.name))codes.add(code);
        }
      }
      if(codes.size>1&&[...codes].some(c=>/^[CL]/.test(c)))for(const c of codes)if(!/^[CL]/.test(c))codes.delete(c);
      if(codes.size>1)throw Error("Multiple class headings on page "+page+" — review before assigning");
      const code=[...codes][0];
      if(code&&code!==active?.code){
        active={code,first:page,last:page,pages:[],grade:/^[CL]/.test(code)?11-Number(code[1]):({VI:6,VII:7,VIII:8,IX:9})[code],text:""};
        groups.push(active);
      }
      if(active){active.pages.push(tc.items.filter(t=>t.str?.trim()).map(t=>({s:t.str.trim(),x:t.transform[4],y:t.transform[5]})));active.last=page;active.text+="\n"+text}
      else if(/period\s*[-–\u00ad]?\s*\d/i.test(text))unassigned=true;
    }
    if(groups.length&&unassigned)throw Error("Period rows precede the first class heading. Check the opening pages.");
    return groups;
  }finally{await pdf.destroy?.()}
}
function pageCaption(g){return g.code+" · "+(g.first===g.last?"page "+g.first:"pages "+g.first+"–"+g.last)}

function groupedPeriods(g,subject){
  if(!subject||/track\s*[-–\u00ad]?\s*[AB]\b/i.test(g.text))return [];
  const weeks=[],labels=[];let current,prev=0;
  for(const items of g.pages){
    const anchors=items.filter(t=>/^period\s*[-–\u00ad:]?\s*\d+$/i.test(t.s));
    if(!anchors.length)continue;
    const left=anchors[0].x;
    labels.push(...items.filter(t=>t.x<left-12&&!/^\d+$/.test(t.s)).sort((a,b)=>b.y-a.y).map(t=>t.s));
    anchors.sort((a,b)=>b.y-a.y);
    for(const [i,t] of anchors.entries()){
      const n=Number(t.s.match(/\d+/)[0]);
      if(n===1){current=[];weeks.push(current);prev=0}
      if(!current||n!==prev+1)return [];
      prev=n;
      const hi=i?(anchors[i-1].y+t.y)/2:t.y+32;
      const lo=i+1<anchors.length?(anchors[i+1].y+t.y)/2:t.y-28;
      const bounds=items.some(v=>/^SUBJECT$/i.test(v.s))||left>195;
      const source=bounds?items:items.slice(items.indexOf(t)+1,anchors[i+1]?items.indexOf(anchors[i+1]):undefined);
      const words=source.filter(u=>u.x>left+30&&(!bounds||(u.y<=hi&&u.y>lo))&&!/WEEKLY ONE|Holidays:|Exam Dates:|^NOTE\s*:|Micro Schedule|IIT Objective Test|^TOPIC$|TASK\/STUDENT/i.test(u.s)).sort((a,b)=>Math.abs(a.y-b.y)<2?a.x-b.x:b.y-a.y).map(u=>u.s);
      if(words.length&&bounds&&words.join(" ").length<12&&!items.some(v=>v.x>left+30&&Math.abs(v.y-t.y)<7))words.length=0;
      current.push({n,words});
    }
  }
  const dates=[...labels.join(" ").replace(/\s+/g,"").matchAll(/(\d{2})[./-](\d{2})[./-](20\d\d)(?:to(\d{2})[./-](\d{2})[./-](20\d\d))?\((\d)DAYS?\)/gi)];
  for(let i=dates.length-1;i>0;i--)if(dates[i-1][0].endsWith(dates[i][0]))dates.splice(i,1);
  if(!weeks.length||dates.length!==weeks.length)return [];
  return weeks.map((entries,i)=>{
    const [,d,m,y,b,n,z,days]=dates[i],startDate=y+"-"+m+"-"+d;
    const periods=entries.filter(e=>e.words.length);
    return {subject,grade:g.grade,startDate,endDate:b?z+"-"+n+"-"+b:startDate,workingDays:Number(days),plannedPeriods:periods.length,topic:periods.map(e=>"Period "+e.n+": "+e.words.join(" ")).join(" | ")};
  });
}

async function findRecoveredMicro(file){
  if(!globalThis.crypto?.subtle)return null;
  const digest=await crypto.subtle.digest("SHA-256",await file.arrayBuffer());
  const key=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,"0")).join("");
  // Two source documents were stored before digest indexing.
  const original=key==="c3ff4c552bbd98671e467c697842baf4ccf0b41fe99af7374aaa7e9a8d2c3a80";
  const annual=key==="1ec1a0a271b0707058781a39e8c4dedbabe23d19b1b8ebb2870e28e2f8ead470";
  if(key==="9f3d6ed56022dd4e619c2f68029d56dc9ac18c029e39b50f73130e3ca8ce7851")
    return {status:"Needs correction — L2 filename conflicts with L5 on page 1. Pages 2–4 have no new class heading. Use the mapped Year Plan pending confirmation."};
  const matches=(data.plans||[]).filter(p=>String(p.preview||"").endsWith("SHA256 "+key)||
    (original&&p.size===file.size&&p.fileName===file.name&&p.subject==="SL Hindi")||
    (annual&&p.fileName==="CBSE Techno chemistry VIII Year Plans 2026 - 27 TG.pdf"&&p.assignedSections?.includes("8D")));
  if(!matches.length)return null;
  const rows=matches.flatMap(p=>(p.weeks||[]).filter(r=>!annual||r.startDate?.startsWith("2026-11")).map(r=>({...r,subject:r.subject||p.subject})));
  const subjects=[...new Set(matches.map(p=>p.subject))];
  const sections=[...new Set(matches.flatMap(p=>p.assignedSections||[]))];
  const grades=[...new Set(rows.map(r=>r.grade))];
  const disabled=matches.some(p=>p.enabled===false);
  return {d:{file,rows},map:{grades,subjects,sections},valid:false,
    status:disabled?"Already imported · disabled schedule":rows.length?"Already imported · "+rows.length+" dated rows · "+sections.join(", "):"Needs correction · refresh schedule data"};
}
async function microStart(files){
  if(!isAdmin())return;
  const box=document.getElementById("smartReview");box.classList.remove("hidden");box.textContent="Expanding selected files…";setSmartStep(2);
  try{
    const expanded=await expandMicroFiles(files);microBatch=[];
    for(const file of expanded){
      const item={file,status:"Review required",approved:false};microBatch.push(item);
      box.textContent="Reading "+(expanded.indexOf(file)+1)+" / "+expanded.length+": "+file.name;
      try{
        if(!/\.pdf$/i.test(file.name))throw new Error("Bulk monthly import accepts PDFs only.");
        const sourcePath=String(file.microArchivePath||file.name);
        const recovered=await findRecoveredMicro(file);
        if(recovered){
          Object.assign(item,recovered);
          if(recovered.map?.grades.length>1){
            const groups=await monthlyPageGroups(file);
            item.pageInfo=groups.map(g=>{
              const count=recovered.d.rows.filter(r=>Number(r.grade)===g.grade).length;
              return pageCaption(g)+" · "+(count?count+" weekly rows":g.grade<8&&/^[VI]/.test(g.code)?"not applicable":"check mapping");
            });
          }
          continue;
        }
        if(/\byear\s*plans?\b/i.test(file.name)){item.status="Not applicable — Year Plan in monthly archive";continue}
        if(/^AP\s+Telugu\s+CBSE/i.test(file.name)||/\bAP CBSE TELUGU\b/i.test(sourcePath)&&!/\bTG Telugu\b/i.test(sourcePath)){item.status="Not applicable — AP Telugu";continue}
        if(/\bSanskrit\b/i.test(file.name)&&!(data.setup.handlingMappings||[]).some(m=>m.activeForSyllabus!==false&&/Sanskrit/i.test(m.subject))){item.status="Not applicable — Sanskrit not mapped";continue}
        if(!/micro[\s_-]*(?:plan|schedule)/i.test(file.name))throw new Error("Not identified as a monthly micro schedule.");
        const groups=await monthlyPageGroups(file);
        const chunks=groups.length?groups:[null];
        for(const [index,g] of chunks.entries()){
          const part=index?{file,approved:false}:item;
          if(index)microBatch.push(part);
          if(g)part.pageInfo=[pageCaption(g)];
          try{
          if(g&&/^(VI|VII)$/.test(g.code)){part.status="Not applicable — Techno VI/VII";continue}
          if((g?g.grade===9:/\b(?:L2|C2|IX)\b/i.test(file.name))&&/\bTL\b/i.test(file.name)){part.status="Not applicable — no Class IX third language";continue}
          if(!g&&/\b(?:VI|VII)\b/i.test(file.name)&&!/\b(?:VIII|IX|[LC][2-5])\b/i.test(file.name)&&/Techno|VI\s+to\s+IX/i.test(sourcePath)){part.status="Not applicable — Techno VI/VII";continue}
          let d,m;
          if(g){
            const subject=microPathSubject(file),program=g.code[0]==="C"?"C Batch":g.code[0]==="L"?"Lead":"Techno";
            const rows=groupedPeriods(g,subject);
            if(!rows.length&&groups.length===1){
              const parsed=await parseMonthlyPeriodTable(file);
              if(parsed?.rows?.every(r=>Number(r.grade)===g.grade))rows.push(...parsed.rows);
            }
            d={file,rows,captureIncomplete:rows.some(r=>!r.plannedPeriods)||new Set(rows.map(r=>r.startDate)).size!==rows.length,grades:[g.grade],text:g.text,pages:g.last-g.first+1,block:g.code};
            const mapped=microMappings({...d,file:{name:g.code+" "+program},text:""});
            m={...mapped,grades:[g.grade]};
          }else{d=await parseMonthlyPeriodTable(file)||await smartParse(file);m=microMappings(d)}
          part.d=d;part.map=m;
        const rows=d.rows||[],months=[...new Set(rows.map(r=>String(r.startDate||"").slice(0,7)))];
        const explicitMonth=/nov(?:ember)?/i.test(file.name)?"2026-11":/dec(?:ember)?/i.test(file.name)?"2026-12":"";
        part.valid=!!(explicitMonth&&months.includes(explicitMonth)&&months.every(x=>["2026-11","2026-12"].includes(x))&&rows.length&&m.sections.length&&m.subjects.length&&m.grades.length===1&&m.programs.length<=1&&!d.captureIncomplete&&!/\b(?:AP|Andhra Pradesh)\s*(?:CBSE\s*)?(?:SL|TL)\s*Telugu/i.test(file.name)&&rows.every(r=>Number(r.grade)===m.grades[0]&&m.subjects.includes(canonicalSubject(r.subject))&&/^2026-(11|12)-\d{2}$/.test(r.startDate)&&/^2026-(11|12)-\d{2}$/.test(r.endDate||r.startDate)&&(r.endDate||r.startDate)>=r.startDate&&String(r.topic||"").trim()&&Number.isFinite(r.workingDays)&&Number.isFinite(r.plannedPeriods)));
        if(part.valid)part.status="Ready";
        if(!part.valid){const problems=[];if(!explicitMonth||!months.includes(explicitMonth))problems.push("month/date mismatch");if(!rows.length)problems.push("no dated rows");if(!m.sections.length)problems.push("no applicable section");if(!m.subjects.length)problems.push("subject not detected");if(m.grades.length!==1||m.programs.length>1)problems.push("ambiguous grade/orientation");if(d.captureIncomplete)problems.push("incomplete source coverage");if(rows.some(r=>!Number.isFinite(r.plannedPeriods)))problems.push("period counts missing");if(rows.some(r=>!Number.isFinite(r.workingDays)))problems.push("working days missing");part.status="Needs correction — "+(problems.join("; ")||"row or regional validation failed");}
          }catch(e){part.error="Needs correction — "+String(e.message||e)}
        }
      }catch(e){item.error="Needs correction — "+String(e.message||e)}
    }
    microRender();
  }catch(e){box.textContent=String(e.message||e)}
}
async function microPublishApproved(){
  if(!isAdmin())return;
  const btn=document.getElementById("microPublish");btn.disabled=true;
  try{
    await reloadRemote();
    for(const item of microBatch.filter(x=>x.valid&&x.approved&&x.status!=="Published")){
      const d=item.d,m=item.map,progress=document.getElementById("microProgress");progress.textContent="Publishing "+d.file.name;
      try{
        const storedName=(d.block?d.block+" · ":"")+m.subjects.join(" + ")+" — "+d.file.name;
        if(data.plans.some(p=>p.fileName===storedName)){item.status="Skipped — same subject and filename already exists";continue}
        const weeks=d.rows.map((r,i)=>({week_no:calendarWeekForDate(r.startDate).weekNo,week_label:dateRangeLabel(r.startDate,r.endDate),start_date:r.startDate,end_date:r.endDate||r.startDate,working_days:r.workingDays,planned_periods:r.plannedPeriods,topic:r.topic,grade:r.grade,subject_id:REMOTE.subjectIdByName.get(canonicalSubject(r.subject))}));
        const subject_ids=m.subjects.map(s=>REMOTE.subjectIdByName.get(s)),section_ids=m.sections.map(s=>REMOTE.sectionIdByName.get(s));
        if([...subject_ids,...section_ids].some(x=>!x))throw Error("Mapping no longer exists");
        await smartApi({action:"save",file_name:storedName,file_type:"application/pdf",file_size:d.file.size,file_base64:await fileToBase64(d.file),department:[...new Set(m.subjects.map(departmentForSubject))].join(" / "),subject_ids,section_ids,weeks,parse_status:"parsed",parse_message:"Monthly Micro Plan: reviewed batch import"});
        await reloadRemote();
        if(!data.plans.some(p=>p.fileName===storedName&&p.storagePath&&(p.weeks||[]).length>=weeks.length))throw Error("Save not verified; inspect published plans before retry");
        item.status="Published";item.approved=false;
      }catch(e){item.status="Check save: "+String(e.message||e);item.approved=false}
    }
  }catch(e){alert(String(e.message||e))}finally{renderAll();microRender()}
}
async function smartFileSelected(e){
  const selected=Array.from(e.target.files||[]);
  if(selected.length>1||selected.some(f=>/\.zip$/i.test(f.name)||/micro[\s_-]*(?:plan|schedule)/i.test(f.name))){e.target.value="";return microStart(selected)}

  const file=e.target.files[0];if(!file)return;const box=document.getElementById("smartReview");box.classList.remove("hidden");box.innerHTML='<div class="bulk-message">Reading file contents and matching the school handling map…</div>';setSmartStep(2);
  try{smartDraft=await smartParse(file);renderSmartReview()}catch(err){box.innerHTML=`<div class="login-error">Could not read this file: ${esc(err.message||err)}</div>`}
}
function setSmartStep(n){for(let i=1;i<=4;i++){const e=document.getElementById("sp"+i);if(e){e.classList.toggle("active",i===n);e.classList.toggle("done",i<n)}}}
function smartChoice(type,value,sub,checked=true){return`<label class="smart-choice ${checked?"selected":""}"><input type="checkbox" data-smart="${type}" value="${esc(value)}" ${checked?"checked":""}><div><b>${esc(value)}</b><small>${esc(sub||"")}</small></div></label>`}
function renderSmartReview(){
  const d=smartDraft,box=document.getElementById("smartReview");if(!d)return;const teacherPairs=data.setup.handlingMappings.filter(m=>d.sections.includes(m.section)&&d.subjects.includes(m.subject)).length;
  box.innerHTML=`<div class="smart-file"><div class="smart-file-icon">${d.file.name.split(".").pop().toUpperCase()}</div><div class="smart-file-info"><strong>${esc(d.file.name)}</strong><small>${(d.file.size/1024).toFixed(1)} KB · ${d.pages} ${d.file.type.includes("pdf")?"pages":"sheet(s)"} scanned</small></div><button id="smartChange" class="outline-btn">Change</button></div>
  <div class="smart-verified">✓ Content reviewed automatically. Final mapping can be corrected before publishing.</div>
  <div class="smart-detect"><div class="detect-card"><small>Detected class</small><b>${d.grades.length?d.grades.map(g=>`Class ${g}`).join(", "):"Review required"}</b></div><div class="detect-card"><small>Detected subject</small><b>${d.subjects.join(", ")||"Review required"}</b></div><div class="detect-card"><small>Detected orientation</small><b>${d.orientations.join(" / ")||"From section mapping"}</b></div><div class="detect-card"><small>Date content</small><b>${d.rows.length?d.rows.length+" structured rows":d.dateTokens+" date references found"}</b></div><div class="detect-card"><small>Applicable sections</small><b>${d.sections.length} selected automatically</b></div><div class="detect-card"><small>Teacher mappings</small><b>${teacherPairs} existing handling links</b></div></div>
  <div class="smart-section-title"><h4>Select one or more subjects</h4><div class="smart-actions"><button data-smart-action="subjects-detected">Detected</button><button data-smart-action="subjects-all">All</button><button data-smart-action="subjects-clear">Clear</button></div></div><div id="smartSubjects" class="smart-choice-grid">${ALL_SUBJECTS.map(s=>smartChoice("subject",s,departmentForSubject(s),d.subjects.includes(s))).join("")}</div>
  <div class="smart-section-title"><h4>Select applicable classes / sections</h4><div class="smart-actions"><button data-smart-action="sections-detected">Detected</button><button data-smart-action="c">Add C Batch</button><button data-smart-action="lead">Add Lead</button><button data-smart-action="techno">Add Techno</button><button data-smart-action="sections-clear">Clear</button></div></div><div id="smartSections" class="smart-choice-grid">${SECTIONS.map(s=>smartChoice("section",s.section,`${s.batch} · ${s.program}`,d.sections.includes(s.section))).join("")}</div>
  <div class="smart-section-title"><h4>Verified content structure</h4><span class="soft-badge">Actual date ranges</span></div><div class="smart-preview">${smartPreviewTable(d)}</div>
  <div class="smart-publish"><div><strong id="smartCount">${d.subjects.length} subject(s) · ${d.sections.length} section(s)</strong><small>Handling teachers are assigned automatically from the existing class-subject mapping.</small></div><button id="smartPublish" class="primary">Publish Year Plan</button></div>`;
  document.getElementById("smartChange").onclick=()=>document.getElementById("smartPlanFile").click();box.querySelectorAll('input[data-smart]').forEach(i=>i.onchange=()=>{i.closest('.smart-choice').classList.toggle('selected',i.checked);smartSyncCount()});box.querySelectorAll('[data-smart-action]').forEach(b=>b.onclick=()=>smartAction(b.dataset.smartAction));document.getElementById("smartPublish").onclick=smartPublish;setSmartStep(3)
}
function smartPreviewTable(d){
  if(!d.rows.length)return`<div class="bulk-message">Class/subject/section detection is ready. This PDF contains ${d.dateTokens} date references; detailed row extraction will be retained when detected by the parser. Recovered old-app plans already include their class-specific dated rows.</div>`;
  return`<table><thead><tr><th>Date range</th><th>Class</th><th>Subject</th><th>Working days</th><th>Periods</th><th>Topic</th></tr></thead><tbody>${d.rows.slice(0,12).map(r=>`<tr><td>${esc(dateRangeLabel(r.startDate,r.endDate))}</td><td>${r.grade||"-"}</td><td>${esc(r.subject||"-")}</td><td>${r.workingDays??"-"}</td><td>${r.plannedPeriods??"-"}</td><td>${esc(r.topic||"-")}</td></tr>`).join("")}</tbody></table>`
}
function checkedSmart(type){return[...document.querySelectorAll(`input[data-smart="${type}"]:checked`)].map(i=>i.value)}
function smartAction(a){const set=(type,fn)=>document.querySelectorAll(`input[data-smart="${type}"]`).forEach(i=>{i.checked=fn(i.value);i.closest('.smart-choice').classList.toggle('selected',i.checked)});if(a==="subjects-detected")set("subject",v=>smartDraft.subjects.includes(v));if(a==="subjects-all")set("subject",()=>true);if(a==="subjects-clear")set("subject",()=>false);if(a==="sections-detected")set("section",v=>smartDraft.sections.includes(v));if(a==="sections-clear")set("section",()=>false);if(["c","lead","techno"].includes(a)){const p={c:"C Batch",lead:"Lead",techno:"Techno"}[a];document.querySelectorAll('input[data-smart="section"]').forEach(i=>{if(sectionMeta(i.value).program===p){i.checked=true;i.closest('.smart-choice').classList.add('selected')}})}smartSyncCount()}
function smartSyncCount(){const s=checkedSmart("subject"),c=checkedSmart("section");const e=document.getElementById("smartCount");if(e)e.textContent=`${s.length} subject(s) · ${c.length} section(s)`}
async function smartApi(payload){const r=await fetch(SMART_PLAN_API,{method:"POST",headers:{"Content-Type":"application/json","Authorization":`Bearer ${remoteToken()}`},body:JSON.stringify(payload)}),o=await r.json().catch(()=>({}));if(!r.ok)throw new Error(o.error||`Request failed (${r.status})`);return o}
async function smartPublish(){
  const subjects=checkedSmart("subject"),sections=checkedSmart("section"),btn=document.getElementById("smartPublish");if(!subjects.length||!sections.length){alert("Select at least one subject and one class/section.");return}const subject_ids=subjects.map(s=>REMOTE.subjectIdByName.get(s)).filter(Boolean),section_ids=sections.map(s=>REMOTE.sectionIdByName.get(s)).filter(Boolean);if(subject_ids.length!==subjects.length){alert("One selected subject is missing from the Subject Master.");return}
  const d=smartDraft;setBusy(btn,true,"Publishing…");try{const file_base64=await fileToBase64(d.file);const weeks=(d.rows||[]).filter(r=>subjects.includes(r.subject||subjects[0])&&(!r.grade||sections.some(s=>Number(sectionMeta(s).grade)===Number(r.grade)))).map((r,i)=>({week_no:i+1,week_label:dateRangeLabel(r.startDate,r.endDate),start_date:r.startDate||null,end_date:r.endDate||null,working_days:r.workingDays??null,planned_periods:r.plannedPeriods??null,topic:r.topic||"",grade:r.grade??null,subject_id:REMOTE.subjectIdByName.get(r.subject||subjects[0])||subject_ids[0]}));const departments=[...new Set(subjects.map(departmentForSubject).filter(Boolean))];await smartApi({action:"save",file_name:d.file.name,file_type:d.file.type||"application/octet-stream",file_size:d.file.size,file_base64,department:departments.join(" / "),subject_ids,section_ids,weeks,parse_status:weeks.length?"parsed":"partial",parse_message:`Smart import: ${d.pages} page/sheet(s), ${subjects.length} subject(s), ${sections.length} section(s)`});await reloadRemote();renderAll();injectSmartYearPlans();smartDraft=null;document.getElementById("smartReview").classList.add("hidden");document.getElementById("smartPlanFile").value="";setSmartStep(4);alert("Year Plan published. Teachers are linked automatically from Handling Classes.")}catch(e){alert(e.message||e)}finally{setBusy(btn,false)}
}

renderPlans=function(){
  const target=document.getElementById("planCards");if(!target)return;const q=(document.getElementById("planSearch")?.value||"").toLowerCase();const rows=visiblePlans().filter(p=>[p.fileName,p.department,planSubjects(p).join(" "),p.assignedSections.join(" ")].join(" ").toLowerCase().includes(q));target.innerHTML=rows.length?rows.map(p=>`<article class="plan-card ${p.enabled===false?"disabled":""}"><div><strong>${esc(p.fileName)}</strong><div class="sub">${esc(planSubjects(p).join(" · "))} · ${esc(p.department||"")}</div><div class="plan-meta"><span class="chip">${esc(p.assignedSections.join(", "))}</span><span class="chip">${(p.weeks||[]).length} dated rows</span><span class="chip ${p.storagePath?"":"recovered-chip"}">${p.storagePath?"File stored":"Recovered schedule"}</span><span class="chip">${p.enabled===false?"Disabled":"Active"}</span></div></div><div class="plan-actions">${p.storagePath?`<button onclick="viewPlan('${p.id}')">Open</button><button onclick="downloadPlan('${p.id}')">Download</button>`:""}${isAdmin()?`<button onclick="editPlan('${p.id}')">Edit</button><button onclick="togglePlan('${p.id}')">${p.enabled===false?"Enable":"Disable"}</button><button class="danger" onclick="deletePlan('${p.id}')">Delete</button>`:""}</div></article>`).join(""):'<div class="bulk-message">No Year Plans available.</div>';
  if(typeof monthlySourceLinks==="function"){
    Array.from(target.querySelectorAll("article.plan-card")).forEach((card,index)=>{
      const p=rows[index];
      if(!p||p.enabled===false||!isMonthlySource(p)||!p.assignedSections?.length)return;
      const host=card.querySelector(".plan-actions");
      if(host){
        const original=host.querySelector('button[onclick^="viewPlan("]');
        monthlySourceLinks(host,p.assignedSections[0],p.subject,null,p.id);
        if(host.querySelector('div button'))original?.remove();
      }
    });
  }
};

applyWeekDates=function(){fillWeeklyFromPlan()};
updateWeeklySubjects=function(){const section=document.getElementById("wkSection")?.value;if(!section)return;const sc=currentScope(),mappingSubjects=[...new Set(data.setup.handlingMappings.filter(m=>m.activeForSyllabus&&m.section===section&&(isAdmin()||sc.subjects.includes(m.subject))).map(m=>m.subject))];fillSelect(document.getElementById("wkSubject"),mappingSubjects.length?mappingSubjects:(isAdmin()?ALL_SUBJECTS:sc.subjects),document.getElementById("wkSubject")?.value||mappingSubjects[0]);setTimeout(fillWeeklyFromPlan,0)};
fillWeeklyFromPlan=function(){
  const section=document.getElementById("wkSection")?.value,subject=canonicalSubject(document.getElementById("wkSubject")?.value||"");if(!section||!subject)return;const {plan,rows}=planRowsFor(section,subject),weekSel=document.getElementById("wkWeek");if(rows.length){const old=weekSel.value;fillSelect(weekSel,rows.map(r=>r.weekLabel),rows.some(r=>r.weekLabel===old)?old:rows[0].weekLabel);const wr=rows.find(r=>r.weekLabel===weekSel.value)||rows[0];weekSel.dataset.weekNo=String(wr.weekNo||rows.indexOf(wr)+1);document.getElementById("wkStart").value=wr.startDate||"";document.getElementById("wkEnd").value=wr.endDate||"";document.getElementById("wkDays").value=wr.workingDays??"";document.getElementById("wkPlannedPeriods").value=wr.plannedPeriods??"";document.getElementById("wkPlanned").value=wr.topic||""}else{fillSelect(weekSel,["No dated Year Plan row"],"No dated Year Plan row");weekSel.dataset.weekNo="0";document.getElementById("wkStart").value="";document.getElementById("wkEnd").value="";document.getElementById("wkDays").value="";document.getElementById("wkPlannedPeriods").value="";document.getElementById("wkPlanned").value=""}document.getElementById("wkTeacher").value=handlingTeacher(section,subject)||"";autoLag()
};

saveWeekly=async function(){
  const section=$("#wkSection").value,subject=canonicalSubject($("#wkSubject").value),btn=$("#saveWeeklyBtn");if(!section||!subject){setStatus("#weeklyStatus","Select class and subject.",true);return}const section_id=REMOTE.sectionIdByName.get(section),subject_id=REMOTE.subjectIdByName.get(subject),teacher=handlingTeacher(section,subject)||norm($("#wkTeacher").value),teacher_id=REMOTE.teacherIdByName.get(teacher)||null,{plan,rows}=planRowsFor(section,subject),wr=rows.find(x=>x.weekLabel===$("#wkWeek").value);
  setBusy(btn,true,"Saving…");try{await remoteCall("weekly_save",{week_no:Number(wr?.weekNo||$("#wkWeek").dataset.weekNo||0),week_label:wr?.weekLabel||$("#wkWeek").value,section_id,subject_id,teacher_id,year_plan_id:plan?.id||null,week_start:$("#wkStart").value||null,week_end:$("#wkEnd").value||null,working_days:Number($("#wkDays").value||0),planned_periods:Number($("#wkPlannedPeriods").value||0),periods_taken:Number($("#wkTakenPeriods").value||0),periods_lagging:Number($("#wkLagPeriods").value||0),planned_topic:norm($("#wkPlanned").value),current_topic:norm($("#wkActual").value),reason:norm($("#wkReason").value)});await reloadRemote();setStatus("#weeklyStatus","Weekly status saved centrally.");renderAll();fillWeeklyFromPlan()}catch(e){setStatus("#weeklyStatus",e.message,true)}finally{setBusy(btn,false)}
};

const _smartInit=init;
init=function(){_smartInit();injectSmartYearPlans();const s=document.getElementById("wkSubject"),c=document.getElementById("wkSection"),w=document.getElementById("wkWeek");if(s)s.onchange=fillWeeklyFromPlan;if(c)c.onchange=()=>{updateWeeklySubjects();fillWeeklyFromPlan()};if(w)w.onchange=fillWeeklyFromPlan};
