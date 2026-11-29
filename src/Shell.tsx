import {
  ArrowLeftRight, Award, BarChart3, Bell, BriefcaseBusiness, ClipboardList, GraduationCap,
  LayoutDashboard, Menu, MessageSquareText, PanelLeftClose, PanelLeftOpen,
  Store, Stethoscope, UserRound, X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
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
  { path: '/gestor/plano', label: 'Plano e Capacitação', Icon: ClipboardList, match: ['/gestor/plano', '/gestor/capacitacao'] },
  { path: '/gestor/resultados', label: 'Evolução da equipe', Icon: BarChart3, match: ['/gestor/resultados', '/gestor/resultados/equipe'] },
  { path: '/gestor/feedbacks', label: 'Voz do cliente', Icon: MessageSquareText, match: ['/gestor/feedbacks', '/gestor/resultados/negocio'] },
]

export const employeeNav: NavItem[] = [
  { path: '/funcionario', label: 'Minha evolução', Icon: Award, match: ['/funcionario', '/funcionario/resultados', '/resultado'] },
  { path: '/funcionario/simulacao', label: 'Treinamento com IA', Icon: GraduationCap, match: ['/funcionario/simulacao', '/treinar', '/missao'] },
]

function isActive(item: NavItem, path: string) {
  if (item.match) return item.match.includes(path)
  return item.path === path
}

function pageTitleForPath(path: string, profile: ProfileRole) {
  if (profile === 'employee') {
    if (path === '/funcionario/simulacao' || path === '/treinar' || path === '/missao') return 'Treinamento com IA'
    if (path === '/resultado') return 'Avaliação da missão'
    return 'Minha evolução'
  }
  switch (path) {
    case '/gestor/diagnostico':
      return 'Diagnóstico do negócio'
    case '/gestor/plano':
    case '/gestor/capacitacao':
      return 'Plano e Capacitação'
    case '/gestor/resultados':
    case '/gestor/resultados/equipe':
      return 'Evolução da equipe'
    case '/gestor/feedbacks':
    case '/gestor/resultados/negocio':
      return 'Voz do cliente'
    default:
      return 'Visão geral'
  }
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
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [notificationOpen, setNotificationOpen] = useState(false)
  const profileMenuRef = useRef<HTMLDivElement>(null)
  const notificationRef = useRef<HTMLDivElement>(null)
  const items = profile === 'manager' ? managerNav : employeeNav
  const activeName = profile === 'manager' ? businessProfile.managerName : featuredEmployee.name
  const activeRole = profile === 'manager' ? 'Gestora' : featuredEmployee.role
  const activeInitials = activeName.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0].toUpperCase()).join('')
  const currentTitle = pageTitleForPath(path, profile)

  useEffect(() => { setDrawerOpen(false); setProfileMenuOpen(false) }, [path, profile])

  useEffect(() => {
    if (!drawerOpen && !profileMenuOpen && !notificationOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setDrawerOpen(false); setProfileMenuOpen(false); setNotificationOpen(false) }
    }
    const onPointerDown = (event: MouseEvent | globalThis.MouseEvent) => {
      if (profileMenuOpen && profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setProfileMenuOpen(false)
      }
      if (notificationOpen && notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
        setNotificationOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('mousedown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('mousedown', onPointerDown)
    }
  }, [drawerOpen, profileMenuOpen, notificationOpen])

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
            <span className="sidebar-logo-mark"><img src="/mark.svg" width="32" height="32" alt="" /></span>
            {!collapsed && <span className="sidebar-logo-type"><strong>Atende<span>Lab</span></strong><small>PLATAFORMA DE VAREJO</small></span>}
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
          {!collapsed && <span className="sidebar-nav-heading">{profile === 'manager' ? 'GESTÃO DA LOJA' : 'JORNADA DO ATENDENTE'}</span>}
          <div className="sidebar-nav-items">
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
                  <span className="sidebar-nav-icon"><item.Icon size={17} strokeWidth={active ? 2.1 : 1.8} /></span>
                  {!collapsed && <span>{item.label}</span>}
                </a>
              )
            })}
          </div>
        </nav>

        {!collapsed && (
          <div className="sidebar-foot">
            <section className="sidebar-workspace" aria-label="Estabelecimento e usuário atual">
              <div className="workspace-store">
                <span className="workspace-icon"><Store size={16} /></span>
                <strong className="workspace-name">{businessProfile.name}</strong>
              </div>

              <div className="workspace-divider" />

              <div className="workspace-user">
                <span className="workspace-avatar">{activeInitials}</span>
                <span className="workspace-user-copy"><strong>{activeName}</strong><small>{activeRole}</small></span>
                <span className="workspace-presence" aria-label="Sessão ativa" />
              </div>
            </section>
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
              <strong>{currentTitle}</strong>
              <span className="topbar-store-mobile">{businessProfile.name}</span>
            </div>
          </div>

          <div className="topbar-right">
            {profile === 'employee' && (
              <div className="notification-menu" ref={notificationRef}>
                <button
                  type="button"
                  className={`notification-trigger ${notificationOpen ? 'open' : ''}`}
                  aria-label="Notificações"
                  aria-haspopup="dialog"
                  aria-expanded={notificationOpen}
                  onClick={() => setNotificationOpen(open => !open)}
                >
                  <Bell size={18} />
                  <span className="notification-dot" aria-hidden="true" />
                </button>
                {notificationOpen && (
                  <div className="notification-popover" role="dialog" aria-label="Notificação de treinamento">
                    <span className="notification-kicker"><Bell size={14} /> NOVO TREINAMENTO</span>
                    <p>Com base nas avaliações recentes, geramos um treinamento para você.</p>
                    <button
                      type="button"
                      className="notification-link"
                      onClick={() => { setNotificationOpen(false); onNavigate('/funcionario/simulacao') }}
                    >
                      Abrir treinamento com IA <span aria-hidden="true">→</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {status.live && <span className="mode-badge live" title="IA pronta para simulação"><span className="status-dot" />IA disponível</span>}

            <div className="profile-menu" ref={profileMenuRef}>
              <button
                type="button"
                className={`profile-avatar-btn ${profileMenuOpen ? 'open' : ''}`}
                aria-label="Menu do perfil"
                aria-haspopup="menu"
                aria-expanded={profileMenuOpen}
                title={`${activeName} · ${activeRole}`}
                onClick={() => setProfileMenuOpen(open => !open)}
              >
                <span>{activeInitials}</span>
              </button>

              {profileMenuOpen && (
                <div className="profile-popover" role="menu" aria-label="Opções do perfil">
                  <div className="profile-popover-head">
                    <span className="profile-popover-avatar" aria-hidden="true">{activeInitials}</span>
                    <div>
                      <strong>{activeName}</strong>
                      <span>{activeRole} · {businessProfile.name}</span>
                    </div>
                  </div>

                  <div className="profile-popover-sep" />

                  <button
                    type="button"
                    role="menuitem"
                    className="profile-popover-item"
                    onClick={() => {
                      setProfileMenuOpen(false)
                      onSwitchProfile(profile === 'manager' ? 'employee' : 'manager')
                    }}
                  >
                    <span className="profile-popover-icon" aria-hidden="true">
                      {profile === 'manager' ? <UserRound size={16} /> : <BriefcaseBusiness size={16} />}
                    </span>
                    <div>
                      <strong>{profile === 'manager' ? 'Mudar para funcionário' : 'Voltar para gestor'}</strong>
                      <span>
                        {profile === 'manager'
                          ? `${featuredEmployee.name} · ${featuredEmployee.role}`
                          : `${businessProfile.managerName} · Gestora`}
                      </span>
                    </div>
                    <ArrowLeftRight size={14} className="profile-popover-swap" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div id="conteudo" className="app-content">
          {children}
        </div>

        <footer className="site-footer app-footer">
          <div><span>AtendeLab</span><span>{businessProfile.name}</span></div>
        </footer>
      </div>
    </div>
  )
}
