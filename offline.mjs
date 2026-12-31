// Inline the local Vite build for offline review without a web server.
import {readFileSync, writeFileSync} from 'node:fs'
const read = path => readFileSync(path, 'utf8')
const source = read('dist/index.html')
const js = source.match(/src="(\/assets\/[^"]+\.js)"/)?.[1]
const css = source.match(/href="(\/assets\/[^"]+\.css)"/)?.[1]
if (!js || !css) throw Error('Expected one JS and one CSS entry in dist/index.html')
const notices = ['react','react-dom','scheduler'].map(pkg => pkg+'\n'+read('node_modules/'+pkg+'/LICENSE'))
const html = source
  .replace(/<script type="module"[^>]*><\/script>/,'')
  .replace(/<link rel="stylesheet"[^>]*>/,()=>'<style>'+read('dist'+css)+'</style>')
  .replace('</body>',()=>'<script>'+read('dist'+js).replace(/<\/script/gi,'<\\/script')+
    '</script>\n<!--\n'+notices.join('\n')+'\n-->\n</body>')
writeFileSync('TA-Workbench.html',html)
