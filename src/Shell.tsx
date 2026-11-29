import {
  Activity, Award, BarChart3, BriefcaseBusiness, ClipboardList, Compass, GraduationCap,
  LayoutDashboard, Menu, MessageSquareText, PanelLeftClose, PanelLeftOpen, Play,
  Stethoscope, Target, UserRound, X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import type { MouseEvent, ReactNode } from 'react'
import type { ProfileRole } from './consultancy'
import { businessProfile, featuredEmployee } from './consultancy'
import type { ApiStatus } from './data'

export interface NavItem {
  path: string
  label: string
  Icon: typeof LayoutDashboard
  match?: string[]
}

export const managerNav: NavItem[] = [
  { path: '/gestor', label: 'Visão geral', Icon: LayoutDashboard, match: ['/', '/gestor'] },
  { path: '/gestor/diagnostico', label: 'Diagnóstico', Icon: Stethoscope },
  { path: '/gestor/jornada', label: 'Jornada de consultoria', Icon: Compass },
  { path: '/gestor/plano', label: 'Plano de ação', Icon: ClipboardList },
  { path: '/gestor/capacitacao', label: 'Capacitação', Icon: GraduationCap },
  { path: '/gestor/resultados', label: 'Resultados', Icon: BarChart3 },
  { path: '/gestor/feedbacks', label: 'Feedbacks dos clientes', Icon: MessageSquareText },
]

export const employeeNav: NavItem[] = [
  { path: '/funcionario', label: 'Minha evolução', Icon: Award },
  { path: '/treinar', label: 'Minhas missões', Icon: Target },
  { path: '/funcionario/simulacao', label: 'Simulação com IA', Icon: Play, match: ['/funcionario/simulacao', '/missao'] },
  { path: '/funcionario/resultados', label: 'Meus resultados', Icon: BarChart3, match: ['/funcionario/resultados', '/resultado'] },
]

function isActive(item: NavItem, path: string) {
  if (item.match) return item.match.includes(path)
  return item.path === path
}

export function AppShell({
  path,
  profile,
  status,
  onNavigate,
  onSwitchProfile,
  children,
}: {
  path: string
  profile: ProfileRole
  status: ApiStatus
  onNavigate(href: string): void
  onSwitchProfile(role: ProfileRole): void
  children: ReactNode
}) {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const items = profile === 'manager' ? managerNav : employeeNav

  useEffect(() => { setDrawerOpen(false) }, [path, profile])

  useEffect(() => {
    if (!drawerOpen) return
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setDrawerOpen(false) }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [drawerOpen])

  function handleLink(event: MouseEvent<HTMLAnchorElement>, href: string) {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    setDrawerOpen(false)
    onNavigate(href)
  }

  return (
    <div className={`app-frame ${collapsed ? 'is-collapsed' : ''}`}>
      <a className="skip" href="#conteudo">Ir para o conteúdo</a>

      {drawerOpen && <div className="drawer-backdrop" aria-hidden="true" onClick={() => setDrawerOpen(false)} />}

      <aside className={`sidebar ${drawerOpen ? 'open' : ''}`} aria-label="Menu lateral">
        <div className="sidebar-brand">
          <a
            href={profile === 'manager' ? '/gestor' : '/funcionario'}
            className="logo"
            aria-label="AtendeLab, início"
            onClick={event => handleLink(event, profile === 'manager' ? '/gestor' : '/funcionario')}
          >
            <img src="/mark.svg" width="32" height="32" alt="" />
            {!collapsed && <strong>Atende<span>Lab</span></strong>}
          </a>
          <button
            type="button"
            className="sidebar-toggle desktop-only"
            aria-label={collapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
            onClick={() => setCollapsed(value => !value)}
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
          <button
            type="button"
            className="sidebar-toggle mobile-only"
            aria-label="Fechar menu"
            onClick={() => setDrawerOpen(false)}
          >
            <X size={19} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label={profile === 'manager' ? 'Navegação do gestor' : 'Navegação do funcionário'}>
          {items.map(item => {
            const active = isActive(item, path)
            return (
              <a
                key={item.path}
                href={item.path}
                className={active ? 'active' : ''}
                aria-current={active ? 'page' : undefined}
                title={collapsed ? item.label : undefined}
                onClick={event => handleLink(event, item.path)}
              >
                <item.Icon size={18} strokeWidth={active ? 2.1 : 1.75} />
                {!collapsed && <span>{item.label}</span>}
              </a>
            )
          })}
        </nav>

        {!collapsed && (
          <div className="sidebar-foot">
            <div className="sidebar-store">
              <strong>{businessProfile.name}</strong>
              <span>{profile === 'manager' ? businessProfile.segment : `${featuredEmployee.name}, ${featuredEmployee.role}`}</span>
            </div>
            <span className="demo-footnote">Ambiente demonstrativo</span>
          </div>
        )}
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="menu-trigger mobile-only"
              aria-label="Abrir menu lateral"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(true)}
            >
              <Menu size={20} />
            </button>
            <div className="topbar-identity">
              <strong>{businessProfile.name}</strong>
              <span>{profile === 'manager' ? `Gestora ${businessProfile.managerName}` : featuredEmployee.name}</span>
            </div>
          </div>

          <div className="topbar-right">
            <div className="profile-switch" role="group" aria-label="Alternar perfil">
              <button
                type="button"
                className={profile === 'manager' ? 'selected' : ''}
                aria-pressed={profile === 'manager'}
                onClick={() => onSwitchProfile('manager')}
              >
                <BriefcaseBusiness size={14} /> Gestor
              </button>
              <button
                type="button"
                className={profile === 'employee' ? 'selected' : ''}
                aria-pressed={profile === 'employee'}
                onClick={() => onSwitchProfile('employee')}
              >
                <UserRound size={14} /> Funcionário
              </button>
            </div>

            <span
              className={`mode-badge ${status.live ? 'live' : ''}`}
              title={status.live ? 'IA com Groq pronta para simulação' : 'Simulação em modo demonstração'}
            >
              <span className="status-dot" />
              {status.live ? 'IA disponível' : 'Modo demo'}
            </span>
          </div>
        </header>

        <div id="conteudo" className="app-content">
          {children}
        </div>

        <footer className="site-footer app-footer">
          <div>
            <span><Activity size={14} /> AtendeLab</span>
            <span>{businessProfile.name} (demonstração)</span>
          </div>
        </footer>
      </div>
    </div>
  )
}
