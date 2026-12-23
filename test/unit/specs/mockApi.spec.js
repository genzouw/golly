import http from 'http'
import { createMockApi } from '../../../build/mock-api'

let server
let origin

beforeEach((done) => {
  const mockApi = createMockApi()
  server = http.createServer((req, res) => mockApi(req, res, () => {
    res.statusCode = 299
    res.end()
  }))
  server.listen(0, '127.0.0.1', () => {
    origin = `http://127.0.0.1:${server.address().port}`
    done()
  })
})

afterEach((done) => {
  server.closeAllConnections()
  server.close(done)
})

async function request (path, options) {
  const res = await fetch(origin + path, options)
  return { status: res.status, body: await res.json() }
}

// フロントエンド (jQuery) と同じ urlencoded の形式で送る
function create (question, choices) {
  const body = new URLSearchParams([['question', question], ...choices.map((c) => ['choices[]', c])])
  return request('/questionnaires.php', { method: 'POST', body })
}

const vote = (id, userAgent = 'a') =>
  request(`/choices.php?id=${id}`, { method: 'PUT', headers: { 'user-agent': userAgent } })

test('作成の応答の id は qcode と同じで、qcode でも id でも取得できる', async () => {
  const { status, body } = await create('好きな色は', ['青', '赤'])
  expect(status).toBe(200)
  expect(body.id).toBe(body.qcode)
  expect(body.choices).toEqual([
    { id: `${body.qcode}-1`, choice: '青', selected_number: 0 },
    { id: `${body.qcode}-2`, choice: '赤', selected_number: 0 }
  ])
  expect(await request(`/questionnaires.php?qcode=${body.qcode}`)).toEqual({ status: 200, body })
  expect(await request(`/questionnaires.php?id=${body.qcode}`)).toEqual({ status: 200, body })
})

test('存在しない qcode の取得は 404 と {}', async () => {
  expect(await request('/questionnaires.php?qcode=none')).toEqual({ status: 404, body: {} })
})

test('重複した投票は、別の選択肢でも 409 と理由を返して加算しない', async () => {
  const { body } = await create('好きな色は', ['青', '赤'])
  expect(await vote(`${body.qcode}-1`)).toEqual({
    status: 200,
    body: { id: `${body.qcode}-1`, choice: '青', selected_number: 1 }
  })
  expect(await vote(`${body.qcode}-2`)).toEqual({ status: 409, body: { message: 'すでに回答済みです。' } })
  // 別の投票者は加算できる
  expect((await vote(`${body.qcode}-1`, 'b')).body.selected_number).toBe(2)
  const { choices } = (await request(`/questionnaires.php?qcode=${body.qcode}`)).body
  expect(choices.map((c) => c.selected_number)).toEqual([2, 0])
})

test('重複の判定は User-Agent の先頭 60 文字だけを見る', async () => {
  const { body } = await create('好きな色は', ['青'])
  const id = `${body.qcode}-1`
  const head = 'x'.repeat(59)
  expect((await vote(id, `${head}y-1`)).status).toBe(200)
  // 61 文字目以降だけの違いは重複
  expect((await vote(id, `${head}y-2`)).status).toBe(409)
  // 60 文字目の違いは別の投票者
  expect((await vote(id, `${head}z-1`)).status).toBe(200)
})

test('存在しない選択肢への投票は 404 で、その後の投票を妨げない', async () => {
  const { body } = await create('好きな色は', ['青'])
  expect((await vote(`${body.qcode}-9`)).status).toBe(404)
  expect((await vote('none-1')).status).toBe(404)
  expect((await vote(`${body.qcode}-1`)).status).toBe(200)
})

test.each([
  ['質問', 'あ'.repeat(200), ['青'], 200],
  ['質問', 'あ'.repeat(201), ['青'], 400],
  ['選択肢の数', '質問', Array(20).fill('青'), 200],
  ['選択肢の数', '質問', Array(21).fill('青'), 400],
  ['選択肢の長さ', '質問', ['あ'.repeat(100)], 200],
  ['選択肢の長さ', '質問', ['あ'.repeat(101)], 400],
  ['空の質問', ' ', ['青'], 400],
  ['空の選択肢', '質問', [' '], 400]
])('入力の上限と必須項目: %s', async (_, question, choices, status) => {
  expect((await create(question, choices)).status).toBe(status)
})

test.each(['{', '{"question":"質問","choices":[{}]}', 'null'])('不正な JSON は 400: %s', async (body) => {
  const res = await request('/questionnaires.php', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body
  })
  expect(res.status).toBe(400)
})

test('API 以外のパスは次のミドルウェアに渡す', async () => {
  expect((await fetch(`${origin}/static/questionnaires.php`)).status).toBe(299)
})
