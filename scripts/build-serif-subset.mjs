// 產生「思源宋體」小字包：首頁與宣言標題一包、宣言內文與測驗題目一包（繁中）。用法：node scripts/build-serif-subset.mjs
// 首頁與測驗文案改字後重跑即可；沒重跑也不會缺字，沒收錄的字會照舊由 Google Fonts 補。
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { createServer } from 'vite'

const OUT = 'public/assets/fonts'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'
const uniq = (s) => [...new Set(s)].filter((c) => c >= ' ').sort()

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const { resultTranslations } = await vite.ssrLoadModule('/i18n/resultTranslations.ts')
const constants = await vite.ssrLoadModule('/constants.ts')
await vite.close()
const zh = resultTranslations.zh
const questions = constants.QUESTIONS
if (!zh?.kiwimu_universe || !questions?.length) throw new Error('找不到首頁文案或題目')

const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('')
const zhWhere = (re) => Object.entries(zh).filter(([k, v]) => re.test(k) && typeof v === 'string').map(([, v]) => v).join('')
const home = uniq(ascii + zhWhere(/^(kiwimu_universe|soft_understanding|login_prompt|enter|manifesto_title.*)$/) + '，。、！？：；「」『』（）—…·')
const quiz = uniq(questions.map((q) => q.text).join('') + zhWhere(/^(manifesto_|resume_)/)).filter((c) => !home.includes(c))

mkdirSync(OUT, { recursive: true })
const files = []
let css = '/* 由 scripts/build-serif-subset.mjs 產生，請勿手改。Noto Serif TC（SIL OFL 1.1）。 */\n'
for (const [name, chars] of [['home', home], ['quiz', quiz]]) {
  for (const weight of [400, 700]) {
    if (name === 'quiz' && weight === 700) continue // 題目與內文只用 400
    const sheet = await (await fetch(`https://fonts.googleapis.com/css2?family=Noto+Serif+TC:wght@${weight}&text=${encodeURIComponent(chars.join(''))}`, { headers: { 'User-Agent': UA } })).text()
    const urls = [...sheet.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map((m) => m[1])
    if (urls.length !== 1) throw new Error(`${name} ${weight}: 預期 1 個字型檔，拿到 ${urls.length}`)
    const buf = Buffer.from(await (await fetch(urls[0], { headers: { 'User-Agent': UA } })).arrayBuffer())
    if (buf.subarray(0, 4).toString() !== 'wOF2') throw new Error('不是 woff2')
    const file = `noto-serif-tc-${name}-${weight}-${createHash('md5').update(buf).digest('hex').slice(0, 10)}.woff2`
    files.push([file, buf])
    console.log(file, chars.length, '字', Math.round(buf.length / 1024), 'KB')
    const range = chars.map((c) => `U+${c.codePointAt(0).toString(16)}`).join(',')
    css += `@font-face { font-family: 'Noto Serif TC'; font-weight: ${weight}; font-style: normal; font-display: swap; src: url('/assets/fonts/${file}') format('woff2'); unicode-range: ${range}; }\n`
  }
}
// 全部抓成功才換檔，中途斷網不會留下壞掉的樣式
for (const f of readdirSync(OUT)) if (f.startsWith('noto-serif-tc-')) unlinkSync(`${OUT}/${f}`)
for (const [file, buf] of files) writeFileSync(`${OUT}/${file}`, buf)
writeFileSync('styles/serif-subset.css', css)
