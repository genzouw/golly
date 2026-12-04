// 1. start the dev server using production config
process.env.NODE_ENV = 'testing'

const webpack = require('webpack')
const DevServer = require('webpack-dev-server')

const webpackConfig = require('../../build/webpack.prod.conf')
const devConfigPromise = require('../../build/webpack.dev.conf')

let server

devConfigPromise
  .then(devConfig => {
    const devServerOptions = devConfig.devServer
    const compiler = webpack(webpackConfig)
    server = new DevServer(devServerOptions, compiler)
    return server.start()
  })
  .then(() => {
    // 2. run the nightwatch test suite against it
    // to run in additional browsers:
    //    1. add an entry (with its webdriver settings) in test/e2e/nightwatch.conf.js under "test_settings"
    //    2. override the environment flag, for example: `npm run e2e -- --env <name>`
    // For more information on Nightwatch's config file, see
    // http://nightwatchjs.org/guide#settings-file
    let opts = process.argv.slice(2)
    if (opts.indexOf('--config') === -1) {
      opts = opts.concat(['--config', 'test/e2e/nightwatch.conf.js'])
    }
    if (opts.indexOf('--env') === -1) {
      opts = opts.concat(['--env', 'chrome'])
    }

    const { spawn } = require('cross-spawn')
    const runner = spawn('./node_modules/.bin/nightwatch', opts, { stdio: 'inherit' })

    // server.stop() の成否にかかわらず終了させ、nightwatch の終了コードを失わないようにする
    // code はシグナルで終了した場合に null になり、process.exit(null) は 0 扱いになるため 1 に倒す
    runner.on('exit', function (code) {
      const done = () => process.exit(code === null ? 1 : code)
      server.stop().then(done, done)
    })

    runner.on('error', function (err) {
      const fail = () => {
        console.error(err)
        process.exit(1)
      }
      server.stop().then(fail, fail)
    })
  })
