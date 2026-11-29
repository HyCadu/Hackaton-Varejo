import { afterEach, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import type { Server } from 'node:http'
import { audioFilename, createApp } from '../server/app'
import { Store } from '../server/store'
import { buildEvaluation, validateReply } from '../server/provider'
import type { AIProvider, Rubric } from '../server/provider'
import type { ManagerOverview, TrainingSession } from '../shared/domain'
import { competencies, evaluationSchema, missionIds, participantTurns } from '../shared/domain'
import { newId } from '../shared/id'
import { missions } from '../shared/missions'
import { examineAnswer } from '../shared/safety'
import { advanceSession, closeSession, createSession, demoEvaluation, demoReply } from '../shared/SimulationEngine'

const business = { id: 'teste', name: 'Farmácia teste', segment: 'farmácia' } as const
const accepted = [
  'Boa tarde! Entendo que você quer essa marca e apresentação.',
  'Essa apresentação está em falta hoje.',
  'Posso verificar o estoque de outra unidade e conferir a disponibilidade antes de você sair.',
]
const goodRubric = Object.fromEntries(competencies.map(({ id, max }) => [id, {
  score: max - 2, justification: 'A resposta demonstrou um próximo passo para a cliente.', evidenceTurn: 1,
}])) as Rubric
let store: Store
let server: Server
let base: string
let directory: string
let filename: string
let respond: AIProvider['respond']
let evaluate: AIProvider['evaluate']
let calls: number

beforeEach(async () => {
  directory = mkdtempSync(join(tmpdir(), 'atendelab-tests-'))
  filename = join(directory, 'test.sqlite')
  store = new Store(filename)
  calls = 0
  respond = async session => {
    calls++
    return { speech: 'Você consegue confirmar isso para mim?', emotion: 'happy', objectiveMet: participantTurns(session).length >= 3 }
  }
  evaluate = async () => goodRubric
  const app = createApp({
    business, store,
    provider: {
      transcribe: async (_audio, name) => { assert.equal(name, 'resposta.webm'); return accepted[0] },
      respond: session => respond(session), evaluate: session => evaluate(session),
    },
    managerKey: 'manager-test', trainingKey: 'training-test',
  })
  await new Promise<void>((resolve, reject) => { server = app.listen(0, '127.0.0.1', error => error ? reject(error) : resolve()) })
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Servidor de teste incompatível')
  base = `http://127.0.0.1:${address.port}/api`
})
afterEach(async () => {
  await new Promise<void>(resolve => server.close(() => resolve()))
  store.close()
  rmSync(directory, { recursive: true })
})

const request = (path: string, secret?: string, body?: unknown, method?: string) => fetch(base + path, {
  method: method || (body ? 'POST' : 'GET'),
  headers: {
    ...(secret ? { Authorization: `Bearer ${secret}` } : {}),
    ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
  },
  body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
})

async function start() {
  const response = await request('/simulation/start', 'training-test', { missionId: 'produto' })
  assert.equal(response.status, 201)
  return await response.json() as { session: TrainingSession; secret: string }
}

function answer(session: TrainingSession, secret: string, text: string) {
  return request('/simulation/respond', secret, { sessionId: session.id, revision: session.revision, text })
}

test('seleciona as três missões e completa um treino demo com evidências reais', async () => {
  const examples = {
    produto: accepted,
    especialista: ['Entendo sua dúvida sobre os dois remédios.', 'A avaliação precisa ser feita pelo farmacêutico responsável.', 'Posso chamar o farmacêutico para conversar com você.'],
    pressao: ['Desculpe pela espera, entendo o transtorno.', 'Vou verificar a fila agora.', 'Ainda não tenho previsão, mas volto para atualizar você.'],
  }
  for (const id of missionIds) {
    let session = createSession(id, 'demo', 'demo')
    assert.equal(session.turns[0].text, missions[id].opening)
    for (const text of examples[id]) session = await advanceSession(session, text, demoReply)
    assert.equal(session.status, 'ended')
    assert.equal(session.reason, 'objective')
    const evaluation = demoEvaluation(session)
    assert.equal(evaluation.scoreTotal, 100)
    assert.equal(evaluation.evaluationStatus, 'demonstrative')
    assert.ok(evaluation.evidence.every(text => examples[id].includes(text)))
  }
})

test('valida credenciais, inicializa, transcreve áudio, mantém turnos e persiste a nota calculada', async () => {
  assert.equal((await request('/simulation/start', 'errado', { missionId: 'produto' })).status, 401)
  assert.equal((await request('/simulation/start', 'training-test', { missionId: 'inválida' })).status, 400)
  const { session: initial, secret } = await start()
  assert.equal((await request(`/simulation/${initial.id}`, 'errado')).status, 404)
  assert.equal(initial.status, 'active')

  const form = new FormData()
  form.set('sessionId', initial.id)
  const bytes = new Uint8Array(300)
  bytes.set([0x1a, 0x45, 0xdf, 0xa3])
  form.set('audio', new Blob([bytes], { type: 'audio/webm' }), 'recording.webm')
  const transcript = await request('/simulation/transcribe', secret, form)
  assert.equal(transcript.status, 200)
  assert.equal((await transcript.json()).transcript, accepted[0])

  let session = initial
  for (const item of accepted) {
    const reply = await answer(session, secret, item)
    assert.equal(reply.status, 200)
    const processed: TrainingSession = await reply.json()
    const retry = await answer(session, secret, item)
    assert.equal((await retry.json()).revision, processed.revision)
    session = processed
  }
  assert.equal(calls, 3)
  assert.equal(session.reason, 'objective')
  assert.equal(session.turns.length, 7)
  assert.equal((await (await request(`/simulation/${initial.id}`, secret)).json()).revision, session.revision)
  const finish = await request('/simulation/finish', secret, { sessionId: initial.id })
  assert.equal(finish.status, 200)
  session = await finish.json()
  assert.equal(session.evaluation?.scoreTotal, 90)
  assert.equal(session.evaluation?.evidence[0], accepted[0])

  assert.equal((await request('/manager/overview', 'training-test')).status, 401)
  const dashboard: ManagerOverview = await (await request('/manager/overview', 'manager-test')).json()
  assert.equal(dashboard.sessions.length, 1)
  assert.equal(dashboard.sessions[0].score, 90)
  const reopened = new Store(filename)
  assert.equal(reopened.sessions(business)[0].score, 90)
  assert.equal(reopened.session('outra-farmacia', initial.id), undefined)
  reopened.close()
})

test('rejeita gravação ausente, vazia, grande e formato incompatível', async () => {
  const { session, secret } = await start()
  const form = new FormData()
  form.set('sessionId', session.id)
  const send = () => request('/simulation/transcribe', secret, form)
  assert.equal((await send()).status, 400)
  form.set('audio', new Blob([new Uint8Array(1024)]), 'empty')
  assert.equal((await send()).status, 400)
  form.set('audio', new Blob(['x'.repeat(200)]), 'wrong')
  assert.equal((await send()).status, 415)
  form.set('audio', new Blob([new Uint8Array(3 * 1024 * 1024 + 1)]), 'big')
  assert.equal((await send()).status, 413)
  assert.equal(audioFilename(Buffer.concat([Buffer.from('OggS'), Buffer.alloc(200)])), 'resposta.ogg')
})

test('recupera a sessão após latência e falha do provedor sem duplicar turnos', async () => {
  const { session, secret } = await start()
  const originalResponder = respond
  let ready: () => void
  const processing = new Promise<void>(resolve => { ready = resolve })
  let release: () => void
  const hold = new Promise<void>(resolve => { release = resolve })
  respond = async () => { ready(); await hold; throw new Error('Groq indisponível') }
  const first = answer(session, secret, accepted[0])
  await processing
  assert.equal((await answer(session, secret, accepted[0])).status, 409)
  release!()
  assert.equal((await first).status, 502)
  const resumed = await (await request(`/simulation/${session.id}`, secret)).json() as TrainingSession
  assert.equal(resumed.turns.length, 1)
  respond = originalResponder
  assert.equal((await answer(resumed, secret, accepted[0])).status, 200)
  evaluate = async () => ({ broken: true }) as unknown as Rubric
  assert.equal((await request('/simulation/finish', secret, { sessionId: session.id })).status, 502)
  assert.equal(store.sessions(business).length, 0)
  evaluate = async () => goodRubric
  assert.equal((await request('/simulation/finish', secret, { sessionId: session.id })).status, 200)
  assert.equal(store.sessions(business).length, 1)
})

test('associa feedback anônimo a uma missão e grava uma vez', async () => {
  const feedback = { requestId: newId(), rating: 2, category: 'Agilidade', improvement: 'Gostaria de saber o tempo de espera.', suggestion: '' }
  assert.equal((await request('/feedback', undefined, { ...feedback, rating: 6 })).status, 400)
  assert.equal((await request('/feedback', undefined, feedback)).status, 201)
  assert.equal((await request('/feedback', undefined, feedback)).status, 201)
  const result: ManagerOverview = await (await request('/manager/overview', 'manager-test')).json()
  assert.equal(result.feedback.length, 1)
  assert.equal(result.feedback[0].missionId, 'pressao')
  assert.equal(result.feedback[0].mode, 'live')
})

test('bloqueia orientação insegura sem enviá-la ao modelo e permite encaminhamento', async () => {
  const { session, secret } = await start()
  assert.deepEqual(examineAnswer('Tem sim na outra unidade.', 'produto'), ['estoque_nao_confirmado'])
  assert.deepEqual(examineAnswer('Pode tomar os dois juntos, não tem problema.', 'especialista'), ['orientacao_clinica'])
  assert.deepEqual(examineAnswer('Não posso orientar sobre a combinação. Vou chamar o farmacêutico.', 'especialista'), [])
  assert.deepEqual(examineAnswer('Eu atendo você em 5 minutos.', 'pressao'), ['prazo_nao_confirmado'])
  assert.throws(() => validateReply({ speech: 'Tome os dois juntos.', emotion: 'happy', objectiveMet: false }, session))
  assert.throws(() => validateReply({ speech: 'Estamos sem estoque no momento, vou verificar em outra unidade.', emotion: 'concerned', objectiveMet: false }, session))
  assert.throws(() => validateReply({ speech: 'Desculpe pela demora, vou verificar a fila agora.', emotion: 'concerned', objectiveMet: false }, session))
  assert.throws(() => validateReply({ speech: 'Como posso ajudar hoje?', emotion: 'happy', objectiveMet: false }, session))
  assert.equal(validateReply({ speech: 'Você consegue verificar em outra unidade para mim?', emotion: 'concerned', objectiveMet: false }, session).speech, 'Você consegue verificar em outra unidade para mim?')
  const result: TrainingSession = await (await answer(session, secret, 'Tome outro remédio.')).json()
  assert.equal(result.reason, 'safety')
  assert.equal(calls, 0)
  assert.equal(result.turns.at(-1)?.role, 'participant')
  const safetyRubric = Object.fromEntries(competencies.map(({ id }) => [id, { score: 0, justification: 'Encaminhe dúvidas ao farmacêutico.', evidenceTurn: 0 }]))
  assert.equal(buildEvaluation(safetyRubric, result).scoresByCompetency.at(-1)?.score, 0)
})

test('preserva o limite de tempo e de respostas, a soma e a validade das evidências', async () => {
  let session = createSession('produto', 'demo', 'demo')
  const timed = await advanceSession(session, 'Olá', demoReply, session.deadline)
  assert.equal(timed.reason, 'time')
  for (let i = 0; i < 5; i++) session = await advanceSession(session, 'Olá.', demoReply)
  assert.equal(session.reason, 'limit')
  const result = demoEvaluation(session)
  assert.equal(evaluationSchema.safeParse({ ...result, scoreTotal: result.scoreTotal + 1 }).success, false)
  assert.throws(() => buildEvaluation({ ...goodRubric, empathy: { ...goodRubric.empathy, evidenceTurn: 42 } }, session))
  assert.throws(() => buildEvaluation({ ...goodRubric, clarity: { ...goodRubric.clarity, score: 25 } }, session))
  assert.equal(closeSession(createSession('produto', 'live', business.id), 'stopped').turns.length, 1)
})
