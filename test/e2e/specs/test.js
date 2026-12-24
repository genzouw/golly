// For authoring Nightwatch tests, see
// https://nightwatchjs.org/guide

module.exports = {
  アンケートの作成から投票まで: function (browser) {
    // automatically uses dev Server port from /config.index.js
    // default: http://localhost:8080
    // see nightwatch.conf.js
    const devServer = browser.globals.devServerURL

    browser
      .url(devServer)
      .waitForElementVisible('#app h2', 5000)
      .assert.textContains('#app h2', 'ようこそ Golly へ！')
      // 外部スクリプトは読み込まないため、dataLayer の config はバンドルの初期化で積まれたもの
      .execute(function () {
        return (window.dataLayer || []).some(function (args) { return args[0] === 'config' })
      }, [], function (result) {
        browser.assert.strictEqual(result.value, true)
      })
      .assert.elementPresent('#input-submit')
      .assert.elementCount('input[placeholder="回答の選択肢"]', 1)
      .setValue('#question', '好きな色は')
      .setValue('input[name="choice0"]', '青')
      .click('#input-submit')
      // 作成の 3 秒後に回答画面へ遷移する
      .waitForElementVisible('#app .col-sm-8 button', 10000)
      .assert.textContains('#app h2', '好きな色は')
      .assert.textContains('#app .col-sm-8', '青')
      .click('#app .col-sm-8 button')
      .waitForElementVisible('#app .col-sm-4 .text-secondary', 5000)
      .assert.textContains('#app .col-sm-4 .text-secondary', '投票数 : 1 件')
      .end()
  }
}
