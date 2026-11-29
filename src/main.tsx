import '@fontsource-variable/inter'
import '@fontsource-variable/space-grotesk'
import './styles.css'
import { Activity, ArrowLeft } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'motion/react'
import type { MissionId } from '../shared/domain'
import type { ProfileRole } from './consultancy'
import { api } from './data'
import type { ApiStatus } from './data'
import {
  EmployeeMissionsPage, EmployeeOverviewPage, EmployeeResultsPage, EmployeeSimulatorHubPage,
} from './EmployeePages'
import { Feedback } from './Feedback'
import {
  ActionPlanPage, DiagnosisPage, FeedbacksPage, JourneyPage,
  ManagerOverviewPage, ResultsPage, TrainingPage,
} from './ManagerPages'
import { AppShell } from './Shell'
import { Briefing, Result, Simulation } from './TrainingViews'
import { useTraining } from './training'

function roleForPath(path: string): ProfileRole {
  if (path.startsWith('/funcionario') || path === '/treinar' || path === '/missao' || path === '/resultado') {
    return 'employee'
  }
  return 'manager'
}

function App() {
  const [route, setRoute] = useState(location.pathname + location.search)
  const [status, setStatus] = useState<ApiStatus>({ live: false })
  const [checking, setChecking] = useState(true)
  const [selected, setSelected] = useState<MissionId>()
  const session = useTraining(state => state.session)
  const restore = useTraining(state => state.restore)
  const path = route.split('?')[0]
  const profile = roleForPath(path)

  const go = useCallback((href: string, replace = false) => {
    if (location.pathname + location.search === href) return
    if (replace) history.replaceState(null, '', href)
    else history.pushState(null, '', href)
    setRoute(href)
    window.scrollTo({ top: 0 })
  }, [])

  const backToMissions = useCallback(() => go('/treinar'), [go])
  const backToEmployee = useCallback(() => go('/funcionario'), [go])
  const openResult = useCallback(() => go('/resultado', true), [go])

  useEffect(() => {
    const pop = () => { setSelected(undefined); setRoute(location.pathname + location.search) }
    const check = () => {
      void api<ApiStatus>('/status', { timeout: 3_500 }).then(setStatus).catch(() => setStatus({ live: false })).finally(() => setChecking(false))
    }
    window.addEventListener('popstate', pop)
    window.addEventListener('online', check)
    check()
    void restore()
    return () => { window.removeEventListener('popstate', pop); window.removeEventListener('online', check) }
  }, [restore])

  function choose(id: MissionId) {
    useTraining.setState({ error: '' })
    setSelected(id)
  }

  function switchProfile(next: ProfileRole) {
    if (next === 'manager') go('/gestor')
    else go('/funcionario')
  }

  const resumeMission = session?.status === 'active' || session?.status === 'ended' ? () => go('/missao') : undefined

  if (path === '/feedback') {
    return (
      <MotionConfig reducedMotion="user">
        <a className="skip" href="#conteudo">Ir para o conteúdo</a>
        <header className="site-header">
          <div className="shell consumer-header">
            <a href="/gestor" className="logo" aria-label="AtendeLab" onClick={event => { event.preventDefault(); go('/gestor') }}>
              <img src="/mark.svg" width="34" height="34" alt="" /> <strong>Atende<span>Lab</span></strong>
            </a>
            <a href="/gestor/feedbacks" className="consumer-back" onClick={event => { event.preventDefault(); go('/gestor/feedbacks') }}>
              <ArrowLeft size={15} /> Painel do gestor
            </a>
          </div>
        </header>
        <div id="conteudo">
          <Feedback key={route} status={status} checking={checking} />
        </div>
        <footer className="site-footer">
          <div className="shell">
            <span><Activity size={15} /> AtendeLab</span>
            <span>Avaliação anônima de atendimento</span>
          </div>
        </footer>
      </MotionConfig>
    )
  }

  function renderPage() {
    switch (path) {
      case '/gestor/diagnostico':
        return <DiagnosisPage onNavigate={go} />
      case '/gestor/jornada':
        return <JourneyPage onNavigate={go} onSwitchToEmployee={() => switchProfile('employee')} />
      case '/gestor/plano':
        return <ActionPlanPage choose={choose} onNavigate={go} />
      case '/gestor/capacitacao':
        return <TrainingPage choose={choose} onSwitchToEmployee={() => switchProfile('employee')} />
      case '/gestor/resultados':
        return <ResultsPage status={status} choose={choose} onNavigate={go} />
      case '/gestor/feedbacks':
        return <FeedbacksPage status={status} choose={choose} onNavigate={go} />
      case '/funcionario':
        return <EmployeeOverviewPage choose={choose} resume={resumeMission} onNavigate={go} />
      case '/treinar':
        return <EmployeeMissionsPage choose={choose} resume={resumeMission} />
      case '/funcionario/simulacao':
        return <EmployeeSimulatorHubPage status={status} choose={choose} resume={resumeMission} />
      case '/funcionario/resultados':
        return <EmployeeResultsPage choose={choose} openLatestResult={session?.evaluation ? () => go('/resultado') : undefined} />
      case '/missao':
        return <Simulation back={backToMissions} openResult={openResult} />
      case '/resultado':
        return <Result back={backToMissions} retry={choose} onProfile={backToEmployee} />
      case '/gestor':
      case '/':
      default:
        return <ManagerOverviewPage onNavigate={go} onSwitchToEmployee={() => switchProfile('employee')} />
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <AppShell
        path={path}
        profile={profile}
        status={status}
        onNavigate={go}
        onSwitchProfile={switchProfile}
      >
        {renderPage()}
      </AppShell>

      {selected && (
        <Briefing
          key={selected}
          id={selected}
          status={status}
          close={() => setSelected(undefined)}
          onStart={() => { setSelected(undefined); go('/missao'); void useTraining.getState().speak() }}
          onResume={() => { setSelected(undefined); go('/missao') }}
        />
      )}
    </MotionConfig>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
