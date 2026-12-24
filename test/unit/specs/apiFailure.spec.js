import { createSSRApp } from 'vue'
import { renderToString } from '@vue/server-renderer'
import $ from 'jquery'
import Create from '@/components/Create'
import Show from '@/components/Show'
import Top from '@/components/Top'

// jquery は window が無いと読み込めないため、通信を差し替える
jest.mock('jquery', () => ({
  ajax: jest.fn(),
  param: (data) => data,
  map: (array, fn) => array.map(fn),
}))

const NETWORK_ERROR = { status: 0 }
const HTML_502 = { status: 502, responseText: '<html></html>' }
const CONFLICT = {
  status: 409,
  responseJSON: { message: 'サーバーの回答済み文言' },
}
const NOT_FOUND = { status: 404, responseJSON: {} }
const QUESTIONNAIRE = {
  question: '好きな色は',
  choices: [{ id: 'q-1', choice: '青', selected_number: 3 }],
}

const succeed = (data) => (options) => options.success(data)
const fail = (xhr) => (options) => options.error(xhr)

beforeEach(() => {
  $.ajax.mockReset()
  global.localStorage = {}
  global.document = {}
})

afterAll(() => {
  delete global.document
})

// コンポーネントの data と methods だけで、DOM なしに操作を再現する
function instance (component, extra) {
  const context = { ...extra }
  return Object.assign(
    context,
    component.data.call(context),
    component.methods
  )
}

// 操作後の状態をテンプレートに流し込んで描画する
function render (component, vm) {
  const state = Object.fromEntries(
    Object.keys(component.data.call(vm)).map((key) => [key, vm[key]])
  )
  return renderToString(
    createSSRApp({ ...component, data: () => state, created () {} })
  )
}

const flush = () => new Promise((resolve) => setImmediate(resolve))

describe.each([
  ['Top', Top],
  ['Create', Create],
])('%s の作成', (name, component) => {
  function form (valid = true) {
    return instance(component, {
      $refs: { form: { validate: () => Promise.resolve({ valid }) } },
      $router: { push: jest.fn() },
      separatedChoices: ['青'],
    })
  }

  async function submit (vm) {
    vm.regist()
    await flush()
  }

  it.each([
    ['通信断', NETWORK_ERROR, '通信できませんでした'],
    ['HTML の 502', HTML_502, 'サーバーで問題が発生しました'],
    ['message の無い 404', NOT_FOUND, 'アンケートの作成に失敗しました。'],
    ['message のある 409', CONFLICT, 'サーバーの回答済み文言'],
  ])('%s では文言を表示し、登録ボタンを戻す', async (_, xhr, expected) => {
    $.ajax.mockImplementation(fail(xhr))
    const vm = form()
    await submit(vm)

    expect(vm.message_classes).toBe('alert alert-danger')
    expect(vm.input_submit_disabled).toBe(false)
    expect(await render(component, vm)).toContain(expected)
  })

  it('送信中は登録ボタンが無効で、押し直しても 1 回しか送らない', async () => {
    const vm = form()
    vm.regist()
    vm.regist()
    await flush()

    expect($.ajax).toHaveBeenCalledTimes(1)
    expect(await render(component, vm)).toMatch(
      /<button[^>]*id="input-submit"[^>]*disabled/
    )
  })

  it('検証に失敗したら送らず、登録ボタンを戻す', async () => {
    const vm = form(false)
    await submit(vm)

    expect($.ajax).not.toHaveBeenCalled()
    expect(vm.input_submit_disabled).toBe(false)
  })

  it('成功したら完了の文言を表示し、ボタンは無効のままにする', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate'] })
    $.ajax.mockImplementation(succeed({ id: 'q', qcode: 'q' }))
    const vm = form()
    await submit(vm)
    jest.runAllTimers()
    jest.useRealTimers()

    expect(vm.message_classes).toBe('alert alert-success')
    expect(vm.input_submit_disabled).toBe(true)
    expect(vm.$router.push).toHaveBeenCalledWith({ path: '/show/q' })
  })
})

describe('Show の取得', () => {
  function open () {
    const app = createSSRApp(Show)
    app.config.globalProperties.$route = { params: { id: 'q' } }
    return renderToString(app)
  }

  it('成功したら質問と選択肢を表示する', async () => {
    $.ajax.mockImplementation(succeed(QUESTIONNAIRE))

    expect(await open()).toContain('好きな色は')
  })

  it.each([
    ['404', NOT_FOUND, 'アンケートが見つかりません'],
    ['HTML の 502', HTML_502, 'ページを再読み込みしてください'],
    ['通信断', NETWORK_ERROR, 'ページを再読み込みしてください'],
  ])('%s では理由を表示する', async (_, xhr, expected) => {
    $.ajax.mockImplementation(fail(xhr))
    const html = await open()

    expect(html).toContain(expected)
    expect(html).toContain('alert alert-danger')
  })

  it('回答済みなら投票ボタンを無効にする', async () => {
    global.localStorage.q = true
    $.ajax.mockImplementation(succeed(QUESTIONNAIRE))
    const html = await open()

    expect(html).toContain('ご協力ありがとうございました')
    expect(html).toMatch(/<button[^>]*disabled/)
  })
})

describe('Show の投票', () => {
  function show () {
    const vm = instance(Show, { $route: { params: { id: 'q' } } })
    vm.choices = QUESTIONNAIRE.choices
    return vm
  }

  // 投票 (PUT) と、その後の結果の取得 (GET) の応答を指定する
  function respond (put, get = succeed(QUESTIONNAIRE)) {
    $.ajax.mockImplementation((options) =>
      (options.type === 'PUT' ? put : get)(options)
    )
  }

  it.each([
    ['成功', succeed({}), 'ご協力ありがとうございました'],
    ['409', fail(CONFLICT), 'サーバーの回答済み文言'],
  ])('%s では回答済みにして結果を表示する', async (_, put, expected) => {
    respond(put)
    const vm = show()
    vm.click('q-1')
    const html = await render(Show, vm)

    expect(html).toContain(expected)
    expect(html).toContain('投票数 : 3 件')
    expect(html).toMatch(/<button[^>]*disabled/)
    expect(global.localStorage.q).toBe(true)
  })

  it.each([
    ['成功', succeed({}), 'ご協力ありがとうございました'],
    ['409', fail(CONFLICT), 'サーバーの回答済み文言'],
  ])(
    '%s の後に結果を取得できなくても、回答済みの案内を残す',
    (_, put, expected) => {
      respond(put, fail(HTML_502))
      const vm = show()
      vm.click('q-1')

      expect(vm.message).toContain(expected)
      expect(vm.message).toContain('読み込めませんでした')
      expect(vm.message).not.toContain('以下の通りです')
    }
  )

  it.each([
    ['HTML の 502', HTML_502, 'サーバーで問題が発生しました'],
    ['通信断', NETWORK_ERROR, '通信できませんでした'],
    ['404', NOT_FOUND, '回答の受付に失敗しました。'],
  ])('%s では理由を表示し、投票し直せる', async (_, xhr, expected) => {
    respond(fail(xhr))
    const vm = show()
    vm.click('q-1')
    const html = await render(Show, vm)

    expect(html).toContain(expected)
    expect(html).toContain('alert alert-danger')
    expect(html).not.toMatch(/<button[^>]*disabled/)
    expect(global.localStorage.q).toBeUndefined()
  })

  it('送信中は投票ボタンを無効にし、投票数は出さず、1 回しか送らない', async () => {
    const vm = show()
    vm.click('q-1')
    vm.click('q-1')
    const html = await render(Show, vm)

    expect($.ajax).toHaveBeenCalledTimes(1)
    expect(html).toMatch(/<button[^>]*disabled/)
    expect(html).not.toContain('投票数')
  })
})
