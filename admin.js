import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
const supabase=createClient("https://fzjbinygaoutnoflqhil.supabase.co","sb_publishable_mDriyhrXvHib-dDlH9lKHQ_g3meTBun");
const $=s=>document.querySelector(s);
const loginPanel=$("#login-panel"),recoveryPanel=$("#recovery-panel"),dashboard=$("#dashboard");
const recoveryMode=new URLSearchParams(location.search).get("mode")==="recovery";
function message(selector,text){$(selector).textContent=text}
async function showDashboard(session){
  const {data:isAdmin,error}=await supabase.rpc("is_elshan_admin");
  if(error||!isAdmin){await supabase.auth.signOut();message("#login-status","This account is not authorised for the admin dashboard.");return}
  loginPanel.hidden=true;recoveryPanel.hidden=true;dashboard.hidden=false;await Promise.all([loadEnquiries(),loadGallery(),loadSettings(),loadTeam(),loadDateBlocks(),loadActivityLog(),loadCustomerReviewsAdmin(),loadReferralRewardsAdmin()]);
}
if(recoveryMode){
  loginPanel.hidden=true;recoveryPanel.hidden=false;
}
$("#forgot-password").addEventListener("click",async e=>{
  e.preventDefault();
  const email=$("#login-form").elements.email.value.trim();
  if(!email){message("#login-status","Enter your email address first.");return}
  message("#login-status","Sending password reset email…");
  const redirectTo=new URL("admin.html?mode=recovery",location.href).href;
  const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo});
  message("#login-status",error?error.message:"If the account exists, a password reset email has been sent. Check your inbox and spam folder.");
});
$("#recovery-form").addEventListener("submit",async e=>{
  e.preventDefault();
  const f=new FormData(e.currentTarget),password=String(f.get("password")),confirm=String(f.get("confirm"));
  if(password.length<12){message("#recovery-status","Use at least 12 characters.");return}
  if(password!==confirm){message("#recovery-status","The passwords do not match.");return}
  const {data:{session},error:sessionError}=await supabase.auth.getSession();
  if(sessionError||!session){message("#recovery-status","This reset link has no active recovery session. Please request a new link and open it in the same browser where you requested it.");return}
  message("#recovery-status","Saving new password…");
  const {error}=await supabase.auth.updateUser({password});
  if(error){message("#recovery-status",error.message);return}
  message("#recovery-status","Password updated. You can now sign in with your new password.");
  await supabase.auth.signOut();
  history.replaceState(null,"",new URL("admin.html",location.href).pathname);
  recoveryPanel.hidden=true;loginPanel.hidden=false;
});
$("#login-form").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);message("#login-status","Signing in…");const {data,error}=await supabase.auth.signInWithPassword({email:f.get("email"),password:f.get("password")});if(error){message("#login-status",error.message);return}await showDashboard(data.session)});
$("#signout").addEventListener("click",async()=>{await supabase.auth.signOut();location.reload()});
$("#refresh").addEventListener("click",loadEnquiries);
["#enquiry-search","#enquiry-status-filter","#enquiry-service-filter","#enquiry-date-filter"].forEach(selector=>$(selector)?.addEventListener("input",renderEnquiries));
$("#clear-enquiry-filters")?.addEventListener("click",()=>{
 $("#enquiry-search").value="";$("#enquiry-status-filter").value="all";$("#enquiry-service-filter").value="all";$("#enquiry-date-filter").value="all";renderEnquiries();
});
$("#export-enquiries")?.addEventListener("click",()=>{
 const rows=getFilteredEnquiries();
 if(!rows.length){alert("There are no enquiries to export for the current filters.");return}
 const columns=["name","email","phone","service","event_date","event_location","guest_count","status","created_at","tracking_code","message"];
 const csvCell=value=>'"'+String(value??"").replace(/"/g,'""')+'"';
 const csv=[columns.join(","),...rows.map(row=>columns.map(key=>csvCell(row[key])).join(","))].join("\r\n");
 const blob=new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"});
 const url=URL.createObjectURL(blob),link=document.createElement("a");
 link.href=url;link.download="elshan-enquiries-"+new Date().toISOString().slice(0,10)+".csv";
 document.body.append(link);link.click();link.remove();URL.revokeObjectURL(url);
});
$("#analytics-refresh")?.addEventListener("click",loadEnquiries);
$("#activity-log-refresh")?.addEventListener("click",loadActivityLog);
$("#activity-log-search")?.addEventListener("input",renderActivityLog);
$("#activity-log-action")?.addEventListener("change",renderActivityLog);
function renderDashboardAnalytics(rows){
 const statuses=["new","contacted","quoted","confirmed","completed","cancelled"];
 const count=status=>rows.filter(row=>row.status===status).length;
 $("#total-count").textContent=rows.length;
 $("#new-count").textContent=count("new");
 $("#contacted-count").textContent=count("contacted");
 $("#quoted-count").textContent=count("quoted");
 $("#confirmed-count").textContent=count("confirmed");
 $("#completed-count").textContent=count("completed");

 const monthly=$("#monthly-analytics");monthly.replaceChildren();
 const now=new Date(),months=[];
 for(let offset=5;offset>=0;offset--){
  const date=new Date(now.getFullYear(),now.getMonth()-offset,1);
  const key=date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0");
  months.push({key,label:date.toLocaleDateString(undefined,{month:"short"}),total:rows.filter(row=>String(row.created_at||"").slice(0,7)===key).length});
 }
 const max=Math.max(1,...months.map(item=>item.total));
 months.forEach(item=>{
  const column=document.createElement("div");column.className="month-column";
  const number=document.createElement("strong");number.textContent=item.total;
  const track=document.createElement("div");track.className="month-track";
  const bar=document.createElement("span");bar.style.height=(item.total?Math.max(8,item.total/max*100):3)+"%";bar.setAttribute("aria-label",item.total+" enquiries");track.append(bar);
  const label=document.createElement("small");label.textContent=item.label;
  column.append(number,track,label);monthly.append(column);
 });
 if(!rows.length){const note=document.createElement("p");note.className="status";note.textContent="Monthly activity will appear when enquiries arrive.";monthly.append(note)}

 const services=$("#service-analytics");services.replaceChildren();
 const totals=new Map();
 rows.forEach(row=>{const name=String(row.service||"Other").trim()||"Other";totals.set(name,(totals.get(name)||0)+1)});
 const sorted=[...totals.entries()].sort((a,b)=>b[1]-a[1]).slice(0,6);
 if(!sorted.length){const note=document.createElement("p");note.className="status";note.textContent="Service statistics will appear when enquiries arrive.";services.append(note);return}
 const maxService=Math.max(1,...sorted.map(item=>item[1]));
 sorted.forEach(([name,total])=>{
  const item=document.createElement("div");item.className="service-row";
  const top=document.createElement("div");top.className="service-row-top";
  const title=document.createElement("strong");title.textContent=name;
  const value=document.createElement("span");value.textContent=total;
  const track=document.createElement("div");track.className="service-track";
  const bar=document.createElement("span");bar.style.width=(total/maxService*100)+"%";track.append(bar);
  top.append(title,value);item.append(top,track);services.append(item);
 });
}
let allEnquiries=[];

function renderAdvancedReports(rows){
 const today=new Date();today.setHours(0,0,0,0);
 const upcoming=rows.filter(row=>row.status==="confirmed"&&row.event_date&&new Date(row.event_date+"T00:00:00")>=today)
  .sort((a,b)=>a.event_date.localeCompare(b.event_date));
 $("#upcoming-event-count").textContent=upcoming.length+" event"+(upcoming.length===1?"":"s");
 const schedule=$("#upcoming-events");schedule.replaceChildren();
 if(!upcoming.length){const note=document.createElement("p");note.className="status";note.textContent="No future confirmed events are currently listed.";schedule.append(note)}
 upcoming.slice(0,12).forEach(row=>{
  const item=document.createElement("article");item.className="upcoming-event";
  const date=document.createElement("time");date.className="upcoming-date";
  date.dateTime=row.event_date;
  date.textContent=new Date(row.event_date+"T00:00:00").toLocaleDateString(undefined,{weekday:"short",day:"numeric",month:"short",year:"numeric"});
  const details=document.createElement("div");details.className="upcoming-details";
  const title=document.createElement("strong");title.textContent=(row.name||"Customer")+" · "+(row.service||"Service not specified");
  const meta=document.createElement("small");meta.textContent=[row.event_location||null,row.guest_count?row.guest_count+" guests":null].filter(Boolean).join(" · ")||"Event details not provided";
  details.append(title,meta);item.append(date,details);schedule.append(item);
 });
 const from=$("#report-date-from"),to=$("#report-date-to");
 if(!from.value){const d=new Date(today);d.setDate(d.getDate()-29);from.value=d.toISOString().slice(0,10)}
 if(!to.value)to.value=today.toISOString().slice(0,10);
 const start=from.value?new Date(from.value+"T00:00:00"):null;
 const end=to.value?new Date(to.value+"T23:59:59.999"):null;
 const report=$("#activity-report");report.replaceChildren();
 if(start&&end&&start>end){const warning=document.createElement("p");warning.className="status";warning.textContent="The start date must be on or before the end date.";report.append(warning);return}
 const filtered=rows.filter(row=>{const date=new Date(row.created_at);return (!start||date>=start)&&(!end||date<=end)});
 const stats=document.createElement("div");stats.className="report-stats";
 const cards=[["Enquiries received",filtered.length],["Confirmed",filtered.filter(r=>r.status==="confirmed").length],["Completed",filtered.filter(r=>r.status==="completed").length],["Cancelled",filtered.filter(r=>r.status==="cancelled").length]];
 cards.forEach(([label,value])=>{const card=document.createElement("div");card.className="report-stat";const strong=document.createElement("strong");strong.textContent=value;const small=document.createElement("small");small.textContent=label;card.append(strong,small);stats.append(card)});
 const breakdown=document.createElement("div");breakdown.className="report-breakdown";
 const statusCounts=["new","contacted","quoted","confirmed","completed","cancelled"].map(status=>[status,filtered.filter(r=>r.status===status).length]);
 const serviceCounts=[...filtered.reduce((map,row)=>{const name=String(row.service||"Other");map.set(name,(map.get(name)||0)+1);return map},new Map()).entries()].sort((a,b)=>b[1]-a[1]);
 [[ "By booking status",statusCounts ],[ "By service",serviceCounts ]].forEach(([heading,items])=>{
  const group=document.createElement("div");group.className="report-breakdown-group";
  const title=document.createElement("h3");title.textContent=heading;group.append(title);
  if(!items.length){const empty=document.createElement("p");empty.className="status";empty.textContent="No records in this period.";group.append(empty)}
  items.forEach(([name,count])=>{const line=document.createElement("div");line.className="report-line";const label=document.createElement("span");label.textContent=name.charAt(0).toUpperCase()+name.slice(1);const value=document.createElement("strong");value.textContent=count;line.append(label,value);group.append(line)});
  breakdown.append(group);
 });
 report.append(stats,breakdown);
}
$("#report-date-from")?.addEventListener("change",()=>renderAdvancedReports(allEnquiries));
$("#report-date-to")?.addEventListener("change",()=>renderAdvancedReports(allEnquiries));
$("#export-activity-report")?.addEventListener("click",()=>{
 const from=$("#report-date-from").value,to=$("#report-date-to").value;
 const start=from?new Date(from+"T00:00:00"):null,end=to?new Date(to+"T23:59:59.999"):null;
 if(start&&end&&start>end){alert("The start date must be on or before the end date.");return}
 const rows=allEnquiries.filter(row=>{const date=new Date(row.created_at);return (!start||date>=start)&&(!end||date<=end)});
 if(!rows.length){alert("There are no enquiries in this report period.");return}
 const columns=["name","email","phone","service","event_date","event_location","guest_count","status","created_at"];
 const cell=value=>'"'+String(value??"").replace(/"/g,'""')+'"';
 const csv=[columns.join(","),...rows.map(row=>columns.map(key=>cell(row[key])).join(","))].join("\r\n");
 const blob=new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"});
 const url=URL.createObjectURL(blob),link=document.createElement("a");link.href=url;
 link.download="elshan-booking-activity-"+(from||"all")+"-to-"+(to||"all")+".csv";
 document.body.append(link);link.click();link.remove();URL.revokeObjectURL(url);
});

let activityLogRows=[];
function renderActivityLog(){
 const box=$("#admin-activity-log");
 const search=($("#activity-log-search")?.value||"").trim().toLowerCase();
 const action=$("#activity-log-action")?.value||"all";
 if(!box)return;
 const rows=activityLogRows.filter(row=>{
  if(action!=="all"&&row.action!==action)return false;
  const haystack=[row.actor_email,row.customer_name,row.action,row.enquiry_id].filter(Boolean).join(" ").toLowerCase();
  return !search||haystack.includes(search);
 });
 $("#activity-log-count").textContent="Showing "+rows.length+" of "+activityLogRows.length+" recent actions";
 box.replaceChildren();
 if(!activityLogRows.length){
  const empty=document.createElement("p");empty.className="status";
  empty.textContent="No admin activity has been recorded yet. New booking status, priority and private-note changes will appear here.";
  box.append(empty);return;
 }
 if(!rows.length){const empty=document.createElement("p");empty.className="status";empty.textContent="No activity matches these filters.";box.append(empty);return;}
 rows.forEach(row=>{
  const item=document.createElement("article");item.className="activity-log-item";
  const heading=document.createElement("div");heading.className="activity-log-heading";
  const title=document.createElement("strong");
  const labels={status_changed:"Booking status changed",priority_changed:"Booking priority changed",private_note_updated:"Private staff note updated"};
  title.textContent=labels[row.action]||"Admin activity";
  const time=document.createElement("time");time.dateTime=row.created_at;time.textContent=new Date(row.created_at).toLocaleString();
  heading.append(title,time);
  const meta=document.createElement("p");meta.className="activity-log-meta";
  meta.textContent=[row.actor_email||"Authorised admin",row.customer_name||"Customer",row.enquiry_id?"Booking #"+row.enquiry_id:null].filter(Boolean).join(" · ");
  const detail=document.createElement("p");detail.className="activity-log-detail";
  const d=row.details||{};
  detail.textContent=row.action==="status_changed"||row.action==="priority_changed"?(d.from||"—")+" → "+(d.to||"—"):"The note content is intentionally not copied into the activity log.";
  item.append(heading,meta,detail);box.append(item);
 });
}
async function loadActivityLog(){
 const box=$("#admin-activity-log");if(!box)return;
 box.textContent="Loading activity…";
 const {data,error}=await supabase.from("admin_activity_log").select("*").order("created_at",{ascending:false}).limit(100);
 if(error){box.textContent="Could not load activity log: "+error.message;$("#activity-log-count").textContent="Activity log unavailable";return;}
 activityLogRows=data||[];renderActivityLog();
}

function getFilteredEnquiries(){
 const search=$("#enquiry-search").value.trim().toLowerCase();
 const status=$("#enquiry-status-filter").value;
 const service=$("#enquiry-service-filter").value;
 const dateScope=$("#enquiry-date-filter").value;
 const today=new Date();today.setHours(0,0,0,0);
 return allEnquiries.filter(item=>{
  if(status!=="all"&&item.status!==status)return false;
  if(service!=="all"&&item.service!==service)return false;
  if(search){
   const haystack=[item.name,item.email,item.phone,item.service,item.event_location,item.message,item.tracking_code].filter(Boolean).join(" ").toLowerCase();
   if(!haystack.includes(search))return false;
  }
  if(dateScope==="undated"&&item.event_date)return false;
  if(dateScope==="upcoming"&&(!item.event_date||new Date(item.event_date+"T00:00:00")<today))return false;
  if(dateScope==="past"&&(!item.event_date||new Date(item.event_date+"T00:00:00")>=today))return false;
  return true;
 });
}
function renderEnquiries(){
 const box=$("#enquiries"),data=getFilteredEnquiries();
 $("#enquiry-results-count").textContent="Showing "+data.length+" of "+allEnquiries.length+" enquiries";
 box.replaceChildren();
 if(!allEnquiries.length){box.textContent="No enquiries received yet.";return}
 if(!data.length){box.textContent="No enquiries match these filters.";return}
 data.forEach(item=>{
  const article=document.createElement("article");article.className="enquiry";
  const title=document.createElement("h3");title.textContent=(item.name||"Customer")+" · "+(item.service||"Service not specified");
  const details=document.createElement("p");details.textContent=[item.email,item.phone,item.event_date?"Event date: "+item.event_date:null,item.event_location?"Location: "+item.event_location:null,item.guest_count?"Guests: "+item.guest_count:null,item.tracking_code?"Tracking code: "+item.tracking_code:null,item.message].filter(Boolean).join(" · ");
  const meta=document.createElement("div");meta.className="enquiry-meta";
  const date=document.createElement("small");date.textContent="Received: "+new Date(item.created_at).toLocaleString();
  const select=document.createElement("select");select.setAttribute("aria-label","Update booking status for "+(item.name||"customer"));
  ["new","contacted","quoted","confirmed","completed","cancelled"].forEach(value=>{const option=document.createElement("option");option.value=value;option.textContent=value.charAt(0).toUpperCase()+value.slice(1);option.selected=item.status===value;select.append(option)});
  select.addEventListener("change",async()=>{
   const previous=item.status;select.disabled=true;
   const {error}=await supabase.from("enquiries").update({status:select.value}).eq("id",item.id);
   if(error){alert(error.message);select.value=previous}
   else{item.status=select.value;renderDashboardAnalytics(allEnquiries);renderAdvancedReports(allEnquiries);renderEnquiries();await loadActivityLog()}
   select.disabled=false;
  });
  const staffTools=document.createElement("div");staffTools.className="enquiry-staff-tools";
  const priorityWrap=document.createElement("label");priorityWrap.className="enquiry-priority-label";priorityWrap.textContent="Priority";
  const priority=document.createElement("select");priority.setAttribute("aria-label","Set booking priority");
  [["low","Low"],["normal","Normal"],["high","High"],["urgent","Urgent"]].forEach(([value,label])=>{const option=document.createElement("option");option.value=value;option.textContent=label;option.selected=(item.priority||"normal")===value;priority.append(option)});
  priority.addEventListener("change",async()=>{const previous=item.priority||"normal";priority.disabled=true;const {error}=await supabase.from("enquiries").update({priority:priority.value}).eq("id",item.id);if(error){alert(error.message);priority.value=previous}else{item.priority=priority.value;priorityWrap.dataset.priority=priority.value;await loadActivityLog()}priority.disabled=false});
  priorityWrap.dataset.priority=item.priority||"normal";priorityWrap.append(priority);
  const noteLabel=document.createElement("label");noteLabel.className="enquiry-note-label";noteLabel.textContent="Private staff notes (visible to admins only)";
  const note=document.createElement("textarea");note.rows=2;note.maxLength=3000;note.placeholder="Record follow-up details, client preferences or internal reminders…";note.value=item.internal_notes||"";
  const noteFooter=document.createElement("div");noteFooter.className="enquiry-note-footer";
  const noteHint=document.createElement("small");noteHint.textContent="Keep sensitive payment details and passwords out of notes.";
  const saveNote=document.createElement("button");saveNote.type="button";saveNote.className="contact-action";saveNote.textContent="Save private note";
  saveNote.addEventListener("click",async()=>{saveNote.disabled=true;saveNote.textContent="Saving…";const {error}=await supabase.from("enquiries").update({internal_notes:note.value.trim()||null}).eq("id",item.id);if(error){alert(error.message);saveNote.textContent="Retry saving"}else{item.internal_notes=note.value.trim()||null;saveNote.textContent="Note saved";await loadActivityLog()}saveNote.disabled=false});
  noteFooter.append(noteHint,saveNote);noteLabel.append(note);staffTools.append(priorityWrap,noteLabel,noteFooter);
  const actions=document.createElement("div");actions.className="enquiry-contact-actions";
  const digits=String(item.phone||"").replace(/\D/g,"");
  const customerPhone=digits.startsWith("0")?"254"+digits.slice(1):digits.startsWith("254")?digits:digits;
  const summary=["Elshan Events and Media booking enquiry", "Customer: "+(item.name||"Not provided"),"Service: "+(item.service||"Not specified"),"Event date: "+(item.event_date||"Not provided"),"Location: "+(item.event_location||"Not provided"),"Guests: "+(item.guest_count||"Not provided"),"Status: "+(item.status||"new"),"Phone: "+(item.phone||"Not provided"),"Email: "+(item.email||"Not provided"),"Message: "+(item.message||"Not provided")].join("\n");
  if(customerPhone.length>=10&&customerPhone.length<=15){
   const whatsapp=document.createElement("a");whatsapp.className="contact-action";whatsapp.href="https://wa.me/"+customerPhone+"?text="+encodeURIComponent("Hello "+(item.name||"there")+", thank you for contacting Elshan Events and Media. We are following up on your "+(item.service||"event")+" enquiry.");whatsapp.target="_blank";whatsapp.rel="noopener noreferrer";whatsapp.textContent="WhatsApp customer";actions.append(whatsapp);
  }
  if(item.email){
   const email=document.createElement("a");email.className="contact-action";email.href="mailto:"+encodeURIComponent(item.email)+"?subject="+encodeURIComponent("Following up on your Elshan Events enquiry")+"&body="+encodeURIComponent("Hello "+(item.name||"there")+",\\n\\nThank you for contacting Elshan Events and Media. We are following up on your enquiry for "+(item.service||"our services")+".\\n\\nPlease let us know a convenient time to discuss your event requirements.\\n\\nKind regards,\\nElshan Events and Media");email.textContent="Email customer";actions.append(email);
  }
  const copy=document.createElement("button");copy.type="button";copy.className="contact-action copy-action";copy.textContent="Copy booking summary";
  copy.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(summary);copy.textContent="Summary copied";setTimeout(()=>copy.textContent="Copy booking summary",1800)}catch{alert("Copy is unavailable in this browser. You can still review the booking details above.")}});
  actions.append(copy);
  meta.append(date,select);article.append(title,details,meta,actions);box.append(article);
 });
}
async function loadEnquiries(){
 const box=$("#enquiries");box.textContent="Loading enquiries…";
 const {data,error}=await supabase.from("enquiries").select("*").order("created_at",{ascending:false});
 if(error){box.textContent=error.message;$("#enquiry-results-count").textContent="Could not load enquiries.";return}
 allEnquiries=data||[];
 renderDashboardAnalytics(allEnquiries);
 renderAdvancedReports(allEnquiries);
 const services=[...new Set(allEnquiries.map(item=>item.service).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
 const serviceSelect=$("#enquiry-service-filter"),selected=serviceSelect.value;
 serviceSelect.replaceChildren();
 [["all","All services"],...services.map(value=>[value,value])].forEach(([value,label])=>{const option=document.createElement("option");option.value=value;option.textContent=label;serviceSelect.append(option)});
 serviceSelect.value=services.includes(selected)?selected:"all";
 renderEnquiries();
}

async function loadGallery(){
 // Uploaded media stays in the public gallery and database; admin preview list is intentionally hidden.
}

$("#upload-form").addEventListener("submit",async e=>{
 e.preventDefault();
 const form=e.currentTarget, f=new FormData(form), files=Array.from(f.getAll("media")).filter(file=>file instanceof File && file.size>0);
 const status=$("#upload-status"),btn=form.querySelector("button"),category=f.get("category"),sharedTitle=String(f.get("title")||"").trim();
 if(!files.length){status.textContent="Please choose at least one file.";return}
 btn.disabled=true;form.querySelector('input[name="media"]').disabled=true;
 let succeeded=0,failed=0;const report=[];
 for(let index=0;index<files.length;index++){
  const file=files[index];
  const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,"-");
  const path=crypto.randomUUID()+"-"+safeName;
  const displayTitle=files.length===1&&sharedTitle?sharedTitle:file.name.replace(/\.[^.]+$/,"").replace(/[_-]+/g," ").trim().slice(0,120)||"Untitled media";
  status.textContent="Uploading "+(index+1)+" of "+files.length+": "+file.name;
  const {error:upErr}=await supabase.storage.from("portfolio-assets").upload(path,file,{upsert:false});
  if(upErr){failed++;report.push("✗ "+file.name+": "+upErr.message);continue}
  const {data:url}=supabase.storage.from("portfolio-assets").getPublicUrl(path);
  const media_type=file.type.startsWith("video/")?"video":"image";
  const {error}=await supabase.from("gallery_items").insert({title:displayTitle,category,media_url:url.publicUrl,media_type});
  if(error){failed++;report.push("✗ "+file.name+": record save failed — "+error.message)}
  else{succeeded++;report.push("✓ "+file.name)}
 }
 status.textContent="Upload finished: "+succeeded+" successful, "+failed+" failed. "+report.join(" | ");
 if(succeeded>0){form.reset();await loadGallery()}
 btn.disabled=false;form.querySelector('input[name="media"]').disabled=false;
});
async function loadSettings(){
 const {data,error}=await supabase.from("site_settings").select("*").eq("id",1).single();if(error){message("#settings-status",error.message);return}
 const form=$("#settings-form");Object.entries(data).forEach(([k,v])=>{if(form.elements[k])form.elements[k].value=v??""});
}
$("#settings-form").addEventListener("submit",async e=>{
 e.preventDefault();const f=new FormData(e.currentTarget),keys=["company_name","tagline","phone","whatsapp","email","address","facebook_url","instagram_url","tiktok_url"];const values=Object.fromEntries(keys.map(k=>[k,String(f.get(k)||"").trim()||null]));
 const {error}=await supabase.from("site_settings").update(values).eq("id",1);message("#settings-status",error?error.message:"Company details saved.");
});
supabase.auth.onAuthStateChange((event,session)=>{
  if(recoveryMode){
    if(event==="PASSWORD_RECOVERY"&&session)message("#recovery-status","Recovery link verified. Enter and confirm your new password.");
    return;
  }
  if(session&&dashboard.hidden)showDashboard(session);
});
const {data:{session}}=await supabase.auth.getSession();
if(session&&!recoveryMode)await showDashboard(session);
if(recoveryMode&&!session)message("#recovery-status","Waiting for a valid recovery session. If this message remains, request a new reset link.");


async function loadTeam(){
 const box=$("#team-admin-list");
 box.textContent="Loading team profiles…";
 const {data,error}=await supabase.from("team_members").select("*").order("display_order",{ascending:true});
 if(error){box.textContent=error.message;return}
 // Keep the Managing Director at the top of the admin list as well.
 data.sort((a,b)=>{
  const isDirector=member=>/^managing\s+director$/i.test(String(member.position||"").trim());
  const priority=Number(isDirector(b))-Number(isDirector(a));
  return priority||(Number(a.display_order)-Number(b.display_order));
 });
 box.replaceChildren();
 if(!data.length){box.textContent="No team profiles yet.";return}
 data.forEach(member=>{
  const row=document.createElement("article");row.className="team-admin-row";
  const details=document.createElement("div");
  const title=document.createElement("strong");title.textContent=member.position;
  const subtitle=document.createElement("small");subtitle.textContent=[member.full_name||"Name not added",member.is_published?"Published":"Hidden",/^managing\s+director$/i.test(String(member.position||"").trim())?"Always displayed first":null].filter(Boolean).join(" · ");
  details.append(title,subtitle);
  const actions=document.createElement("div");actions.className="team-admin-actions";
  const edit=document.createElement("button");edit.type="button";edit.className="secondary";edit.textContent="Edit";
  edit.addEventListener("click",()=>{
   const form=$("#team-form");
   ["id","full_name","position","bio","image_url","facebook_url","instagram_url","linkedin_url","tiktok_url","display_order"].forEach(key=>{if(form.elements[key])form.elements[key].value=member[key]??""});
   form.elements.is_published.checked=member.is_published;
   $("#team-status").textContent="Editing "+member.position+".";
   form.scrollIntoView({behavior:"smooth",block:"center"});
  });
  const remove=document.createElement("button");remove.type="button";remove.className="danger";remove.textContent="Delete";
  remove.addEventListener("click",async()=>{
   if(!confirm("Delete the "+member.position+" profile?"))return;
   const {error:deleteError}=await supabase.from("team_members").delete().eq("id",member.id);
   if(deleteError){message("#team-status",deleteError.message);return}
   message("#team-status","Team profile deleted.");await loadTeam();
  });
  actions.append(edit,remove);row.append(details,actions);box.append(row);
 });
}
const teamForm=$("#team-form");
teamForm?.addEventListener("submit",async e=>{
 e.preventDefault();
 const form=e.currentTarget,values=new FormData(form),button=form.querySelector('button[type="submit"]');
 button.disabled=true;message("#team-status","Saving team profile…");
 let imageUrl=String(values.get("image_url")||"").trim()||null;
 const file=values.get("photo");
 try{
  if(file&&file.size){
   const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,"-");
   const path="team/"+crypto.randomUUID()+"-"+safeName;
   const {error:uploadError}=await supabase.storage.from("portfolio-assets").upload(path,file,{upsert:false});
   if(uploadError)throw uploadError;
   imageUrl=supabase.storage.from("portfolio-assets").getPublicUrl(path).data.publicUrl;
  }
  const record={
   full_name:String(values.get("full_name")||"").trim()||null,
   position:String(values.get("position")||"").trim(),
   bio:String(values.get("bio")||"").trim()||null,
   image_url:imageUrl,
   facebook_url:String(values.get("facebook_url")||"").trim()||null,
   instagram_url:String(values.get("instagram_url")||"").trim()||null,
   linkedin_url:String(values.get("linkedin_url")||"").trim()||null,
   tiktok_url:String(values.get("tiktok_url")||"").trim()||null,
   display_order:Number(values.get("display_order")||0),
   is_published:form.elements.is_published.checked,
   updated_at:new Date().toISOString()
  };
  const id=String(values.get("id")||"").trim();
  const result=id
   ? await supabase.from("team_members").update(record).eq("id",id)
   : await supabase.from("team_members").insert(record);
  if(result.error)throw result.error;
  message("#team-status","Team profile saved successfully.");
  form.reset();form.elements.id.value="";form.elements.display_order.value="0";form.elements.is_published.checked=true;
  await loadTeam();
 }catch(error){console.error("Team profile save failed:",error);message("#team-status",error.message||"Could not save team profile.")}
 finally{button.disabled=false}
});
$("#team-reset")?.addEventListener("click",()=>{
 teamForm.reset();teamForm.elements.id.value="";teamForm.elements.display_order.value="0";teamForm.elements.is_published.checked=true;message("#team-status","Form cleared.");
});


// Administrators can block or reopen dates. Public users receive only a yes/no RPC result.
async function loadDateBlocks(){
 const box=$("#date-block-list");box.textContent="Loading unavailable dates…";
 const {data,error}=await supabase.from("event_date_blocks").select("event_date,note").order("event_date",{ascending:true});
 if(error){box.textContent=error.message;return}
 box.replaceChildren();
 if(!data.length){box.textContent="No dates are currently blocked.";return}
 data.forEach(item=>{
  const row=document.createElement("article");row.className="date-block-row";
  const details=document.createElement("div");
  const date=document.createElement("strong");date.textContent=new Date(item.event_date+"T00:00:00").toLocaleDateString(undefined,{weekday:"short",year:"numeric",month:"long",day:"numeric"});
  const note=document.createElement("small");note.textContent=item.note||"Unavailable";
  details.append(date,note);
  const remove=document.createElement("button");remove.type="button";remove.className="secondary";remove.textContent="Reopen date";
  remove.addEventListener("click",async()=>{
   if(!confirm("Remove this unavailable date and allow new enquiries for it?"))return;
   const {error:removeError}=await supabase.from("event_date_blocks").delete().eq("event_date",item.event_date);
   if(removeError){message("#date-block-status",removeError.message);return}
   message("#date-block-status","Date reopened.");await loadDateBlocks();
  });
  row.append(details,remove);box.append(row);
 });
}
$("#date-block-form")?.addEventListener("submit",async e=>{
 e.preventDefault();const form=e.currentTarget,values=new FormData(form),button=form.querySelector('button[type="submit"]');
 const eventDate=String(values.get("event_date")||"");const note=String(values.get("note")||"").trim()||null;
 if(!eventDate){message("#date-block-status","Choose a date first.");return}
 button.disabled=true;message("#date-block-status","Saving unavailable date…");
 const {error}=await supabase.from("event_date_blocks").upsert({event_date:eventDate,note},{onConflict:"event_date"});
 if(error){message("#date-block-status",error.message)}
 else{message("#date-block-status","Date marked unavailable.");form.reset();await loadDateBlocks()}
 button.disabled=false;
});

// Admin moderation for customer-submitted reviews.
async function loadCustomerReviewsAdmin(){
 const box=$("#review-admin-list");if(!box)return;
 box.textContent="Loading customer reviews…";
 const filter=$("#review-admin-filter")?.value||"pending";
 let query=supabase.from("customer_reviews").select("*").order("created_at",{ascending:false}).limit(100);
 if(filter!=="all")query=query.eq("status",filter);
 const {data,error}=await query;
 if(error){box.textContent="Could not load reviews: "+error.message;$("#review-admin-count").textContent="Reviews unavailable";return}
 box.replaceChildren();
 $("#review-admin-count").textContent=(data?.length||0)+" review"+(data?.length===1?"":"s")+" shown";
 if(!data?.length){box.textContent=filter==="pending"?"There are no reviews waiting for approval.":"No reviews found for this filter.";return}
 data.forEach(review=>{
  const card=document.createElement("article");card.className="review-admin-card";
  const head=document.createElement("div");head.className="review-admin-head";
  const identity=document.createElement("div");
  const name=document.createElement("strong");name.textContent=review.display_name;
  const meta=document.createElement("small");meta.textContent=review.service+" · "+new Date(review.created_at).toLocaleString();
  identity.append(name,meta);
  const status=document.createElement("span");status.className="review-admin-status review-status-"+review.status;status.textContent=review.status.toUpperCase();
  head.append(identity,status);
  const stars=document.createElement("div");stars.className="review-admin-stars";stars.textContent="★".repeat(Number(review.rating))+"☆".repeat(5-Number(review.rating));
  const body=document.createElement("p");body.textContent=review.review_text;
  const actions=document.createElement("div");actions.className="review-admin-actions";
  if(review.status!=="approved"){
   const approve=document.createElement("button");approve.type="button";approve.textContent="Approve";approve.addEventListener("click",()=>moderateCustomerReview(review.id,"approved",approve));actions.append(approve);
  }
  if(review.status!=="rejected"){
   const reject=document.createElement("button");reject.type="button";reject.className="secondary";reject.textContent="Reject";reject.addEventListener("click",()=>moderateCustomerReview(review.id,"rejected",reject));actions.append(reject);
  }
  if(review.status!=="pending"){
   const pending=document.createElement("button");pending.type="button";pending.className="secondary";pending.textContent="Move to pending";pending.addEventListener("click",()=>moderateCustomerReview(review.id,"pending",pending));actions.append(pending);
  }
  card.append(head,stars,body,actions);box.append(card);
 });
}
async function moderateCustomerReview(id,status,button){
 button.disabled=true;
 const {error}=await supabase.from("customer_reviews").update({status}).eq("id",id);
 if(error){alert("Could not update review: "+error.message);button.disabled=false;return}
 await loadCustomerReviewsAdmin();
}
$("#reviews-refresh")?.addEventListener("click",loadCustomerReviewsAdmin);
$("#review-admin-filter")?.addEventListener("change",loadCustomerReviewsAdmin);



// Customer loyalty and referral reward management.
async function loadReferralRewardsAdmin(){
 const box=$("#referral-admin-list");if(!box)return;
 box.textContent="Loading referral rewards…";
 const {data:rewards,error}=await supabase.from("referral_rewards").select("*").order("created_at",{ascending:false}).limit(200);
 if(error){box.textContent="Could not load referral rewards: "+error.message;return}
 const ids=[...new Set((rewards||[]).flatMap(r=>[r.referrer_enquiry_id,r.referred_enquiry_id]))];
 let enquiryMap=new Map();
 if(ids.length){
  const {data:enquiries,error:enquiryError}=await supabase.from("enquiries").select("id,name,phone,service,tracking_code").in("id",ids);
  if(enquiryError){box.textContent="Could not load linked bookings: "+enquiryError.message;return}
  enquiryMap=new Map((enquiries||[]).map(e=>[e.id,e]));
 }
 const pendingCredits=(rewards||[]).filter(r=>r.referrer_reward_status==="pending").reduce((sum)=>sum+Number(r.referrer_credit_kes||500),0);
 const pendingDiscounts=(rewards||[]).filter(r=>r.new_customer_discount_status==="pending").reduce((sum)=>sum+Number(r.new_customer_discount_kes||500),0);
 $("#referral-total").textContent=String(rewards?.length||0);
 $("#referral-credit-pending").textContent="KSh "+pendingCredits.toLocaleString("en-KE");
 $("#referral-discount-pending").textContent="KSh "+pendingDiscounts.toLocaleString("en-KE");
 box.replaceChildren();
 if(!rewards?.length){box.textContent="No successful referrals yet. A reward record will appear when a referred booking is marked Completed.";return}
 rewards.forEach(reward=>{
  const referrer=enquiryMap.get(reward.referrer_enquiry_id)||{};
  const referred=enquiryMap.get(reward.referred_enquiry_id)||{};
  const card=document.createElement("article");card.className="referral-admin-card";
  const heading=document.createElement("div");heading.className="referral-admin-heading";
  const title=document.createElement("strong");title.textContent=(referrer.name||"Referring customer")+" referred "+(referred.name||"New customer");
  const code=document.createElement("span");code.className="referral-code-pill";code.textContent="CODE "+reward.referral_code;
  heading.append(title,code);
  const details=document.createElement("p");details.textContent="Referrer: "+(referrer.phone||"Phone not recorded")+" · New customer: "+(referred.phone||"Phone not recorded")+" · Recorded: "+new Date(reward.created_at).toLocaleDateString();
  const actions=document.createElement("div");actions.className="referral-reward-actions";
  const credit=document.createElement("div");credit.className="referral-reward-item";
  const creditLabel=document.createElement("span");creditLabel.textContent="KSh 500 customer credit";
  const creditStatus=document.createElement("small");creditStatus.textContent=reward.referrer_reward_status==="issued"?"ISSUED":reward.referrer_reward_status==="locked"?"LOCKED UNTIL BOOKING COMPLETES":"PENDING";
  const creditButton=document.createElement("button");creditButton.type="button";creditButton.className=reward.referrer_reward_status==="issued"?"secondary":"";
  creditButton.disabled=reward.referrer_reward_status==="locked";
  creditButton.textContent=reward.referrer_reward_status==="locked"?"Unlocks after completion":reward.referrer_reward_status==="issued"?"Mark credit pending":"Mark credit issued";
  if(reward.referrer_reward_status!=="locked")creditButton.addEventListener("click",()=>updateReferralReward(reward.id,{referrer_reward_status:reward.referrer_reward_status==="issued"?"pending":"issued"},creditButton));
  credit.append(creditLabel,creditStatus,creditButton);
  const discount=document.createElement("div");discount.className="referral-reward-item";
  const discountLabel=document.createElement("span");discountLabel.textContent="KSh 500 new-customer discount";
  const discountStatus=document.createElement("small");discountStatus.textContent=reward.new_customer_discount_status==="issued"?"APPLIED":"PENDING";
  const discountButton=document.createElement("button");discountButton.type="button";discountButton.className=reward.new_customer_discount_status==="issued"?"secondary":"";
  discountButton.textContent=reward.new_customer_discount_status==="issued"?"Mark discount pending":"Mark discount applied";
  discountButton.addEventListener("click",()=>updateReferralReward(reward.id,{new_customer_discount_status:reward.new_customer_discount_status==="issued"?"pending":"issued"},discountButton));
  discount.append(discountLabel,discountStatus,discountButton);
  actions.append(credit,discount);card.append(heading,details,actions);box.append(card);
 });
}
async function updateReferralReward(id,updates,button){
 button.disabled=true;
 const {error}=await supabase.from("referral_rewards").update(updates).eq("id",id);
 if(error){alert("Could not update referral reward: "+error.message);button.disabled=false;return}
 await loadReferralRewardsAdmin();
}
$("#referrals-refresh")?.addEventListener("click",loadReferralRewardsAdmin);
