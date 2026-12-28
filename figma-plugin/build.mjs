import {build} from 'esbuild'
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
mkdirSync('figma-plugin/plugin',{recursive:true})
const manifest={id:'1719393414570272551',name:'MockFacet',api:'1.0.0',main:'code.js',ui:'ui.html',editorType:['figma'],documentAccess:'dynamic-page',
 networkAccess:{allowedDomains:['https://mockfacet.com'],reasoning:'Download the public studio lighting, phone models and scene images. Selected artwork is processed locally.'}}
if(process.env.FIGMA_PLUGIN_ID)manifest.id=process.env.FIGMA_PLUGIN_ID
write('figma-plugin/plugin/manifest.json',JSON.stringify(manifest,null,2))
await build({entryPoints:['figma-plugin/code.js'],target:'es2017',outfile:'figma-plugin/plugin/code.js',bundle:true})
