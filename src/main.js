import { createApp } from 'vue'
import { configure } from 'vee-validate'
import { initAnalytics } from './analytics'
import App from './App'
import router from './router'

// vee-validate 2 と同じく入力のたびに検証する（4 の既定は change / blur 時のみ）
configure({ validateOnInput: true })

createApp(App).use(router).mount('#app')

// 外部スクリプト側の例外で画面の表示が止まらないように、mount の後で呼ぶ
initAnalytics(window, new Date())
