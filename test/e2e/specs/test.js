// For authoring Nightwatch tests, see
// https://nightwatchjs.org/guide

module.exports = {
  'default e2e tests': function (browser) {
    // automatically uses dev Server port from /config.index.js
    // default: http://localhost:8080
    // see nightwatch.conf.js
    const devServer = browser.globals.devServerURL

    browser
      .url(devServer)
      .waitForElementVisible('#app h2', 5000)
      .assert.textContains('#app h2', 'ようこそ Golly へ！')
      .assert.elementPresent('#input-submit')
      .assert.elementCount('input[placeholder="回答の選択肢"]', 1)
      .end()
  }
}
