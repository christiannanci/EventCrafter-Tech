// Logique de calcul du planificateur (reference du dossier 03_Outils, sans dependance backend).
// Jours calendaires en dates locales, montants FCFA entiers non negatifs. Teste par scripts/test-planning-core.mjs.
const DAY=86400000;
function day(iso){if(!/^\d{4}-\d{2}-\d{2}$/.test(iso||''))return null;const t=Date.parse(iso+'T00:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===iso?t:null}
function dateOffset(iso,n){const t=day(iso);if(t===null||!Number.isInteger(n))return null;return new Date(t+n*DAY).toISOString().slice(0,10)}
function daysUntil(iso,today){const a=day(iso),b=day(today);return a===null||b===null?null:(a-b)/DAY}
function todayLocal(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function deadline(iso,days){return dateOffset(iso,-days)}
function bucket(due,today,done){if(done)return 'done';const n=daysUntil(due,today);return n===null?'undated':n<0?'overdue':n<=7?'week':n<=30?'month':'later'}
function amount(n){if(n===''||n===null||n===undefined)return 0;const v=Number(n);if(!Number.isSafeInteger(v)||v<0)throw new Error('Invalid FCFA amount');return v}
function rowValues(row){const estimate=amount(row.estimate),agreed=row.agreed===''||row.agreed===null||row.agreed===undefined?null:amount(row.agreed),paid=amount(row.paid),expected=agreed===null?estimate:agreed;if(paid>expected)throw new Error('Paid exceeds agreed/estimated total');if(row.status==='paid'&&(agreed===null||paid!==agreed))throw new Error('Paid status requires agreed total and matching payments');return {estimate,agreed,paid,expected,remaining:expected-paid}}
function totals(budget,rows){let planned=0,confirmed=0,paid=0,forecast=0,remaining=0;for(const r of rows){const v=rowValues(r);planned+=v.estimate;confirmed+=v.agreed??0;paid+=v.paid;forecast+=v.expected;remaining+=v.remaining}return {planned,confirmed,paid,forecast,remaining,available:budget===''||budget===null||budget===undefined?null:amount(budget)-forecast}}
function createPlan(id,template){return {id,type:template.id,date:'',city:'',guests:'',budget:'',selected:template.recommended.map(r=>r.id),booked:{},done:{},rows:[]}}
function planTasks(plan,template,config){const lookup=new Map(template.recommended.map(x=>[x.id,x.days]));return [...plan.selected.map(id=>({id:'vendor:'+id,family:id,due:deadline(plan.date,lookup.get(config.specialties.find(s=>s.id===id)?.family||id)??14),done:!!plan.booked[id]})),...template.tasks.map(t=>({...t,id:'task:'+t.id,due:deadline(plan.date,t.days),done:!!plan.done['task:'+t.id]}))].sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'))}

export { day, dateOffset, daysUntil, todayLocal, deadline, bucket, amount, rowValues, totals, createPlan, planTasks };
