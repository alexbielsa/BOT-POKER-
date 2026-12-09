// Carga el motor, el asesor y el analizador (scripts de navegador) en un contexto de Node
const fs=require('fs'),path=require('path'),vm=require('vm');
const src=f=>fs.readFileSync(path.join(__dirname,'..','src',f),'utf8');
const code=['engine.js','advisor.js','history.js'].map(src).join('\n')+'\n;({ADV,HH,HPCT,cls,clsName,equity,mulberry});';
module.exports=vm.runInNewContext(code,{console,Math,Set,Map});
module.exports.fixture=f=>fs.readFileSync(path.join(__dirname,'fixtures',f),'utf8');
