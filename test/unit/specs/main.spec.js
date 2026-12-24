import { initAnalytics } from '@/analytics'

const mockMount = jest.fn()

jest.mock('vue', () => ({ createApp: () => ({ use: () => ({ mount: mockMount }) }) }))
jest.mock('vee-validate', () => ({ configure: jest.fn() }))
jest.mock('@/App', () => ({}))
jest.mock('@/router', () => ({}))
jest.mock('@/analytics', () => ({ initAnalytics: jest.fn() }))

describe('main.js', () => {
  it('計測・広告の初期化の例外で画面の表示が止まらないように、mount の後で初期化する', () => {
    global.window = {}

    require('@/main')

    expect(mockMount.mock.invocationCallOrder[0])
      .toBeLessThan(initAnalytics.mock.invocationCallOrder[0])
    delete global.window
  })
})
