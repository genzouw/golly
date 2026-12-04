require('@babel/register')
const path = require('path')
const config = require('../../config')

// GitHub-hosted runner は、同梱の Chrome と版の合う ChromeDriver の場所を CHROMEWEBDRIVER で示す。
// 手元では chromedriver パッケージの本体を使う。
const chromedriverPath = process.env.CHROMEWEBDRIVER
  ? path.join(process.env.CHROMEWEBDRIVER, 'chromedriver')
  : require('chromedriver').path

// https://nightwatchjs.org/guide/reference/settings.html
module.exports = {
  src_folders: ['test/e2e/specs'],
  output_folder: 'test/e2e/reports',
  custom_assertions_path: ['test/e2e/custom-assertions'],

  webdriver: {
    start_process: true,
    server_path: chromedriverPath,
    log_path: 'test/e2e/reports'
  },

  test_settings: {
    default: {
      silent: true,
      globals: {
        devServerURL:
          'http://localhost:' + (process.env.PORT || config.dev.port)
      }
    },

    chrome: {
      desiredCapabilities: {
        browserName: 'chrome',
        'goog:chromeOptions': {
          args: [
            '--headless=new',
            // index.html が読む CDN・解析・広告へ接続せず、テストの結果を外部サービスに依存させない
            '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'
          ]
        }
      }
    }
  }
}
