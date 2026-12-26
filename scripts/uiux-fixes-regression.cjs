const fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript'),assert=require('node:assert/strict');
const jsx=require('react/jsx-runtime');
function load(file,imports={}){
 const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,{exports,URL,Blob,Uint8Array,console,require:name=>name==='react/jsx-runtime'?jsx:imports[name]||{}});return exports;
}
let n=0;async function check(name,run){await run();n++;console.log('PASS '+name);}
(async()=>{
const receipt=load('src/app/shared-components/receipt-dialog/receiptFile.ts');
await check('PDF content beats a misleading extension or header',async()=>{
 const result=await receipt.receiptFormat(new Blob(['%PDF-1.4\n'],{type:'image/jpeg'}),'https://files.test/wrong.jpg?signature=test');
 assert.equal(result.preview,'pdf');assert.equal(result.extension,'pdf');assert.equal(result.mime,'application/pdf');
});
await check('PNG/JPEG/GIF/WebP keep their actual download extension',async()=>{
 for(const [bytes,extension] of [[new Uint8Array([0x89,80,78,71,13,10]),'png'],[new Uint8Array([0xff,0xd8,0xff]),'jpg'],['GIF89a','gif'],['RIFF0000WEBP','webp']]){
  const result=await receipt.receiptFormat(new Blob([bytes],{type:'application/octet-stream'}),'https://files.test/receipt');
  assert.equal(result.preview,'image');assert.equal(result.extension,extension);
 }
});
await check('Unsupported receipts are download-only, never HTML previews',async()=>{
 const result=await receipt.receiptFormat(new Blob(['<html>not an image</html>'],{type:'text/html'}),'https://files.test/error.html');
 assert.equal(result.preview,'none');assert.equal(result.extension,'html');
});
const payment=load('src/app/main/payments-app/Utils.ts');
await check('Payment failure and success override cancellation/pending hints',()=>{
 assert.equal(payment.paymentResultHint('failed',true),'PAYMENT_REFUSED_HINT');
 assert.equal(payment.paymentResultHint('success',true),'SERVER_CONFIRMED');
 assert.equal(payment.paymentResultHint('pending',true),'PAYMENT_CANCELLED_HINT');
 assert.equal(payment.paymentResultHint('pending',false),'PAYMENT_CHECK_HINT');
});
const source=ts.createSourceFile('CustomTable.tsx',fs.readFileSync('src/app/shared-components/custom-table/CustomTable.tsx','utf8'),99,true,ts.ScriptKind.TSX);
const expressions={};
function visit(node){if(ts.isPropertyAssignment(node)&&['flex','minWidth'].includes(node.name.getText(source))&&node.initializer.getText(source).includes('isMobile'))expressions[node.name.getText(source)]=node.initializer.getText(source);ts.forEachChild(node,visit);}visit(source);
const types={actions:14,order:12,icon:9};
const size=(name,e,isMobile)=>vm.runInNewContext(expressions[name],{e,isMobile,TableDataTypes:types});
await check('Mobile columns have fixed readable width; desktop flex preserved',()=>{
 assert.equal(size('flex',{type:0,flex:1.3,minWidth:130},true),0);
 assert.equal(size('flex',{type:0,flex:1.3,minWidth:130},false),1.3);
 assert.equal(size('minWidth',{type:0,flex:1.3,minWidth:130},true),180);
 assert.equal(size('minWidth',{type:0,flex:1.3,minWidth:130},false),160);
 assert.equal(size('minWidth',{type:14},true),140);
});
let queryOptions,queryArgs,queryData={},viewer={role:'admin'};
const count=load('src/app/main/shipping-companies-app/shipping-companies/ShippingCompanyShipmentCount.tsx',{
 'react-i18next':{useTranslation:()=>({t:x=>x})},'app/store/hooks':{useAppSelector:()=>viewer},'src/app/auth/user/store/userSlice':{},
 'src/app/auth/permissions':{hasOperationPermission:()=>viewer.role==='admin'},
 '../../shipments-app/ShipmentsApi':{useGetShipmentsQuery:(args,options)=>{queryArgs=args;queryOptions=options;return queryData;}}
}).default;
const text=element=>Array.isArray(element.props.children)?element.props.children.join(''):element.props.children;
await check('Missing carrier aggregate uses scoped total; true zero stays zero',()=>{
 queryData={currentData:{total:18}};assert.equal(text(count({company:{id:'carrier'}})),18);assert.equal(queryArgs.shippingCompanyIdFilter,'carrier');assert.equal(queryOptions.skip,false);
 assert.equal(text(count({company:{id:'carrier',shipmentsCount:0}})),0);assert.equal(queryOptions.skip,true);
});
await check('Carrier query errors never invent zero or bypass permissions',()=>{
 queryData={isError:true};assert.equal(text(count({company:{id:'carrier'}})),'—');
 viewer={role:'user'};count({company:{id:'carrier'}});assert.equal(queryOptions.skip,true);
});
console.log(`${n} UI/UX regression groups passed.`);
})().catch(error=>{console.error(error);process.exitCode=1;});
