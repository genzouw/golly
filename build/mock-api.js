'use strict';
// 開発サーバーと e2e で使う、本番 API (/questionnaires.php・/choices.php) のモック。
// 本番の実装は別のリポジトリにあるため、応答の契約 (README の「API」) をここに写している。
// データはメモリ上にだけ持ち、サーバーを止めると消える。
const crypto = require('crypto');

const MAX_QUESTION_LEN = 200;
const MAX_CHOICE_LEN = 100;
const MAX_CHOICES = 20;
const VOTER_UA_LEN = 60;

const reply = (status, body) => ({ status, body });

function parseBody(raw, contentType) {
  if (contentType.includes('application/json')) {
    const parsed = JSON.parse(raw || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  }
  const params = new URLSearchParams(raw);
  return {
    question: params.get('question'),
    // jQuery は配列を choices[] という名前で送る
    choices: params.has('choices[]')
      ? params.getAll('choices[]')
      : params.getAll('choices'),
  };
}

function createQuestionnaire(store, body) {
  const question =
    typeof body.question === 'string' ? body.question.trim() : '';
  const rawChoices = Array.isArray(body.choices) ? body.choices : [];
  if (!rawChoices.every((c) => typeof c === 'string' || Number.isFinite(c))) {
    return reply(400, { message: '選択肢の指定が不正です。' });
  }
  const choices = rawChoices.map((c) => String(c).trim()).filter(Boolean);

  if (!question || choices.length === 0) {
    return reply(400, { message: '必須項目が未入力です。' });
  }
  if (question.length > MAX_QUESTION_LEN) {
    return reply(400, {
      message: `質問は ${MAX_QUESTION_LEN} 文字以内で入力してください。`,
    });
  }
  if (choices.length > MAX_CHOICES) {
    return reply(400, {
      message: `選択肢は ${MAX_CHOICES} 個以内で入力してください。`,
    });
  }
  if (choices.some((c) => c.length > MAX_CHOICE_LEN)) {
    return reply(400, {
      message: `選択肢は ${MAX_CHOICE_LEN} 文字以内で入力してください。`,
    });
  }

  const qcode = crypto.randomBytes(16).toString('hex');
  const questionnaire = {
    id: qcode,
    qcode,
    question,
    // 投票は選択肢の ID だけを送るため、ID に qcode を含める
    choices: choices.map((choice, i) => ({
      id: `${qcode}-${i + 1}`,
      choice,
      selected_number: 0,
    })),
  };
  store.questionnaires.set(qcode, questionnaire);
  return reply(200, questionnaire);
}

function getQuestionnaire(store, qcode) {
  if (!qcode) return reply(400, { message: 'qcode が指定されていません。' });
  const questionnaire = store.questionnaires.get(qcode);
  return questionnaire ? reply(200, questionnaire) : reply(404, {});
}

function vote(store, choiceId, voter) {
  if (!choiceId) return reply(400, { message: 'パラメータが不足しています。' });
  const separator = choiceId.lastIndexOf('-');
  if (separator <= 0)
    return reply(400, { message: '選択肢の指定が不正です。' });

  const qcode = choiceId.slice(0, separator);
  const questionnaire = store.questionnaires.get(qcode);
  if (!questionnaire) return reply(404, {});
  const choice = questionnaire.choices.find((c) => c.id === choiceId);
  if (!choice) return reply(404, { message: '選択肢が見つかりません。' });

  // 重複はアンケート単位で判定する (別の選択肢への 2 回目も重複)
  const voteKey = `${qcode}|${voter}`;
  if (store.votes.has(voteKey))
    return reply(409, { message: 'すでに回答済みです。' });
  store.votes.add(voteKey);
  choice.selected_number += 1;
  return reply(200, choice);
}

function route(store, req, url, raw) {
  const query = url.searchParams;
  if (url.pathname === '/questionnaires.php') {
    if (req.method === 'GET') {
      return getQuestionnaire(store, query.get('qcode') || query.get('id'));
    }
    if (req.method === 'POST') {
      let body;
      try {
        body = parseBody(raw, req.headers['content-type'] || '');
      } catch (e) {
        if (!(e instanceof SyntaxError)) throw e;
        return reply(400, { message: 'リクエストボディの形式が不正です。' });
      }
      return createQuestionnaire(store, body);
    }
  }
  if (url.pathname === '/choices.php' && req.method === 'PUT') {
    // 本番に合わせ、User-Agent は先頭の一部だけで投票者を見分ける
    const userAgent = (req.headers['user-agent'] || '').slice(0, VOTER_UA_LEN);
    const voter = `${req.socket.remoteAddress}|${userAgent}`;
    return vote(store, query.get('id'), voter);
  }
  return reply(404, { message: 'not found' });
}

const API_PATHS = ['/questionnaires.php', '/choices.php'];

/** 呼び出しごとに空のデータを持つ、connect 形式のミドルウェアを返す。 */
function createMockApi() {
  const store = { questionnaires: new Map(), votes: new Set() };

  return function mockApi(req, res, next) {
    const url = new URL(req.url, 'http://localhost');
    if (!API_PATHS.includes(url.pathname)) return next();

    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      let result;
      try {
        result = route(store, req, url, Buffer.concat(chunks).toString('utf8'));
      } catch (e) {
        console.error(e);
        result = reply(500, { message: 'サーバー側で問題が発生しました。' });
      }
      res.statusCode = result.status;
      res.setHeader('content-type', 'application/json;charset=UTF-8');
      res.setHeader('cache-control', 'no-store');
      res.end(JSON.stringify(result.body));
    });
  };
}

module.exports = { createMockApi };
