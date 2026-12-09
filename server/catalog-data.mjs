import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import vm from 'node:vm';

export async function loadCatalog(root){
  const scripts=await Promise.all(['catalog.js','collections.js','products.js'].map(name=>readFile(resolve(root,'js',name),'utf8')));
  const context=vm.createContext({});
  vm.runInContext(scripts.join('\n')+'\nglobalThis.catalogData={products};',context,{timeout:3000});
  return JSON.parse(JSON.stringify(context.catalogData));
}
