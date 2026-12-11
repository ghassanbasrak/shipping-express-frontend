const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const { test } = require('node:test');
function load(file, imports, globals={}) {
 const exports={}; vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,
 {exports,require:name=>{if(name in imports)return imports[name];throw Error('Missing import '+name)},...globals});return exports;
}
const storage=load('src/app/main/storage-app/Utils.ts',{
 'src/app/main/utils/apiErrorMessage':{}, '../storage-subscriptions-app/Utils':{storageSubscriptionStatus:{active:'active'}},'src/app/auth/permissions':{},
});
let now=Date.now(), user, response, enabled, effects, timers, reads;
class Clock extends Date { static now(){return now} }
const userImports={'app/store/hooks':{useAppSelector:()=>user},'src/app/auth/user/store/userSlice':{selectUser:()=>user}};
const hook=load('src/app/main/storage-subscriptions-app/hooks/useMerchantStorageAccess.ts',{
 ...userImports,
 react:{useState:()=>[now,()=>{}],useEffect:fn=>effects.push(fn)},
 '../StorageSubscriptionsApi':{useGetStorageSubscriptionQuery:(_id,options)=>{reads.push(options);return response}},
 '../../storage-app/Utils':storage,'../../storage-app/storageConfig':{get storageEnabled(){return enabled}},
},{Date:Clock,setTimeout:(fn,delay)=>{timers.push({fn,delay});return 1},clearTimeout:()=>{}});
const overview=load('src/app/shared-components/overview/Utils.ts',{'src/app/main/utils/dateFormatter':{APP_TIME_ZONE:'Asia/Riyadh',appDateLocale:x=>x}});
const summary=load('src/app/main/dashboard/wmsSummary.ts',{'app/shared-components/overview/Utils':overview,'../storage-app/Utils':storage});
let products=[], inventoryReads=0;
const component=load('src/app/main/home-app/home/widgets/MerchantInventory.tsx',{
 ...userImports,'react/jsx-runtime':require('react/jsx-runtime'),
 'react-i18next':{useTranslation:()=>({t:x=>x,i18n:{language:'en'}})},
 'src/brand/tokens':{tokens:{color:{chart:['a','b','c','d','e']}}},
 'app/shared-components/overview/Overview':{MetricCard:'metric',OverviewSection:'section',OverviewLink:'link'},
 'app/shared-components/overview/Utils':overview,
 '../../../storage-subscriptions-app/hooks/useMerchantStorageAccess':hook,
 '../../../storage-app/StorageApi':{useGetStorageProductsQuery:()=>{inventoryReads++;return {currentData:products}}},
 '../../../dashboard/wmsSummary':summary,
});
function arrange(){ now=Date.now();user={id:'merchant',role:'user'}; enabled=true;effects=[];timers=[];reads=[];inventoryReads=0;
 response={currentData:{id:'s',userId:'merchant',status:'active',plan:{id:'p'},startsAt:new Date(now-1000).toISOString(),endsAt:new Date(now+10000).toISOString()}};
 products=[{userId:'merchant',quantity:7},{userId:'merchant',quantity:4},{userId:'merchant',quantity:0}]; }
function metrics(node){ if(!node||typeof node!=='object')return []; return [...(node.type==='metric'?[node.props]:[]),...(Array.isArray(node.props?.children)?node.props.children:[node.props?.children]).flatMap(metrics)] }
test('only an owned, currently active subscription enables merchant inventory',()=>{
 arrange();assert.equal(hook.default().active,true);
 for(const patch of [null,{status:'expired'},{userId:'other'},{endsAt:new Date(now-1).toISOString()},{startsAt:new Date(now+1000).toISOString()}]){
  arrange();response.currentData=patch===null?null:{...response.currentData,...patch};
  assert.equal(hook.default().active,false);
  assert.equal(component.default(),null);assert.equal(inventoryReads,0);
 }
});
test('subscription failures/loading, disabled storage and staff do not mount inventory reads',()=>{
 for(const scenario of ['error','loading','disabled','admin','employee']){
  arrange();if(scenario==='error')response.isError=true;if(scenario==='loading')response.currentData=undefined;
  if(scenario==='disabled')enabled=false;if(['admin','employee'].includes(scenario))user.role=scenario;
  assert.equal(component.default(),null);assert.equal(inventoryReads,0);
  if(['disabled','admin','employee'].includes(scenario))assert.equal(reads[0].skip,true);
 }
});
test('expiry removes entitlement without waiting for navigation, and affiliates follow the same rule',()=>{
 arrange();user.isAffiliate=true;assert.equal(hook.default().active,true);effects.forEach(fn=>fn());
 assert(timers.some(x=>x.delay>0&&x.delay<=10001));
 now+=10001;assert.equal(hook.default().active,false);
});
test('subscribed merchant sees two stocked products and eleven units, excluding zero-stock lines',()=>{
 arrange();const section=component.default();assert.equal(inventoryReads,0);const tree=section.type(section.props);
 assert.equal(inventoryReads,1);const cards=metrics(tree);
 assert.deepEqual(cards.map(x=>x.value),['2','11']);
});
test('foreign or malformed inventory is unavailable, rather than a false zero or another account total',()=>{
 for(const rows of [[{userId:'other',quantity:999}],[{userId:'merchant',quantity:1.5}]]){
  arrange();products=rows;const section=component.default();const cards=metrics(section.type(section.props));
  assert.deepEqual(cards.map(x=>x.value),['—','—']);
 }
});
