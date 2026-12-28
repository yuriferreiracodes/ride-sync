import { useEffect, useState } from 'react'

/** Scales the phones down so both always fit in the window. */
export function useStageScale(width: number, height: number, reservedHeight: number) {
  const [scale, setScale] = useState(() => getStageScale(width, height, reservedHeight))

  useEffect(() => {
    const update = () => setScale(getStageScale(width, height, reservedHeight))
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [width, height, reservedHeight])

  return scale
}

function getStageScale(width: number, height: number, reservedHeight: number) {
  const availableWidth = window.innerWidth - 48
  const availableHeight = window.innerHeight - reservedHeight
  return Math.max(0.4, Math.min(1, availableWidth / width, availableHeight / height))
}
