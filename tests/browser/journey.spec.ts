import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { competencies, missionIds } from '../../shared/domain'
import type { TrainingSession } from '../../shared/domain'
import { missions } from '../../shared/missions'
import { advanceSession, createSession, demoReply } from '../../shared/SimulationEngine'
import { buildEvaluation } from '../../server/provider'

const firstAnswer = 'Boa tarde! Entendo que você procura essa marca e apresentação.'
const secondAnswer = 'Essa apresentação está em falta na nossa farmácia.'
const thirdAnswer = 'Posso verificar o estoque de outra unidade para você.'

async function choose(page: Page, mission = 'produto' as const) {
  await page.getByRole('button', { name: new RegExp(missions[mission].title.replace(/[.?]/g, '')) }).or(
    page.getByRole('button').filter({ has: page.getByRole('heading', { name: missions[mission].title, exact: true }) }),
  ).last().click()
  await expect(page.getByRole('dialog', { name: 'Preparar missão' })).toBeVisible()
}

async function startDemoMission(page: Page) {
  const demoOption = page.getByRole('radio', { name: 'Demonstração' })
  if (await demoOption.isVisible().catch(() => false)) await demoOption.check()
  await page.getByRole('button', { name: 'Iniciar missão' }).click()
}

async function textReply(page: Page, text: string) {
  await page.getByRole('textbox', { name: /sua resposta/i }).fill(text)
  await page.getByRole('button', { name: 'Enviar resposta' }).click()
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.speak = utterance => { setTimeout(() => utterance.dispatchEvent(new Event('end')), 100) }
    }
  })
})

test('percorre a jornada de consultoria, treina três turnos a 390 px, avalia e retorna ao gestor', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Sua equipe está na etapa de validação do aprendizado.' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)

  await page.getByRole('button', { name: 'Consultar diagnóstico' }).click()
  await expect(page.getByRole('heading', { name: 'Diagnóstico do negócio' })).toBeVisible()

  await page.getByRole('button', { name: 'Abrir menu lateral' }).click()
  await page.getByRole('link', { name: 'Plano e Capacitação' }).click()
  await expect(page.getByRole('heading', { name: 'Plano e Capacitação' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Workshop de Atendimento Humanizado' })).toBeVisible()

  await page.getByRole('button', { name: 'Menu do perfil' }).click()
  await page.getByRole('menuitem', { name: /Mudar para funcionário/ }).click()
  await expect(page.getByRole('heading', { name: 'Olá, Lucas Oliveira' })).toBeVisible()

  await page.getByRole('button', { name: 'Abrir menu lateral' }).click()
  await page.getByRole('link', { name: 'Treinamento com IA' }).click()
  await expect(page.getByRole('heading', { name: 'Treinamento com IA' })).toBeVisible()
  await page.getByRole('button', { name: 'Notificações' }).click()
  await expect(page.getByRole('dialog', { name: 'Notificação de treinamento' })).toContainText('Com base nas avaliações recentes, geramos um treinamento para você.')
  await page.getByRole('button', { name: 'Abrir treinamento com IA' }).click()
  await expect(page.getByRole('heading', { name: 'Treinamento com IA' })).toBeVisible()
  for (const id of missionIds) await expect(page.getByRole('heading', { name: missions[id].title })).toBeVisible()
  await choose(page)
  await startDemoMission(page)
  await expect(page.locator('.simulation-stage canvas')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await textReply(page, firstAnswer)
  await expect(page.getByText('1/5 respostas')).toBeVisible()
  await page.reload()
  await expect(page.getByText('1/5 respostas')).toBeVisible()
  await textReply(page, secondAnswer)
  await textReply(page, thirdAnswer)
  await page.getByRole('button', { name: 'Ver avaliação' }).click()
  await expect(page.getByRole('heading', { name: 'Missão concluída!' })).toBeVisible()
  await expect(page.getByText('Avaliação demonstrativa')).toBeVisible()
  await expect(page.getByRole('progressbar')).toHaveCount(5)
  await expect(page.getByText(new RegExp(firstAnswer.slice(0, -1))).first()).toBeVisible()

  await page.getByRole('button', { name: 'Menu do perfil' }).click()
  await page.getByRole('menuitem', { name: /Voltar para gestor/ }).click()
  await page.getByRole('button', { name: 'Abrir menu lateral' }).click()
  await page.getByRole('link', { name: 'Voz do cliente' }).click()
  await expect(page.getByRole('heading', { name: 'Voz do cliente' })).toBeVisible()
  await page.getByRole('button', { name: 'Abrir menu lateral' }).click()
  await page.getByRole('link', { name: 'Evolução da equipe' }).click()
  await expect(page.getByRole('heading', { name: 'Evolução da equipe' })).toBeVisible()
  await expect(page.locator('.session-list li').first()).toContainText('Simulação concluída')
})

test('envia feedback anônimo, associa recomendação ao plano e abre o QR Code', async ({ page }) => {
  await page.goto('/feedback?demo=1')
  await page.getByRole('radio', { name: /3 · Regular/ }).check()
  await page.getByRole('radio', { name: 'Agilidade' }).check()
  await page.getByLabel('O que poderia ter sido melhor?').fill('Queria uma atualização sobre a fila.')
  await page.getByRole('button', { name: 'Enviar feedback' }).click()
  await expect(page.getByRole('heading', { name: 'Obrigado pelo seu feedback!' })).toBeVisible()
  await page.getByRole('link', { name: 'Painel do gestor' }).click()
  await expect(page.getByText('“Queria uma atualização sobre a fila.”', { exact: false }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Associar ao plano de ação' }).first().click()
  await expect(page.getByRole('button', { name: 'Associada ao plano' })).toBeVisible()
  await page.getByRole('button', { name: 'Formulário e QR Code' }).click()
  await expect(page.getByRole('dialog').locator('svg').filter({ has: page.locator('title', { hasText: 'QR Code do formulário do cliente' }) })).toBeVisible()
  await expect(page.getByLabel('Link do formulário')).toHaveValue(/\/feedback\?demo=1$/)
})

test('mantém a missão jogável se o WebGL falhar', async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, id: string, ...args: unknown[]) {
      if (id.startsWith('webgl')) return null
      return Reflect.apply(getContext, this, [id, ...args])
    } as typeof getContext
  })
  await page.goto('/treinar')
  await choose(page)
  await startDemoMission(page)
  await expect(page.getByTestId('stage-fallback')).toBeVisible()
  await expect.poll(() => page.getByTestId('stage-fallback').locator('img').evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(200)
  await textReply(page, firstAnswer)
  await expect(page.getByText('1/5 respostas')).toBeVisible()
})

async function mockLive(page: Page) {
  let session: TrainingSession
  const observed = { uploaded: false, responses: 0, failNext: true }
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/status') { await route.fulfill({ json: { live: true, business: 'Farmácia de teste' } }); return }
    if (path === '/api/simulation/start') {
      session = createSession('produto', 'live', 'test')
      await route.fulfill({ status: 201, json: { session, secret: 'test' } }); return
    }
    if (path === '/api/simulation/transcribe') {
      const request = route.request()
      expect(request.headers()['content-type']).toContain('multipart/form-data')
      expect(request.postDataBuffer()?.length).toBeGreaterThan(128)
      observed.uploaded = true
      await route.fulfill({ json: { transcript: 'Boa tarde, marca e apresentação.' } }); return
    }
    if (path === '/api/simulation/respond') {
      if (observed.failNext) { observed.failNext = false; await route.abort('internetdisconnected'); return }
      session = await advanceSession(session, route.request().postDataJSON().text, demoReply)
      observed.responses++
      await route.fulfill({ json: session }); return
    }
    if (path === '/api/simulation/finish') {
      const scores = Object.fromEntries(competencies.map(({ id, max }) => [id, { score: max - 1, justification: 'Deu um próximo passo verificável.', evidenceTurn: 1 }]))
      const evaluation = buildEvaluation(scores, session)
      session = { ...session, evaluation, status: 'completed' }
      await route.fulfill({ json: session }); return
    }
    await route.fulfill({ json: session })
  })
  await page.goto('/treinar')
  await expect(page.getByText('IA disponível')).toBeVisible()
  await choose(page)
  await page.getByLabel('Código de treinamento').fill('test')
  await page.getByRole('button', { name: 'Iniciar missão' }).click()
  return observed
}

test('grava no navegador, revisa transcrição e recupera a conexão sem perder o texto', async ({ page }) => {
  const observed = await mockLive(page)
  await page.getByRole('button', { name: 'Gravar resposta' }).click()
  await expect(page.getByText(/Gravando sua resposta/)).toBeVisible()
  await page.waitForTimeout(700)
  await page.getByRole('button', { name: 'Finalizar gravação' }).click()
  await expect(page.getByRole('textbox', { name: 'Revise sua resposta' })).toHaveValue('Boa tarde, marca e apresentação.')
  expect(observed.uploaded).toBe(true)
  await textReply(page, firstAnswer)
  await expect(page.getByRole('alert')).toContainText('Sem conexão')
  await expect(page.getByRole('textbox', { name: 'Revise sua resposta' })).toHaveValue(firstAnswer)
  await page.getByRole('button', { name: 'Enviar resposta' }).click()
  await expect(page.getByText('1/5 respostas')).toBeVisible()
  await textReply(page, secondAnswer)
  await textReply(page, thirdAnswer)
  await page.getByRole('button', { name: 'Ver avaliação' }).click()
  await expect(page.getByText('Avaliação com Groq')).toBeVisible()
  await expect(page.locator('.score-ring strong')).toHaveText('95')
  expect(observed.responses).toBe(3)
})

test('oferece digitação se a permissão de microfone for negada', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('Permission denied', 'NotAllowedError') }
  })
  await mockLive(page)
  await page.getByRole('button', { name: 'Gravar resposta' }).click()
  await expect(page.getByRole('alert')).toContainText('O microfone não está acessível.')
  await expect(page.getByRole('textbox', { name: 'Sua resposta' })).toBeEnabled()
})
