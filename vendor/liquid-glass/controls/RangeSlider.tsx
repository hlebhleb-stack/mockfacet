// Adapted from One More Think's RangeSlider (MIT, see ../LICENSE).
// Keep the native range for keyboard, accessibility and the non-WebGL fallback.
import { useRef, type CSSProperties, type PointerEvent } from 'react'
import { drawTrack } from './glass/draw'
import { PRESS, pressedLens, sliderOptics, stepSpring, saturate, type Spring } from './glass/physics'
import { useGlassCanvas } from './glass/useGlassCanvas'
import { useElementSize } from './shared'

// The hero slider's design units (params.ts / engine.ts).
const TRACK = 32
const LENS = { w: 245, h: 120 }
const REST = { w: 132, h: 68 }
const MARGIN = { x: 80, top: 80, bottom: 80 }
const unit = 8 / TRACK
const optics = {...sliderOptics, shadowOpacity: 0}
type Props = { label: string; valueText?: string; value: number; min: number; max: number; onChange: (value: number) => void }

export function RangeSlider({ label, valueText, value: current, min, max, onChange: setCurrent }: Props) {
  const [areaRef, { width: areaW }] = useElementSize<HTMLDivElement>()
  const length = Math.max(areaW / unit, 1)
  const fraction = max > min ? saturate((current - min) / (max - min)) : 0

  const sim = useRef({ value: { x: fraction, v: 0 } as Spring, press: { x: 0, v: 0 } as Spring, stretch: 0, pressed: false })
  // One pointer at a time (a second finger changes nothing). `before`: the value the press found, put back if the browser takes the touch for a scroll before it has moved the thumb.
  const drag = useRef<{ id: number; startX: number; startFraction: number; before: number; moved: boolean } | null>(null)
  const glassCenter = () => {
    const s = sim.current
    const lens = pressedLens(s.press.x, REST, LENS, 1, optics)
    const pc = saturate(s.press.x)
    // Match the native thumb's travel. Clamping a full-width path used to
    // pin the lens for the first and last half-thumb of the track.
    const inset = Math.min(length / 2, lens.hx * (1 - 0.44 * pc))
    return { lens, x: inset + s.value.x * (length - 2 * inset) }
  }

  const { canvasRef, invalidate } = useGlassCanvas({
    width: areaW + MARGIN.x * 2 * unit,
    height: (MARGIN.top + MARGIN.bottom) * unit,
    unit,
    cursorLight: true,
    step(dt, reduced) {
      const s = sim.current
      const pressTarget = s.pressed ? 1 : 0
      if (reduced) {
        s.value = { x: fraction, v: 0 }
        s.press = { x: pressTarget, v: 0 }
        s.stretch = 0
        return false
      }
      const moving = stepSpring(s.value, fraction, 30, 1, dt)
      // Velocity-driven squash & stretch
      const speed = s.value.v * length
      const stretch = Math.max(-0.04, Math.min(0.04, speed * 9e-5))
      s.stretch += (stretch - s.stretch) * Math.min(1, dt * 18)
      const pressing = stepSpring(s.press, pressTarget, PRESS.omega, PRESS.zeta, dt)
      return moving || pressing || Math.abs(s.stretch) > 1e-4
    },
    draw(bg, _fg, tokens) {
      const s = sim.current
      drawTrack(bg, {
        x: MARGIN.x * unit,
        y: MARGIN.top * unit,
        length: areaW,
        height: TRACK * unit,
        fillEnd: (MARGIN.x + s.value.x * length) * unit,
        track: tokens.track,
        accent: '#202022',
      })
      const { lens, x } = glassCenter()
      return {
        ...lens,
        x: MARGIN.x + x,
        y: MARGIN.top,
        stretchX: 1 + Math.abs(s.stretch),
        stretchY: 1 - Math.abs(s.stretch) * 0.45,
        shiftX: s.stretch * -60,
        // The resting thumb is a white pill in both themes; it turns to glass only while held.
        frostCenter: '#ffffff',
        frostEdge: '#e9ebef',
      }
    },
  }, fraction)

  // WebKit takes over range touches and emits pointercancel even on a tap.
  // Let the native input handle touch values, keeping the lens held until touchend.
  const touch = (pressed: boolean) => {
    sim.current.pressed = pressed
    invalidate()
  }

  const setFraction = (f: number) => {
    const raw = min + saturate(f) * (max - min)
    setCurrent(Math.round(raw))
  }
  const localX = (e: PointerEvent<HTMLInputElement>) => e.clientX - e.currentTarget.getBoundingClientRect().left
  const travel = Math.max(1, areaW - REST.w * unit)

  const onPointerDown = (e: PointerEvent<HTMLInputElement>) => {
    if (e.pointerType === "touch" || e.button !== 0 || drag.current || !areaW) return
    e.currentTarget.focus({preventScroll:true})
    e.currentTarget.setPointerCapture(e.pointerId)
    sim.current.pressed = true
    invalidate()
    const x = localX(e)
    const { lens, x: gx } = glassCenter()
    let start = fraction
    // Clicked the track rather than the glass: jump there, then drag relative to it.
    if (Math.abs(x / unit - gx) > lens.hx + 8) {
      start = saturate((x - REST.w * unit / 2) / travel)
      setFraction(start)
    }
    drag.current = { id: e.pointerId, startX: x, startFraction: start, before: current, moved: false }
    e.preventDefault()
  }
  const onPointerMove = (e: PointerEvent<HTMLInputElement>) => {
    const d = drag.current
    if (!d || e.pointerId !== d.id) return
    const dx = localX(e) - d.startX
    if (Math.abs(dx) > 3) d.moved = true
    setFraction(d.startFraction + dx / travel)
  }
  const onPointerUp = (e: PointerEvent<HTMLInputElement>) => {
    const d = drag.current
    if (!d || e.pointerId !== d.id) return
    // A touch the page took for a scroll leaves the value as it found it.
    if (e.type === 'pointercancel' && !d.moved) setCurrent(d.before)
    drag.current = null
    sim.current.pressed = false
    invalidate()
  }


  return (
    <div ref={areaRef} className="adjust-range" data-theme="light">
      <canvas ref={canvasRef} aria-hidden="true" style={{
        left: -MARGIN.x * unit, top: '50%', marginTop: -MARGIN.top * unit,
        width: areaW + MARGIN.x * 2 * unit, height: (MARGIN.top + MARGIN.bottom) * unit,
      }}/>
      <input className="slider" type="range" min={min} max={max} value={current} aria-label={label} aria-valuetext={valueText}
        style={{'--progress': fraction * 100 + '%'} as CSSProperties}
        onChange={e=>setCurrent(e.currentTarget.valueAsNumber)}
        onTouchStart={()=>touch(true)} onTouchEnd={e=>touch(e.targetTouches.length>0)} onTouchCancel={()=>touch(false)}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}
        onLostPointerCapture={onPointerUp} onPointerCancel={onPointerUp}/>
    </div>
  )
}
