import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Listing, stateCounts, stateInspector, INDIA_STATES, IndiaState, STATE_CODES,
} from '../lib/engine';
import { INDIA_GEO, INDIA_VIEWBOX } from '../lib/indiaGeo';
import { Lang, t } from '../lib/i18n';

// v11: REAL geographic India state-border map. Each state's actual border
// <path> (geoBoundaries gbOpen IND ADM1, CC BY 2.5 IN — see indiaGeo.ts)
// is the interactive button. No tiles/boxes. Click SELECTS a state and
// shows the live inspector; CTA / city pills jump to #find.
export default function IndiaMap({ listings, lang, onExplore, onCity }: {
  listings: Listing[]; lang: Lang;
  onExplore: (state: IndiaState) => void;
  onCity: (city: string) => void;
}) {
  const counts = useMemo(() => stateCounts(listings), [listings]);
  const byState = useMemo(() => new Map(counts.map((s) => [s.state, s])), [counts]);
  const max = Math.max(1, ...counts.map((s) => s.count));
  const topState = counts[0]?.state ?? 'Karnataka';
  const [selected, setSelected] = useState<IndiaState | null>(null);
  const [hovered, setHovered] = useState<IndiaState | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<[number, number]>([0, 0]);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  // Default to the top state by live listing count once data arrives.
  useEffect(() => { if (!selected) setSelected(topState); }, [topState, selected]);
  const active = hovered ?? selected ?? topState;
  const intel = useMemo(() => stateInspector(listings, active), [listings, active]);
  const fill = (n: number) => {
    if (!n) return 'var(--surface-2)';
    const p = Math.sqrt(n / max); // sqrt so small states stay visible
    return `rgba(22,104,180,${(0.16 + p * 0.84).toFixed(2)})`;
  };
  const select = (st: IndiaState) => { if (!drag.current?.moved) setSelected(st); };
  const clampPan = (x: number, y: number, z: number): [number, number] => {
    const mx = 270 * (z - 1), my = 304 * (z - 1);
    return [Math.max(-mx, Math.min(mx, x)), Math.max(-my, Math.min(my, y))];
  };
  const setZoomClamped = (z: number) => {
    const nz = Math.max(1, Math.min(3.5, z));
    setZoom(nz);
    setPan(([x, y]) => (nz === 1 ? [0, 0] : clampPan(x, y, nz)));
  };
  const sel = selected ?? topState;
  return (
    <section className="panel mapcard" aria-label={t(lang, 'mapTitle')}>
      <h2>{t(lang, 'mapTitle')}</h2>
      <p className="sub">{t(lang, 'mapNote')}</p>
      <div className="mapwrap">
        <div className="indiamap-stage">
          <div className="mapzoom" role="group" aria-label="Map zoom controls">
            <button aria-label="Zoom in" onClick={() => setZoomClamped(zoom * 1.4)}>+</button>
            <button aria-label="Zoom out" onClick={() => setZoomClamped(zoom / 1.4)}>−</button>
            <button aria-label="Reset map view" onClick={() => { setZoom(1); setPan([0, 0]); }}>⌂</button>
          </div>
          <svg viewBox={INDIA_VIEWBOX} className="indiamap" role="group"
            aria-label="Geographic map of India with live listing counts per state"
            style={{ touchAction: zoom > 1 ? 'none' : 'auto', cursor: zoom > 1 ? 'grab' : 'default' }}
            onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, moved: false }; }}
            onPointerMove={(e) => {
              if (!drag.current || zoom === 1) return;
              const dx = e.clientX - drag.current.x, dy = e.clientY - drag.current.y;
              if (Math.abs(dx) + Math.abs(dy) > 6) drag.current.moved = true;
              if (drag.current.moved) {
                const scale = 541 / (e.currentTarget.clientWidth || 440);
                setPan(([x, y]) => clampPan(x + dx * scale, y + dy * scale, zoom));
                drag.current = { x: e.clientX, y: e.clientY, moved: true };
              }
            }}
            onPointerUp={() => { setTimeout(() => { drag.current = null; }, 0); }}
            onPointerLeave={() => { drag.current = null; }}>
            <g transform={`translate(${270 + pan[0]} ${304 + pan[1]}) scale(${zoom}) translate(-270 -304)`}>
              {INDIA_STATES.map((st) => {
                const geo = INDIA_GEO[st];
                const n = byState.get(st)?.count ?? 0;
                const isSel = st === sel;
                const isHov = st === hovered;
                const [lx, ly] = geo.label;
                const big = geo.area >= 1200;
                const labelFill = n / max > 0.3 ? '#fff' : 'var(--muted)';
                return (
                  <g key={st} className={`geostate${isSel ? ' selected' : ''}${isHov ? ' hovered' : ''}`}
                    tabIndex={0} role="button" aria-pressed={isSel}
                    aria-label={`${st}: ${n} listings. Press Enter to inspect.`}
                    onClick={() => select(st)}
                    onMouseEnter={() => setHovered(st)} onMouseLeave={() => setHovered(null)}
                    onFocus={() => setHovered(st)} onBlur={() => setHovered(null)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelected(st); }
                    }}>
                    <title>{st}: {n} listings — tap to inspect</title>
                    <path id={`geo-${geo.iso}`} className="geostate-path" d={geo.d}
                      fill={fill(n)} vectorEffect="non-scaling-stroke" />
                    {geo.callout && (
                      <circle className="geostate-hit" cx={lx} cy={ly} r={13} fill="transparent" />
                    )}
                    {!geo.callout && (
                      <g className="geostate-label" pointerEvents="none">
                        <text x={lx} y={big && n ? ly - 2 : ly + 4} textAnchor="middle"
                          fontSize={big ? 13 : 10} fontWeight="800" fill={labelFill}>
                          {STATE_CODES[st]}
                        </text>
                        {big && n > 0 && (
                          <text x={lx} y={ly + 13} textAnchor="middle" fontSize="11"
                            fontWeight="700" fill={labelFill}>{n}</text>
                        )}
                        {!big && n > 0 && geo.area >= 500 && (
                          <text x={lx} y={ly + 15} textAnchor="middle" fontSize="9"
                            fontWeight="700" fill={labelFill}>{n}</text>
                        )}
                      </g>
                    )}
                  </g>
                );
              })}
              {/* Callout pills for compact states/UTs (labels only, no hit area) */}
              {INDIA_STATES.filter((st) => INDIA_GEO[st].callout).map((st) => {
                const geo = INDIA_GEO[st];
                const n = byState.get(st)?.count ?? 0;
                const [lx, ly] = geo.label;
                const [cx, cy] = geo.callout!;
                const label = `${STATE_CODES[st]}${n ? ` ${n}` : ''}`;
                const w = 16 + label.length * 7;
                return (
                  <g key={`callout-${st}`} className="geocallout" pointerEvents="none">
                    <line x1={lx} y1={ly} x2={cx} y2={cy} className="geocallout-line" />
                    <rect x={cx - w / 2} y={cy - 10} width={w} height={20} rx={10}
                      className={`geocallout-pill${st === sel ? ' selected' : ''}`} />
                    <text x={cx} y={cy + 4} textAnchor="middle" fontSize="10.5"
                      fontWeight="800" className="geocallout-text">{label}</text>
                  </g>
                );
              })}
              {/* Bring-to-front active borders so neighbours never cover them */}
              {hovered && hovered !== sel && (
                <use href={`#geo-${INDIA_GEO[hovered].iso}`} className="geostate-hoverline"
                  fill="none" vectorEffect="non-scaling-stroke" pointerEvents="none" />
              )}
              <use href={`#geo-${INDIA_GEO[sel].iso}`} className="geostate-halo"
                fill="none" vectorEffect="non-scaling-stroke" pointerEvents="none" />
              <use href={`#geo-${INDIA_GEO[sel].iso}`} className="geostate-selline"
                fill="none" vectorEffect="non-scaling-stroke" pointerEvents="none" />
            </g>
          </svg>
          <p className="sub mapcredit">State borders: geoBoundaries / DataMeet (CC BY 2.5 IN), simplified.</p>
        </div>
        <div className="mapside">
          <div className="map-inspector" aria-live="polite">
            <div className="map-inspector-head">
              <h3>{active}</h3>
              <span className="badge kind">{active === topState ? 'Top State' : 'Live Data'}</span>
              <button className="linkbtn" onClick={() => { setSelected(topState); setHovered(null); }}>
                Clear
              </button>
            </div>
            <div className="map-kpis">
              <div><b>{intel.total}</b><span>Total listings</span></div>
              <div><b>{intel.internships}</b><span>Internships</span></div>
              <div><b>{intel.companyDirect}</b><span>Company-direct</span></div>
            </div>
            {intel.cities.length > 0 && (
              <>
                <p className="sub" style={{ margin: '10px 0 6px' }}>Top hiring cities</p>
                <div className="map-citypills">
                  {intel.cities.map((c) => (
                    <button key={c.city} className="chip" onClick={() => onCity(c.city)}>
                      📍 {c.city} · {c.count}
                    </button>
                  ))}
                </div>
              </>
            )}
            {intel.topCompanies.length > 0 && (
              <p className="sub" style={{ margin: '10px 0 0' }}>
                Hiring most: {intel.topCompanies.map((c) => `${c.company} (${c.count})`).join(' · ')}
              </p>
            )}
            <button className="bigbtn map-cta" onClick={() => onExplore(active)}>
              Explore {intel.total} listing{intel.total === 1 ? '' : 's'} in {active} →
            </button>
          </div>
          <h3 style={{ marginTop: 16 }}>Top Hiring States</h3>
          {counts.slice(0, 5).map((s) => (
            <button key={s.state} className={`maprow${s.state === active ? ' on' : ''}`}
              aria-pressed={s.state === sel}
              onClick={() => setSelected(s.state)}
              onMouseEnter={() => setHovered(s.state)} onMouseLeave={() => setHovered(null)}>
              <span>{s.state}</span><b>{s.count}</b>
              <small>{s.internCount} internships · {s.directCount} direct</small>
            </button>
          ))}
          <p className="sub">Remote roles and listings located only as “India” have no state and are not on this map — so map counts are a subset of all India listings.</p>
        </div>
      </div>
    </section>
  );
}
