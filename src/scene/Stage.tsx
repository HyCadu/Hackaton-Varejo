import { Component, lazy, Suspense, useCallback, useState } from 'react'
import type { ReactNode } from 'react'
import type { SceneProps } from './Scene'

const Scene = lazy(() => import('./Scene'))

class SceneBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}

export function Stage(props: Omit<SceneProps, 'onLost'>) {
  const [lost, setLost] = useState(false)
  const onLost = useCallback(() => setLost(true), [])
  const artwork = `/scene-${props.mission}.webp`
  const fallback = <div className="stage-fallback" data-testid="stage-fallback">
    <img src={artwork} alt="" />
    <span>Visualização 2D</span>
  </div>
  return <div className="stage-visual" aria-hidden="true" style={{ backgroundImage: `url(${artwork})` }}>
    <SceneBoundary fallback={fallback}>
      {lost ? fallback : <Suspense fallback={null}>
        <Scene {...props} onLost={onLost} />
      </Suspense>}
    </SceneBoundary>
  </div>
}
