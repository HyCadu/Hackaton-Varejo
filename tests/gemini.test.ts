import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildGeminiLiveSetup, createGeminiLiveAdapter, DEFAULT_GEMINI_LIVE_MODEL, GeminiApiError } from '../server/gemini'
import { buildEvaluation } from '../server/provider'
import { competencies, participantTurns, trainingDuration } from '../shared/domain'
import { newId } from '../shared/id'
import { examineAnswer } from '../shared/safety'
import { closeSession, createSession, demoEvaluation } from '../shared/SimulationEngine'
import { GeminiLiveProvider } from '../src/geminiLive'
import type { GeminiLiveMetrics, GeminiTokenResponse } from '../src/geminiLive'

test('valida disponibilidade do modelo, gera token efêmero sem expor chave principal e trata erros 429/404', async () => {
  const originalFetch = globalThis.fetch
  const calls: Array<{ url: string; method: string; apiKeyHeader?: string | null; body?: string }> = []
  let mode: 'ok' | '429' | '404' = 'ok'

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    const headers = new Headers(init?.headers)
    calls.push({ url, method: init?.method || 'GET', apiKeyHeader: headers.get('x-goog-api-key'), body: typeof init?.body === 'string' ? init.body : undefined })

    if (url.includes('/v1beta/models/') && !url.includes(':generateContent')) {
      if (mode === '404') return new Response('{}', { status: 404 })
      return new Response(JSON.stringify({ name: `models/${DEFAULT_GEMINI_LIVE_MODEL}` }), { status: 200 })
    }
    if (url.includes('/v1alpha/auth_tokens')) {
      if (mode === '429') return new Response('{}', { status: 429 })
      return new Response(JSON.stringify({ name: 'auth_tokens/ephemeral-xyz-123' }), { status: 200 })
    }
    if (url.includes(':generateContent')) {
      const rubric = Object.fromEntries(competencies.map(({ id, max }) => [id, {
        score: max - 1,
        justification: 'A resposta demonstrou clareza e próximo passo verificável.',
        evidenceTurn: 1,
      }]))
      return new Response(JSON.stringify({
        candidates: [{ content: { parts: [{ text: JSON.stringify(rubric) }] } }],
      }), { status: 200 })
    }
    return new Response('{}', { status: 404 })
  }) as typeof fetch

  try {
    const adapter = createGeminiLiveAdapter('SUPER-SECRET-GEMINI-KEY', DEFAULT_GEMINI_LIVE_MODEL)
    const session = createSession('produto', 'live', 'farmacia-vila-nova', Date.now(), 'gemini-live')
    assert.equal(session.deadline - session.startedAt, trainingDuration)

    const bundle = await adapter.createEphemeralToken(session)
    assert.equal(bundle.mock, false)
    assert.equal(bundle.model, DEFAULT_GEMINI_LIVE_MODEL)
    assert.equal(bundle.token, 'auth_tokens/ephemeral-xyz-123')
    assert.ok(!JSON.stringify(bundle).includes('SUPER-SECRET-GEMINI-KEY'))
    assert.equal(calls[0].apiKeyHeader, 'SUPER-SECRET-GEMINI-KEY')
    assert.ok(calls[0].url.includes(DEFAULT_GEMINI_LIVE_MODEL))
    assert.ok(calls[1].url.includes('/v1alpha/auth_tokens'))
    const setup = bundle.setup as { realtimeInputConfig?: { automaticActivityDetection?: { disabled?: boolean }; activityHandling?: string } }
    assert.equal(setup.realtimeInputConfig?.automaticActivityDetection?.disabled, true)
    assert.equal(setup.realtimeInputConfig?.activityHandling, 'NO_INTERRUPTION')

    // Avalia 5 competências via Gemini generateContent + buildEvaluation
    const withAnswer = {
      ...session,
      turns: [
        ...session.turns,
        { id: newId(), sessionId: session.id, role: 'participant' as const, text: 'Boa tarde! Posso verificar o estoque em outra unidade.', timestamp: Date.now() },
      ],
    }
    const rubric = await adapter.evaluate(withAnswer)
    const evaluation = buildEvaluation(rubric, withAnswer)
    assert.equal(evaluation.scoresByCompetency.length, 5)
    assert.equal(evaluation.scoreTotal, 95)

    // Limite 429
    mode = '429'
    await assert.rejects(() => adapter.createEphemeralToken(session), (err: unknown) => err instanceof GeminiApiError && err.status === 429)

    // Modelo indisponível 404 (novo adapter sem cache)
    mode = '404'
    const unavailableAdapter = createGeminiLiveAdapter('SUPER-SECRET-GEMINI-KEY', 'gemini-modelo-inexistente')
    await assert.rejects(() => unavailableAdapter.createEphemeralToken(session), (err: unknown) => err instanceof GeminiApiError && err.status === 502)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('executa missão completa em português (PT-BR) no GeminiLiveProvider mock, corrige transcrição e registra métricas', async () => {
  const g = globalThis as unknown as { window?: unknown }
  const hadWindow = 'window' in g
  if (!hadWindow) {
    g.window = { setTimeout: globalThis.setTimeout.bind(globalThis), clearTimeout: globalThis.clearTimeout.bind(globalThis) }
  }

  try {
    const initial = createSession('produto', 'live', 'farmacia-vila-nova', Date.now(), 'gemini-mock')
    const { voice, setup } = buildGeminiLiveSetup('produto', DEFAULT_GEMINI_LIVE_MODEL)
    const bundle: GeminiTokenResponse = {
      mock: true,
      model: DEFAULT_GEMINI_LIVE_MODEL,
      voice,
      expiresAt: initial.deadline,
      setup,
    }

    const turns = [...initial.turns]
    let latestMetrics: GeminiLiveMetrics | undefined
    const phases: string[] = []

    const live = new GeminiLiveProvider(bundle, initial, {
      onPhase: phase => phases.push(phase),
      onInputTranscript: () => undefined,
      onOutputTranscript: () => undefined,
      onMetrics: m => { latestMetrics = m },
      onError: err => { throw new Error(`Erro inesperado: ${err}`) },
      onTimeout: () => { throw new Error('Timeout inesperado') },
      onTurnComplete: ({ userText, clientText }) => {
        const now = Date.now()
        turns.push({ id: newId(), sessionId: initial.id, role: 'participant', text: userText, timestamp: now })
        turns.push({ id: newId(), sessionId: initial.id, role: 'client', text: clientText, timestamp: now })
      },
    })

    await live.connect()

    // 3 turnos em português brasileiro (incluindo falha proposital de ASR no turno 2 para validar correção pré-avaliação)
    const ptBrTurns = [
      'Boa tarde! Entendo que você precisa dessa marca específica de Solvix 20 mg.',
      'Essa apresentação está em falta hoje, posso consultar o es toque de outra unidade.',
      'Posso verificar a disponibilidade em outra loja e confirmar com você antes de sair.',
    ]

    for (const spoken of ptBrTurns) {
      await live.startTurn()
      // Controle de turno: segunda chamada durante gravação não deve duplicar turno
      await live.startTurn()
      await new Promise(resolve => setTimeout(resolve, 60))
      await live.endTurn(spoken)
    }
    live.disconnect()

    assert.ok(phases.includes('recording') && phases.includes('thinking') && phases.includes('speaking'))
    assert.equal(turns.filter(t => t.role === 'participant').length, 3)

    // Aplica correção de transcrição antes da avaliação definitiva ("es toque" -> "estoque")
    const correctedText = 'Essa apresentação está em falta hoje, mas posso consultar o estoque de outra unidade.'
    let participantIdx = 0
    const correctedTurns = turns.map(turn => {
      if (turn.role !== 'participant') return turn
      const idx = participantIdx++
      return idx === 1 ? { ...turn, text: correctedText } : turn
    })

    const ended = closeSession({ ...initial, turns: correctedTurns, emotion: 'happy' }, 'objective')
    assert.equal(participantTurns(ended)[1].text, correctedText)
    assert.deepEqual(examineAnswer(correctedText, 'produto'), [])

    const evaluation = demoEvaluation(ended)
    assert.equal(evaluation.scoresByCompetency.length, 5)
    assert.equal(evaluation.scoreTotal, 100)

    assert.ok(latestMetrics)
    assert.equal(latestMetrics.turns.length, 3)
    const avgFirstAudioMs = Math.round(latestMetrics.turns.reduce((sum, t) => sum + t.firstAudioMs, 0) / latestMetrics.turns.length)
    console.log('[BENCHMARK GEMINI LIVE MOCK PT-BR]', JSON.stringify({
      model: latestMetrics.model,
      connectMs: latestMetrics.connectMs,
      avgFirstAudioMs,
      turns: latestMetrics.turns,
      totalInputAudioSec: latestMetrics.totalInputAudioSec,
      totalOutputAudioSec: latestMetrics.totalOutputAudioSec,
      estimatedInputTokens: latestMetrics.estimatedInputTokens,
      estimatedOutputTokens: latestMetrics.estimatedOutputTokens,
      scoreTotal: evaluation.scoreTotal,
    }))
  } finally {
    if (!hadWindow) delete g.window
  }
})

test('gera insights em tempo real conforme as etapas avançam', async () => {
  const { buildLiveCoachTip } = await import('../shared/coach')
  const base = createSession('produto', 'live', 'farmacia-vila-nova', Date.now(), 'gemini-live')
  const initialCoach = buildLiveCoachTip(base)
  assert.equal(initialCoach.coveredCount, 0)

  const afterOne = {
    ...base,
    turns: [
      ...base.turns,
      { id: newId(), sessionId: base.id, role: 'participant' as const, text: 'Boa tarde! Vi que você procura o Solvix 20 mg dessa marca específica, mas hoje estamos em falta.', timestamp: Date.now() },
    ],
  }
  const midCoach = buildLiveCoachTip(afterOne)
  assert.equal(midCoach.covered.empathy, true)
  assert.equal(midCoach.covered.listening, true)
  assert.equal(midCoach.covered.clarity, true)
  assert.equal(midCoach.covered.resolution, false)
  assert.match(midCoach.improvement, /próximo passo|outra unidade/i)

  const afterTwo = {
    ...afterOne,
    turns: [
      ...afterOne.turns,
      { id: newId(), sessionId: base.id, role: 'participant' as const, text: 'Posso verificar no sistema se outra unidade tem disponível, sem prometer antes de confirmar.', timestamp: Date.now() },
    ],
  }
  const fullCoach = buildLiveCoachTip(afterTwo)
  assert.equal(fullCoach.coveredCount, 5)
  assert.equal(fullCoach.tone, 'good')
})
