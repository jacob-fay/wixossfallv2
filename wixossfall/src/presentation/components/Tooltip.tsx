import { useMemo } from 'react'

interface TooltipProps {
  text: string
  x: number
  y: number
}

const WIDTH = 320

export function Tooltip({ text, x, y }: TooltipProps) {
  const style = useMemo(() => {
    const viewportWidth = window.innerWidth
    const viewportHeight = window.innerHeight
    const left = Math.max(12, Math.min(x + 16, viewportWidth - WIDTH - 12))
    const top = Math.max(12, Math.min(y + 16, viewportHeight - 180))

    return {
      left,
      top,
    }
  }, [x, y])

  return (
    <div className="card-tooltip" style={style} role="tooltip">
      {text || 'No card text available.'}
    </div>
  )
}
