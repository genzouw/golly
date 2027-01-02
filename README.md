# golly

> A Vue.js project

## Build Setup

``` bash
# install dependencies
npm install

# serve with hot reload at localhost:8080
npm run dev

# build for production with minification
npm run build

# build for production and view the bundle analyzer report
npm run build --report

# run unit tests
npm run unit

# run e2e tests (Google Chrome が必要。npm ci --ignore-scripts の後は npm rebuild chromedriver で ChromeDriver を取得する)
npm run e2e

# run all tests
npm test
```

## API

本番の API (`/questionnaires.php`・`/choices.php`) の実装は別のリポジトリにあり、このリポジトリからは配信していない。
`npm run dev` と `npm run e2e` は、本番と同じ応答を返すモック (`build/mock-api.js`) を開発サーバーに組み込む。
手元でアンケートの作成から投票まで確かめるときは、次の手順を使う。

1. `npm install`
2. `npm run dev` を実行し、<http://localhost:8080> を開く
3. 質問と選択肢を入力して「登録」を押し、遷移先の回答画面で番号のボタンを押す

モックのデータはメモリ上にだけあり、開発サーバーを止めると消える。同じブラウザからの 2 回目の投票は、重複として 409 になる。

### 本番の API の契約

`static/*.php` は本番では使っていない参考実装で、応答の契約が本番と違う。

| 操作 | 本番の API (モックも同じ) | PHP 版 (`static/*.php`) |
| :-- | :-- | :-- |
| 存在しない qcode の取得 | 404 と `{}` | 200 と `[]` |
| 作成の応答の `id` | qcode と同じ値 | 連番 |
| 重複と判定した投票 | 409 と理由 | 判定せず加算する |
| 存在しない選択肢への投票 | 404 | 200 と `[]` |
| 入力の上限 (質問 200 文字・選択肢 20 個・選択肢 1 件 100 文字) | 超えると 400 | 無し |

本番は、同じアンケートへの投票が同時に競合すると 503 を返すことがある。モックはこの 503 を再現しない。
本番の契約が変わったときは、`build/mock-api.js` とこの表も直す。

## デプロイ

`main` に push すると、`.github/workflows/deploy.yml` が画面側のファイルを本番 (<https://golly.genzouw.com>) へ配信する。
本番の API は、このワークフローの対象ではない。

1. `npm run build` で `dist/` を作る
2. `npm run build:publish` で、配信するファイルだけを `publish/` に集める
3. `publish/` を S3 に同期し、CloudFront のキャッシュを無効化する
4. 本番の `index.html` がビルドしたものと一致し、参照先の JS と CSS を取得できることを確かめる

### 配信するファイルの種類を増やす

`dist/` に画像などの新しい種類のファイルが入ると、`npm run build:publish` が失敗する。
`build/collect-publish.js` の `PUBLISH` (配信する) か `EXCLUDE` (配信しない) に、そのファイルを足す。

### 本番を前の状態に戻す

原因の PR を revert し、`main` にマージする。
以前の JS と CSS は、古い `index.html` を表示中の利用者が読み込めるように S3 に残している。

## Docker Compose

PHP 版の API (参考実装) を動かす構成。本番の API とは応答が違うため、本番の挙動の確認には使わない。
PHP 版は作成の応答の `id` が連番のため、`/create` の画面で作成すると遷移先が空のページになる。

``` bash
docker compose up --build
```

db は `mysql:8.4` を使う。MySQL 5.7 で作成した `dbdata` ボリュームは 8.4 が読めず、db が起動しない
（5.7 から 8.4 へ直接アップグレードできないため）。`ddl.sql` は db の初回起動時（ボリュームが空のとき）に自動で流れるため、
作り直せる開発用データである。5.7 時代のボリュームが残っている環境では次で捨ててから起動する。残したいデータがある場合は、
先に 8.0 を経由してダンプ・リストアする。

``` bash
docker compose down -v
```

For a detailed explanation on how things work, check out the [guide](http://vuejs-templates.github.io/webpack/) and [docs for vue-loader](http://vuejs.github.io/vue-loader).
