const fs=require('node:fs'),vm=require('node:vm');
const get=n=>fs.readFileSync('src/'+n,'utf8').replaceAll('\r\n','\n');
const scripts=['core','renderer','cars','world','race','series','controls','ui','view','main'];
const source=scripts.map(x=>'// '+x+'.js\n'+get(x+'.js')).join('\n\n');
new vm.Script(source);
const html=get('page.html').replace('/*STYLE*/',()=>get('style.css')).replace('/*GAME*/',()=>source);
fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/index.html',html);
console.log('Built Switchtide, '+Buffer.byteLength(html)+' bytes');
