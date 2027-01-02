'use strict'

// dist/ から本番で配信するファイルだけを publish/ に集める。
//
// 配信するもの (PUBLISH) と配信しないもの (EXCLUDE) の両方を列挙し、どちらにも当てはまらない
// ファイルがあれば失敗させる。EXCLUDE だけだと書き忘れたファイルが公開され、PUBLISH だけだと
// 必要なファイルが欠けたまま配信されるため。

const fs = require('fs')
const path = require('path')
const config = require('../config')

const PUBLISH = [
  /^index\.html$/,
  /^favicon\.ico$/,
  /^js\/[^/]+\.js$/,
  /^js\/[^/]+\.js\.LICENSE\.txt$/,
  /^css\/[^/]+\.css$/
]

const EXCLUDE = [
  // ソースマップ
  /\.map$/,
  // static/ にある PHP 版の API (参考実装) と Apache の設定
  /^[^/]+\.php$/,
  /^\.htaccess$/
]

const matches = (patterns, file) => patterns.some((pattern) => pattern.test(file))

function listFiles (dir) {
  return fs.readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => !entry.isDirectory())
    .map((entry) => path.relative(dir, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'))
    .sort()
}

// src 属性の無い script タグの属性を返す。
// コメント内の script タグ (IE8 向けの条件付きコメント) は実行されないため数えない。
// コメントと script タグを先頭から順に照合し、script タグの属性だけを取り出す。
function findInlineScripts (html) {
  return Array.from(
    html.matchAll(/<!--[\s\S]*?--!?>|<script\b([^>]*)>/gi),
    (match) => match[1]
  ).filter((attributes) => attributes !== undefined && !/\ssrc\s*=/i.test(attributes))
}

// 同じオリジンの JS や CSS のパスを、先頭の / を除いて返す
function findLocalReferences (html) {
  return Array.from(html.matchAll(/\s(?:src|href)=["']?\/(?!\/)([^"'\s>]+)/gi), (match) => match[1])
}

function collectPublish (distDir, publishDir) {
  const files = listFiles(distDir)
  const published = files.filter((file) => matches(PUBLISH, file) && !matches(EXCLUDE, file))

  const unknown = files.filter((file) => !matches(PUBLISH, file) && !matches(EXCLUDE, file))
  if (unknown.length > 0) {
    throw new Error(`配信するかどうかが決まっていないファイルがあります。build/collect-publish.js の PUBLISH か EXCLUDE に足してください: ${unknown.join(', ')}`)
  }
  if (!published.includes('index.html')) {
    throw new Error(`${distDir} に index.html がありません`)
  }

  const html = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8')
  if (findInlineScripts(html).length > 0) {
    throw new Error('index.html に inline script があります。本番の CSP が止めるため、src/ のバンドルに移してください')
  }
  const missing = findLocalReferences(html).filter((file) => !published.includes(file))
  if (missing.length > 0) {
    throw new Error(`index.html が参照するファイルが配信対象にありません: ${missing.join(', ')}`)
  }

  fs.rmSync(publishDir, { recursive: true, force: true })
  for (const file of published) {
    const destination = path.join(publishDir, file)
    fs.mkdirSync(path.dirname(destination), { recursive: true })
    fs.copyFileSync(path.join(distDir, file), destination)
  }
  return published
}

module.exports = { collectPublish, findInlineScripts }

if (require.main === module) {
  const published = collectPublish(config.build.assetsRoot, path.resolve(__dirname, '../publish'))
  console.log(published.join('\n'))
}
