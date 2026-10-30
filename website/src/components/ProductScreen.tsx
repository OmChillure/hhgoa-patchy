import type { ReactElement } from 'react'

// A made-up price series that dips to the same level three times: something worth explaining.
const closes = [212, 204, 196, 205, 214, 206, 197, 186, 172, 178, 190, 183, 176, 174, 188, 201, 196, 210, 224, 218, 232, 241]
const chart = { left: 40, right: 600, top: 70, bottom: 330, low: 150, high: 260 }
const supportPrice = 172

function priceToY(price: number): number {
  return chart.bottom - ((price - chart.low) / (chart.high - chart.low)) * (chart.bottom - chart.top)
}

function buildCandles(): { x: number; open: number; close: number; high: number; low: number }[] {
  const step = (chart.right - chart.left) / closes.length
  return closes.map((close, index) => {
    const open = index === 0 ? close + 6 : closes[index - 1]
    // Wicks from a fixed pattern so the picture is identical on every render.
    const wick = 3 + ((index * 7) % 5)
    return { x: chart.left + step * index + step / 2, open, close, high: Math.max(open, close) + wick, low: Math.min(open, close) - wick }
  })
}

/** A pretend screen: a trading chart with Patchy's drawings on top, the way the real overlay looks. */
export function ProductScreen(): ReactElement {
  const candles = buildCandles()
  const supportY = priceToY(supportPrice)
  const circled = candles[8]

  return (
    <div className="relative overflow-hidden rounded-2xl border border-line bg-panel shadow-[0_30px_120px_-20px_rgba(37,99,235,0.35)]">
      <svg viewBox="0 0 640 400" className="block w-full" role="img" aria-label="Patchy circling a support level on a price chart and explaining it">
        <defs>
          <linearGradient id="screen-fade" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#0d1324" />
            <stop offset="1" stopColor="#07080c" />
          </linearGradient>
          <filter id="soft-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <rect width="640" height="400" fill="url(#screen-fade)" />
        <rect width="640" height="34" fill="#0b0d13" />
        {[18, 34, 50].map((cx) => (
          <circle key={cx} cx={cx} cy="17" r="4.5" fill="#262a35" />
        ))}
        <text x="320" y="21" textAnchor="middle" fill="#6b7280" fontSize="11" fontFamily="JetBrains Mono, monospace">
          BTC / USD · 1H
        </text>

        {[0, 1, 2, 3, 4].map((line) => (
          <line key={line} x1={chart.left} x2={chart.right} y1={chart.top + line * 65} y2={chart.top + line * 65} stroke="#ffffff" strokeOpacity="0.04" />
        ))}

        {candles.map((candle, index) => {
          const isUp = candle.close >= candle.open
          const color = isUp ? '#34d399' : '#f87171'
          const bodyTop = priceToY(Math.max(candle.open, candle.close))
          const bodyHeight = Math.max(2, Math.abs(priceToY(candle.open) - priceToY(candle.close)))
          return (
            <g key={index} opacity="0.85">
              <line x1={candle.x} x2={candle.x} y1={priceToY(candle.high)} y2={priceToY(candle.low)} stroke={color} strokeWidth="1.2" />
              <rect x={candle.x - 6} y={bodyTop} width="12" height={bodyHeight} rx="1.5" fill={color} />
            </g>
          )
        })}

        {/* Patchy's drawings */}
        <g filter="url(#soft-glow)">
          <line x1={chart.left} x2={chart.right} y1={supportY} y2={supportY} stroke="#60a5fa" strokeWidth="2.5" strokeDasharray="7 6" />
          <rect x={chart.right - 74} y={supportY - 11} width="70" height="22" rx="6" fill="#1d4ed8" />
          <text x={chart.right - 39} y={supportY + 4} textAnchor="middle" fill="#fff" fontSize="11.5" fontWeight="600" fontFamily="Inter, sans-serif">
            Support
          </text>
          <ellipse cx={circled.x} cy={priceToY(circled.low) - 4} rx="30" ry="34" fill="none" stroke="#a78bfa" strokeWidth="2.5" />
          <path d="M 138 122 Q 200 150 221 242" fill="none" stroke="#a78bfa" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M 212 232 L 221 245 L 229 231" fill="none" stroke="#a78bfa" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </g>

        {/* The buddy: a violet arrow cursor with its speech bubble */}
        <g transform="translate(108 92)">
          <path d="M0 0 L0 22 L6 16 L10.5 26 L14 24.5 L9.5 15 L17 15 Z" fill="#8b5cf6" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
        </g>
        <g transform="translate(250 56)">
          <rect width="268" height="54" rx="12" fill="#ffffff" />
          <text x="14" y="23" fill="#18181b" fontSize="12" fontWeight="600" fontFamily="Inter, sans-serif">
            Price bounced off this level 3 times.
          </text>
          <text x="14" y="41" fill="#52525b" fontSize="11.5" fontFamily="Inter, sans-serif">
            That's support: buyers keep stepping in here.
          </text>
        </g>
      </svg>
    </div>
  )
}
