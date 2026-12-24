<template>
  <div class="container-fluid">
    <div class="row mt-5 mb-5">
      <div class="col d-flex justify-content-center">
        <h2>質問：{{ question }}</h2>
      </div>
    </div>

    <div class="row">
      <div class="col" v-if="message">
        <div id="message" v-bind:class="message_classes">
          {{ message }}
        </div>
      </div>
    </div>

    <div class="row mb-1" v-for="(it, index) in choices" :key="index">
      <div class="col-sm-8">
        <button class="btn btn-primary" style="width: 3em;" @click.self="click(it.id)" :disabled="choices_button_disabled || voting">{{ index+1 }}</button>
        <span>{{ it.choice }}</span>
      </div>
      <div class="col-sm-4">
        <div class="text-secondary font-weight-bold float-right" v-if="choices_button_disabled && it.selected_number">投票数 : {{it.selected_number}} 件</div>
      </div>

      <div class="col-sm-12">
        <hr class="my-4 bg-info">
      </div>
    </div>
  </div>
</template>

<script>
import { errorMessage } from '@/apiError'

const $ = require('jquery')

const THANKS = 'ご協力ありがとうございました。 m(_ _)m /'
const RESULT_NOTICE = '最新の投票結果は以下の通りです。'

export default {
  data () {
    return {
      qcode: this.$route.params.id,
      message: '',
      message_classes: '',
      question: '',
      choices: [],
      // 'apiUrl': '//localhost:8081',
      apiUrl: '',
      choices_button_disabled: false,
      // 投票の送信中。choices_button_disabled は投票数の表示条件も兼ねるため分ける
      voting: false
    }
  },
  created () {
    if (localStorage[this.qcode]) {
      this.choices_button_disabled = true
      this.message = `${THANKS} ${RESULT_NOTICE}`
      this.message_classes = 'alert alert-success'
    }
    this.refresh()
  },
  methods: {
    // votedNotice は投票の直後だけ渡し、結果の取得に失敗しても回答済みの案内を残す
    refresh: function (votedNotice) {
      const that = this
      const data = {
        qcode: that.qcode
      }

      if (votedNotice) {
        data['all'] = true
      }
      $.ajax({
        url: that.apiUrl + '/questionnaires.php',
        type: 'GET',
        dataType: 'json',
        data: $.param(data),
        success: function (data) {
          that.question = data.question
          that.choices = data.choices
          document.title = 'アンケート:' + that.question + ' - Golly'
        },
        error: function (xhr) {
          if (votedNotice) {
            that.message = `${votedNotice} 最新の投票結果を読み込めませんでした。ページを再読み込みしてください。`
            that.message_classes = 'alert alert-warning'
            return
          }
          that.message = xhr.status === 404
            ? 'アンケートが見つかりません。URL を確認してください。'
            : 'アンケートを読み込めませんでした。ページを再読み込みしてください。'
          that.message_classes = 'alert alert-danger'
        }
      })
    },
    click: function (id) {
      const that = this

      if (that.voting || that.choices_button_disabled) {
        return
      }
      that.voting = true

      // 回答済みとして記録し、結果の表示に切り替える
      const showResult = function (notice, classes, votedNotice) {
        that.voting = false
        that.choices_button_disabled = true
        that.message = notice
        that.message_classes = classes
        localStorage[that.qcode] = true
        that.refresh(votedNotice)
      }

      $.ajax({
        url: that.apiUrl + '/choices.php?id=' + id,
        type: 'PUT',
        dataType: 'json',
        success: function () {
          showResult(`${THANKS} ${RESULT_NOTICE}`, 'alert alert-success', THANKS)
        },
        error: function (xhr) {
          if (xhr.status === 409) {
            const reason = errorMessage(xhr, 'すでに回答済みです。')
            showResult(reason, 'alert alert-info', reason)
            return
          }
          that.voting = false
          that.message = errorMessage(xhr, '回答の受付に失敗しました。')
          that.message_classes = 'alert alert-danger'
        }
      })
    }
  }
}
</script>
