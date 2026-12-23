'use strict'
const utils = require('./utils')
const webpack = require('webpack')
const config = require('../config')
const { merge } = require('webpack-merge')
const path = require('path')
const baseWebpackConfig = require('./webpack.base.conf')
const CopyWebpackPlugin = require('copy-webpack-plugin')
const HtmlWebpackPlugin = require('html-webpack-plugin')
const FriendlyErrorsPlugin = require('friendly-errors-webpack-plugin')
const portfinder = require('portfinder')
const { createMockApi } = require('./mock-api')

const HOST = process.env.HOST
const PORT = process.env.PORT && Number(process.env.PORT)

// webpack-dev-server 5 以降の proxy は配列形式のみ。config.dev.proxyTable (オブジェクト形式) を変換する
const proxy = Object.entries(config.dev.proxyTable).map(([context, options]) => ({
  context: [context],
  ...(typeof options === 'string' ? { target: options } : options),
}))

const devWebpackConfig = merge(baseWebpackConfig, {
  mode: 'development',
  module: {
    rules: utils.styleLoaders({ sourceMap: config.dev.cssSourceMap, usePostCSS: true })
  },
  // eval-cheap-module-source-map is faster for development
  devtool: config.dev.devtool,

  // these devServer options should be customized in /config/index.js
  devServer: {
    client: {
      logging: 'warn',
      overlay: config.dev.errorOverlay
        ? { warnings: false, errors: true }
        : false,
    },
    historyApiFallback: {
      rewrites: [
        { from: /.*/, to: path.posix.join(config.dev.assetsPublicPath, 'index.html') },
      ],
    },
    hot: true,
    static: false, // since we use CopyWebpackPlugin.
    compress: true,
    host: HOST || config.dev.host,
    port: PORT || config.dev.port,
    open: config.dev.autoOpenBrowser,
    devMiddleware: {
      publicPath: config.dev.assetsPublicPath,
      stats: 'none', // necessary for FriendlyErrorsPlugin
    },
    proxy,
    // 本番の API は別のリポジトリにあるため、開発サーバーと e2e ではモックが応答する。
    // Host と Cross-Origin の検査の直後に入れる。検査より前だと検査を通らずにモックが応答し、
    // 末尾だと historyApiFallback などが先に応答する
    setupMiddlewares: (middlewares) => {
      const index = middlewares.findIndex((m) => m.name === 'cross-origin-header-check')
      if (index < 0) throw new Error('cross-origin-header-check が見つかりません')
      middlewares.splice(index + 1, 0, { name: 'golly-mock-api', middleware: createMockApi() })
      return middlewares
    },
  },
  watchOptions: {
    poll: config.dev.poll,
  },
  plugins: [
    new webpack.DefinePlugin({
      'process.env': require('../config/dev.env')
    }),
    // https://github.com/ampedandwired/html-webpack-plugin
    new HtmlWebpackPlugin({
      filename: 'index.html',
      template: 'index.html',
      inject: true
    }),
    // copy custom static assets
    new CopyWebpackPlugin({
      patterns: [
        {
          from: path.resolve(__dirname, '../static'),
          to: config.dev.assetsSubDirectory,
          globOptions: { ignore: ['**/.*'] }
        }
      ]
    })
  ]
})

module.exports = new Promise((resolve, reject) => {
  portfinder.basePort = process.env.PORT || config.dev.port
  portfinder.getPort((err, port) => {
    if (err) {
      reject(err)
    } else {
      // publish the new Port, necessary for e2e tests
      process.env.PORT = port
      // add port to devServer config
      devWebpackConfig.devServer.port = port

      // Add FriendlyErrorsPlugin
      devWebpackConfig.plugins.push(new FriendlyErrorsPlugin({
        compilationSuccessInfo: {
          messages: [`Your application is running here: http://${devWebpackConfig.devServer.host}:${port}`],
        },
        onErrors: config.dev.notifyOnErrors
        ? utils.createNotifierCallback()
        : undefined
      }))

      resolve(devWebpackConfig)
    }
  })
})
