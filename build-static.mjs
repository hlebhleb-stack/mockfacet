import {copyFile, mkdir, readFile, rm} from 'node:fs/promises'
import {dirname, join} from 'node:path'

const files = JSON.parse(await readFile('web-assets.json', 'utf8'))
await rm('dist', {recursive: true, force: true})
await mkdir('dist')
await copyFile('web.html', 'dist/index.html')
for (const file of files) {
 const target = join('dist', file)
 await mkdir(dirname(target), {recursive: true})
 await copyFile(file, target)
}
await copyFile('figma-plugin/listing/demo.webm', 'dist/figma-demo.webm')
