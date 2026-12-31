import {readFileSync, writeFileSync} from 'node:fs'
const read = name => readFileSync('dist/' + name, 'utf8')
const html = read('index.html')
const app = html.match(/src="\/(assets\/[^"]+\.js)"/)?.[1]
const css = html.match(/href="\/(assets\/[^"]+\.css)"/)?.[1]
if (!app || !css) throw new Error('Unexpected Vite output')
const offline = html
  .replace(/<script type="module"[^>]*><\/script>/, '')
  .replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + read(css) + '</style>')
  .replace('</body>', () => '<script type="module">' + read(app).replace(/<\/script/gi,'<\\/script') +
    '</script>\n<script type="application/json" id="third-party-notices">' +
    read('notices.json').replaceAll('<','\\u003c') + '</script>\n</body>')
writeFileSync('TA-Workbench.html', offline)
