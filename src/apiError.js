/**
 * API の失敗応答から、利用者に見せる文言を決める。
 * 通信断や HTML を返す 5xx では responseJSON が無いので、状態から文言を選ぶ。
 */
export function errorMessage (xhr, fallback) {
  const message = xhr.responseJSON?.message
  if (message) {
    return message
  }
  if (xhr.status === 0) {
    return '通信できませんでした。接続を確認して、もう一度お試しください。'
  }
  if (xhr.status >= 500) {
    return 'サーバーで問題が発生しました。時間をおいてもう一度お試しください。'
  }
  return fallback
}
