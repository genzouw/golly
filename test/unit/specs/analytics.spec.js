import fs from 'fs'
import path from 'path'
import { initAnalytics } from '@/analytics'

const adsConfig = {
  google_ad_client: 'ca-pub-6278393724888948',
  enable_page_level_ads: true
}

describe('initAnalytics', () => {
  const now = new Date('2026-01-02T03:04:05Z')

  it('gtag の命令を arguments オブジェクトとして dataLayer に積み、AdSense の設定を積む', () => {
    const win = {}

    initAnalytics(win, now)

    expect(win.dataLayer.map((args) => Object.prototype.toString.call(args)))
      .toEqual(['[object Arguments]', '[object Arguments]'])
    expect(win.dataLayer.map((args) => Array.from(args)))
      .toEqual([['js', now], ['config', 'UA-41583079-13']])
    expect(win.adsbygoogle).toEqual([adsConfig])
  })

  it('外部スクリプトが先に用意したキューを置き換えない', () => {
    const win = { dataLayer: ['既存'], adsbygoogle: ['既存'] }

    initAnalytics(win, now)

    expect(win.dataLayer).toHaveLength(3)
    expect(win.dataLayer[0]).toBe('既存')
    expect(win.adsbygoogle).toEqual(['既存', adsConfig])
  })
})

describe('index.html', () => {
  it('本番の CSP が止める inline script を含まない', () => {
    const html = fs.readFileSync(path.resolve(__dirname, '../../../index.html'), 'utf8')
    // コメント内の script タグ (IE8 向けの条件付きコメント) は実行されないため数えない。
    // コメントと script タグを先頭から順に照合し、script タグの属性だけを取り出す
    const scripts = Array.from(
      html.matchAll(/<!--[\s\S]*?--!?>|<script\b([^>]*)>/gi),
      (match) => match[1]
    ).filter((attributes) => attributes !== undefined)

    expect(scripts.length).toBeGreaterThan(0)
    expect(scripts.filter((attributes) => !/\ssrc\s*=/i.test(attributes))).toEqual([])
  })
})
