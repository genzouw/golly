import fs from 'fs'
import os from 'os'
import path from 'path'
import { collectPublish, findInlineScripts } from '../../../build/collect-publish'

const HTML = '<link href=/css/app.1.css rel=stylesheet><script async src=//ads.example.com/a.js></script><script defer src=/js/app.1.js></script>'

describe('collectPublish', () => {
  let workDir
  let distDir
  let publishDir

  const write = (file, content = '') => {
    const target = path.join(distDir, file)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, content)
  }
  const publishedFiles = () => fs.readdirSync(publishDir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(publishDir, path.join(entry.parentPath, entry.name)))
    .sort()

  beforeEach(() => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'golly-publish-'))
    distDir = path.join(workDir, 'dist')
    publishDir = path.join(workDir, 'publish')
    write('index.html', HTML)
    write('favicon.ico')
    write('js/app.1.js', 'app')
    write('js/app.1.js.LICENSE.txt')
    write('css/app.1.css')
  })

  afterEach(() => {
    fs.rmSync(workDir, { recursive: true, force: true })
  })

  it('PHP・.htaccess・ソースマップを除いて集める', () => {
    for (const file of ['db.php', '.htaccess', 'js/app.1.js.map', 'css/app.1.css.map']) write(file)

    collectPublish(distDir, publishDir)

    expect(publishedFiles()).toEqual([
      'css/app.1.css', 'favicon.ico', 'index.html', 'js/app.1.js', 'js/app.1.js.LICENSE.txt'
    ])
    expect(fs.readFileSync(path.join(publishDir, 'js/app.1.js'), 'utf8')).toBe('app')
  })

  it('前回集めたファイルを残さない', () => {
    fs.mkdirSync(publishDir)
    fs.writeFileSync(path.join(publishDir, 'old.html'), '')

    collectPublish(distDir, publishDir)

    expect(publishedFiles()).not.toContain('old.html')
  })

  it.each(['img/logo.png', '.env', 'js/nested/app.js'])('扱いの決まっていない %s があれば失敗する', (file) => {
    write(file)

    expect(() => collectPublish(distDir, publishDir)).toThrow(file)
    expect(fs.existsSync(publishDir)).toBe(false)
  })

  it('index.html が無ければ失敗する', () => {
    fs.rmSync(path.join(distDir, 'index.html'))

    expect(() => collectPublish(distDir, publishDir)).toThrow('index.html がありません')
  })

  it('index.html に inline script があれば失敗する', () => {
    write('index.html', `${HTML}<script>alert(1)</script>`)

    expect(() => collectPublish(distDir, publishDir)).toThrow('inline script')
  })

  it.each(['js/app.1.js', 'css/app.1.css'])('index.html が参照する %s が無ければ失敗する', (file) => {
    fs.rmSync(path.join(distDir, file))

    expect(() => collectPublish(distDir, publishDir)).toThrow(file)
  })
})

describe('findInlineScripts', () => {
  it('src の無い script タグだけを数え、コメント内は数えない', () => {
    expect(findInlineScripts('<script async src="/a.js"></script><!--[if lt IE 9]><script>x</script><![endif]-->')).toEqual([])
    expect(findInlineScripts('<script>x</script><script type="module">y</script>')).toEqual(['', ' type="module"'])
  })
})
