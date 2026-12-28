import { useEffect, useState } from 'react'

/** Scales the phones down so both always fit in the window. */
export function useStageScale(
  width: number,
  height: number,
  reservedWidth: number,
  reservedHeight: number,
) {
  const [scale, setScale] = useState(1)

  useEffect(() => {
    function update() {
      const availableWidth = window.innerWidth - reservedWidth
      const availableHeight = window.innerHeight - reservedHeight
      setScale(Math.max(0.4, Math.min(1, availableWidth / width, availableHeight / height)))
    }

    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [width, height, reservedWidth, reservedHeight])

  return scale
}
