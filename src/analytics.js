// Google Analytics (gtag.js) と AdSense の初期化。外部スクリプトは index.html で読み込む。
// どちらもキューに積むだけなので、外部スクリプトの読み込みの前後どちらで実行してもよい。
// 本番の CSP は inline script を止めるため、index.html ではなくバンドルに含める。
export function initAnalytics (win, now) {
  win.dataLayer = win.dataLayer || []
  // gtag.js は配列ではなく arguments オブジェクトが積まれることを前提にする
  function gtag () {
    win.dataLayer.push(arguments)
  }
  gtag('js', now)
  gtag('config', 'UA-41583079-13')

  win.adsbygoogle = win.adsbygoogle || []
  win.adsbygoogle.push({
    google_ad_client: 'ca-pub-6278393724888948',
    enable_page_level_ads: true
  })
}
