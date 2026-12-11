const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const countriesExports = {}, phoneExports = {};
const compile = file => ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
vm.runInNewContext(compile('src/app/shared-components/custom-phone-number/Utils.ts'),{exports:countriesExports});
vm.runInNewContext(compile('src/app/shared-components/custom-phone-number/phoneValue.ts'),{exports:phoneExports,require:()=>countriesExports});
const exportsObject = {};
let values = {}, lastValue, codeWrite, fieldError, effects = [], nativeInput;
class HTMLInputElement {
 constructor(value=''){this._value=value;this.listeners={};}
 get value(){return this._value;}
 set value(value){this._value=value;}
 addEventListener(type,fn){this.listeners[type]=fn;}
 removeEventListener(type){delete this.listeners[type];}
}
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/app/shared-components/custom-phone-number/CustomPhoneNumber.tsx','utf8'), {
 compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 }
}).outputText, { exports: exportsObject, HTMLInputElement, require: name => ({
 'react': {useRef:value=>({current:value}),useState:value=>[value,()=>{}],useEffect:fn=>effects.push(fn)},
 'react/jsx-runtime': require('react/jsx-runtime'),
 'mui-phone-input': {default:'PackagePhoneInput',__esModule:true},
 'react-hook-form': { Controller: 'Controller', useFormContext: () => ({ control:{},watch:key=>values[key],setValue:(...args)=>codeWrite=args,getFieldState:()=>({}) }) },
 'react-i18next': { useTranslation:()=>({t:k=>k,i18n:{language:'en'}}) },
 './Utils':countriesExports, './phoneValue':phoneExports,
})[name] });
function input(props, value) {
 effects=[];
 values[props.name||'phone']=value;
 const node=exportsObject.default(props).props.render({field:{value,onChange:v=>lastValue=v,onBlur:()=>{},ref:()=>{}},fieldState:{error:fieldError}});
 assert.equal(node.type,'PackagePhoneInput');
 nativeInput=new HTMLInputElement(node.props.value);
 node.props.inputRef(nativeInput);
 effects.forEach(effect=>effect());
 return node.props;
}
let checks=0; function check(name,fn){fn();checks++;console.log('PASS '+name)};
check('Original package design/options and field props restored',()=>{
 const p=input({name:'phone',disabled:true,required:false,size:'small',hideCountryCodeSelector:true},'+966-555123456');
 assert(p.disabled);assert.equal(p.required,false);assert.equal(p.size,'small');assert.equal(p.value,'+966555123456');
 assert(p.disableDropdown);assert(p.enableSearch);assert(p.disableParentheses);assert.equal(p.variant,'outlined');assert.equal(p.searchVariant,'standard');
});
check('Warehouse phone round-trips dial-code/national serialization',()=>{
 const p=input({name:'pickup.phone',serialized:true},'+966-555123456');
 p.onChange({countryCode:966,areaCode:'55',phoneNumber:'5123456'});
 assert.equal(lastValue,'+966-555123456');
});
check('Split forms retain national number while changing country',()=>{
 values={phoneCountry:'+966'};
 const p=input({name:'phone',codeName:'phoneCountry'},'555123456');
 assert.equal(p.value,'+966555123456');p.onChange({countryCode:971,areaCode:null,phoneNumber:null});
 assert.equal(lastValue,'555123456');assert.equal(codeWrite[0],'phoneCountry');assert.equal(codeWrite[1],'+971');assert.equal(codeWrite[2].shouldValidate,true);
});
check('Validation is passed to the package input',()=>{
 fieldError={message:'invalid'};const p=input({name:'phone'},'');assert(p.error);assert.equal(p.helperText,'invalid');fieldError=undefined;
});
check('Unsplit callers retain E164 output including area codes',()=>{
 const p=input({name:'phone'},'+15551234567');
 p.onChange({countryCode:1,areaCode:'555',phoneNumber:'1234567'});assert.equal(lastValue,'+15551234567');
});
check('Raw phone libraries stay inside the shared component',()=>{
 function scan(dir){for(const f of fs.readdirSync(dir,{withFileTypes:true})){const path=dir+'/'+f.name;if(f.isDirectory())scan(path);else if(/\.[jt]sx?$/.test(path)&&!path.includes('/custom-phone-number/'))assert(!/from ["'](?:mui-phone-input|mui-tel-input|react-phone-input-2|react-intl-tel-input)["']/.test(fs.readFileSync(path,'utf8')),path);}}scan('src/app');
});
check('Country-only change never discards stored digits or zeros',()=>{
 values={phoneCountry:'+966'};const p=input({name:'phone',codeName:'phoneCountry'},'001234567890');
 p.onChange({countryCode:1});assert.equal(lastValue,'001234567890');
});
check('Arabic digits normalize before package masking',()=>{
 const p=input({name:'phone'},''), event={currentTarget:new HTMLInputElement('+٩٦٦ ٠٥١٢٣٤٥٦٧٨')};
 p.inputProps.onInputCapture(event);assert.equal(event.currentTarget.value,'+966 512345678');
 assert.equal(phoneExports.phoneDigits('۰۵۱۲۳۴۵۶۷۸'),'0512345678');
});
check('Serialized phone retains all digits on a new prefix',()=>{
 const p=input({name:'phone',serialized:true},'+966-501234567');p.onChange({countryCode:971});assert.equal(lastValue,'+971-501234567');
});
check('Native package country event preserves serialized national digits',()=>{
 values={};input({name:'phone',serialized:true},'+966-501234567');
 nativeInput.value='+971';nativeInput.listeners.change({isTrusted:false});
 assert.equal(codeWrite[0],'phone');assert.equal(codeWrite[1],'+971-501234567');
});
check('Native package country event preserves split form contracts',()=>{
 values={phoneCountry:'+966'};input({name:'phone',codeName:'phoneCountry'},'501234567');
 nativeInput.value='+971';nativeInput.listeners.change({isTrusted:false});
 assert.equal(codeWrite[0],'phone');assert.equal(codeWrite[1],'501234567');
});
check('Reselecting the current country also retains national digits',()=>{
 values={};input({name:'phone',serialized:true},'+966-501234567');
 nativeInput.value='+966';nativeInput.listeners.change({isTrusted:false});
 assert.equal(codeWrite[1],'+966-501234567');
});
check('ASCII entry does not overwrite the browser value tracker',()=>{
 const p=input({name:'phone'},'');const target={get value(){return '+966 5';},set value(_){throw new Error('ordinary input must not be assigned');}};
 p.inputProps.onInputCapture({currentTarget:target});
});
check('Saudi local and international entry produce the same canonical stored value',()=>{
 for(const raw of ['0555123456','+966555123456','+966-0555123456','٠٥٥٥١٢٣٤٥٦']) {
  assert.equal(phoneExports.splitPhoneValue(raw).number,'555123456');
  const p=input({name:'phone'},'');const event={currentTarget:new HTMLInputElement(raw)};
  p.inputProps.onInputCapture(event);
  assert.equal(phoneExports.phoneDigits(event.currentTarget.value),'966555123456');
 }
 const p=input({name:'phone'},'');p.onChange({countryCode:966,areaCode:'055',phoneNumber:'5123456'});
 assert.equal(lastValue,'+966-555123456');
});
check('Loaded Saudi values normalize without changing international leading zeros',()=>{
 values={phoneCountry:'+966'};input({name:'phone',codeName:'phoneCountry'},'0555123456');
 assert.equal(codeWrite[0],'phone');assert.equal(codeWrite[1],'555123456');
 assert.equal(phoneExports.nationalPhoneDigits('02012345678','+44'),'02012345678');
 assert.equal(phoneExports.phoneInputValue('+44 02012345678','+44'),'+44 02012345678');
 assert.equal(phoneExports.splitPhoneValue('+39-0123456789').number,'0123456789');
});
check('Displayed dial codes override package metadata without losing international zeros',()=>{
 const p=input({name:'phone'},'');
 p.onChange({countryCode:390,phoneNumber:'612345678'},{target:{value:'+39 0612345678'}});
 assert.equal(lastValue,'+390612345678');
 p.onChange({countryCode:96,phoneNumber:'6412345678'},{target:{value:'+96 6412345678'}});
 assert.equal(lastValue,'+966-412345678');
});
check('Invalid Saudi local entry stays Saudi for validation',()=>{
 assert.equal(phoneExports.phoneInputValue('0412345678','+966'),'+9660412345678');
});
check('Pasting between country masks preserves the complete entered number',()=>{
 const p=input({name:'phone'},'+12025550123');
 p.inputProps.onInputCapture({currentTarget:new HTMLInputElement('+966555123456')});
 p.onChange({countryCode:966,phoneNumber:'55512345'},{target:{value:'+96655512345'}});
 assert.equal(lastValue,'+966-555123456');
});
console.log(checks+' phone-input checks passed');
