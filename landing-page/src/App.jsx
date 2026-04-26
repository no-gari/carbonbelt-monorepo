import { useState, useEffect, useRef } from 'react';
import './App.css';

/* ── Phone Shell ── */
function Phone({ children, className = '' }) {
  return (
    <div className={`phone ${className}`}>
      <div className="phone-bezel">
        <div className="phone-screen">
          {children}
        </div>
      </div>
    </div>
  );
}

/* ══ SCREEN: Carbonbelt dashboard, rendered at real iPhone scale (390x780)
   then transform-scaled down to fit the 288px-wide phone shell.
   Sizes use the same Tailwind px values as the deployed mini app. ══ */
const TXT_900 = '#111827';   // gray-900
const TXT_700 = '#374151';   // gray-700
const TXT_500 = '#6b7280';   // gray-500
const TXT_400 = '#9ca3af';   // gray-400
const TXT_300 = '#d1d5db';   // gray-300
const GRAY_50 = '#f9fafb';
const GRAY_100 = '#f3f4f6';
const EM_500 = '#10b981';
const EM_600 = '#059669';
const EM_700 = '#047857';
const EM_200 = '#a7f3d0';
const EM_300 = '#6ee7b7';
const SKY_600 = '#0284c7';

const cardCss = {
  background: '#fff',
  borderRadius: 16,                                // rounded-2xl
  border: '1px solid ' + GRAY_100,
  boxShadow: '0 1px 2px 0 rgba(0,0,0,.04)',         // shadow-sm
};

function StatPill({ label, value, color }) {
  return (
    <div style={{ ...cardCss, padding: 12, textAlign: 'center' }}>
      <p style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', color: TXT_400, margin: 0 }}>
        {label}
      </p>
      <p style={{ fontSize: 18, fontWeight: 700, color, margin: '4px 0 0', fontVariantNumeric: 'tabular-nums', lineHeight: 1.2 }}>
        {value}
      </p>
    </div>
  );
}

function ProviderRow({ kind, name, count, g, pct }) {
  const isLocal = kind === 'local';
  return (
    <li style={{ marginBottom: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <span style={{ fontSize: 9, fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', padding: '2px 6px', borderRadius: 4, background: isLocal ? '#d1fae5' : GRAY_100, color: isLocal ? EM_700 : '#4b5563' }}>
            {isLocal ? 'Local' : 'Cloud'}
          </span>
          <span style={{ fontWeight: 500, color: TXT_900 }}>{name}</span>
          <span style={{ color: TXT_400, flexShrink: 0 }}>· {count}</span>
        </span>
        <span style={{ color: TXT_700, fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>{g}</span>
      </div>
      <div style={{ height: 6, background: GRAY_100, borderRadius: 99, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${pct}%`, background: isLocal ? EM_500 : '#9ca3af' }} />
      </div>
    </li>
  );
}

function TrendBars() {
  // 30-day stacked bars (cloud gray, local emerald)
  const days = [
    [2.4, 0.0], [3.1, 0.0], [2.6, 0.4], [3.8, 0.2], [2.9, 0.6], [3.5, 0.8], [4.0, 0.5],
    [3.2, 1.1], [2.7, 1.4], [3.4, 1.0], [4.2, 1.6], [3.8, 1.9], [2.5, 2.3], [3.1, 2.0],
    [3.7, 1.8], [4.0, 2.4], [3.5, 2.6], [2.8, 2.9], [3.2, 3.1], [3.9, 2.8], [3.0, 3.4],
    [2.4, 3.5], [2.7, 3.7], [3.3, 3.2], [2.8, 3.6], [3.1, 3.8], [2.6, 4.0], [2.9, 3.7], [2.4, 3.9], [2.1, 4.32],
  ];
  const max = Math.max(...days.map(([c, l]) => c + l));
  const H = 96;
  return (
    <svg viewBox={`0 0 ${days.length * 10} ${H}`} preserveAspectRatio="none" style={{ width: '100%', height: H, display: 'block' }}>
      {days.map(([c, l], i) => {
        const total = c + l;
        const totalH = (total / max) * H;
        const localH = (l / max) * H;
        const cloudH = totalH - localH;
        const x = i * 10 + 1;
        return (
          <g key={i}>
            {cloudH > 0 && <rect x={x} y={H - totalH} width={8} height={cloudH} fill="#9ca3af" rx={1.5} />}
            {localH > 0 && <rect x={x} y={H - localH} width={8} height={localH} fill={EM_500} rx={1.5} />}
          </g>
        );
      })}
    </svg>
  );
}

// Logical iPhone width / target screen height in the mockup. Scale fits 288px.
const SCREEN_W = 390;
const SCREEN_H = 780;
const SHELL_W = 288;
const SHELL_H = 540;
const SCALE = SHELL_W / SCREEN_W;     // ≈ 0.738

function ScreenDashboard() {
  return (
    <div style={{ width: SHELL_W, height: SHELL_H, overflow: 'hidden', position: 'relative', background: GRAY_50 }}>
      <div style={{ width: SCREEN_W, height: SCREEN_H, transform: `scale(${SCALE})`, transformOrigin: 'top left', background: GRAY_50, fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif', color: TXT_900, position: 'relative' }}>
        {/* iOS status bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 24px 4px', height: 30 }}>
          <span style={{ fontSize: 14, fontWeight: 600 }}>9:41</span>
          <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
            <svg width="18" height="12" viewBox="0 0 16 12" fill={TXT_900}><path d="M1 7h2v4H1zM5 5h2v6H5zM9 3h2v8H9zM13 1h2v10h-2z" /></svg>
            <svg width="16" height="11" viewBox="0 0 15 11" fill={TXT_900}><path d="M7.5 3.6a5 5 0 0 1 3.6 1.4l1-1.1A6.8 6.8 0 0 0 7.5 2a6.8 6.8 0 0 0-4.6 1.9l1 1.1A5 5 0 0 1 7.5 3.6zm0 2.8a3 3 0 0 1 2 .8l1-1.1a4.4 4.4 0 0 0-6 0l1 1.1a3 3 0 0 1 2-.8z" /><circle cx="7.5" cy="9" r="1.2" /></svg>
            <svg width="26" height="13" viewBox="0 0 25 12" fill="none"><rect x="0" y="1" width="22" height="10" rx="2.4" stroke={TXT_900} strokeWidth="1" /><rect x="2" y="3" width="15" height="6" rx="1" fill={TXT_900} /></svg>
          </div>
        </div>

        {/* AppHeader */}
        <header style={{ padding: '24px 20px 12px' }}>
          <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0, letterSpacing: '-0.012em', color: TXT_900 }}>Carbonbelt</h1>
          <p style={{ fontSize: 12, color: TXT_500, margin: '2px 0 0' }}>Your AI&apos;s footprint, today.</p>
        </header>

        {/* main content (px-5 pt-1 space-y-4) */}
        <div style={{ padding: '4px 20px 0', display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* EmissionsHero */}
          <section style={{ position: 'relative', overflow: 'hidden', borderRadius: 24, padding: 24, background: 'linear-gradient(135deg,#111827,#1f2937 50%,#064e3b)', color: '#fff', boxShadow: '0 10px 15px -3px rgba(0,0,0,.1), 0 4px 6px -4px rgba(0,0,0,.1)' }}>
            <p style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'rgba(110,231,183,.9)', margin: 0 }}>
              Today
            </p>
            <p style={{ fontSize: 36, fontWeight: 800, letterSpacing: '-0.02em', margin: '6px 0 0', lineHeight: 1 }}>4.32 g</p>
            <p style={{ fontSize: 11, color: TXT_300, margin: '2px 0 0' }}>CO₂eq emitted from your AI today</p>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 16, background: 'rgba(16,185,129,.2)', color: EM_200, padding: '4px 10px', borderRadius: 99, fontSize: 11, fontWeight: 500 }}>
              <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 3v10" /><path d="M4 9l4 4 4-4" /></svg>
              18.2 g saved vs cloud
            </span>
          </section>

          {/* StatStrip */}
          <section style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 12 }}>
            <StatPill label="Points" value="1,247" color={EM_600} />
            <StatPill label="Saved" value="2.4kg" color={SKY_600} />
            <StatPill label="Calls" value="128" color={TXT_700} />
          </section>

          {/* TrendChart */}
          <section style={{ ...cardCss, padding: 20 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12 }}>
              <h2 style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', color: TXT_500, margin: 0 }}>Last 30 days</h2>
              <div style={{ display: 'flex', gap: 12, fontSize: 10, color: TXT_500 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ width: 8, height: 8, background: '#9ca3af', borderRadius: 2 }} /> Cloud</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ width: 8, height: 8, background: EM_500, borderRadius: 2 }} /> Local</span>
              </div>
            </div>
            <TrendBars />
          </section>

          {/* ProviderBreakdown */}
          <section style={{ ...cardCss, padding: 20 }}>
            <h2 style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', color: TXT_500, margin: '0 0 12px' }}>By provider</h2>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              <ProviderRow kind="cloud" name="anthropic" count={48} g="1.82 g" pct={100} />
              <ProviderRow kind="cloud" name="openai" count={31} g="1.14 g" pct={62} />
              <ProviderRow kind="local" name="ollama" count={49} g="0.41 g" pct={22} />
            </ul>
          </section>
        </div>

        {/* BottomNav: fixed at bottom of the logical screen */}
        <nav style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: 'rgba(255,255,255,.85)', backdropFilter: 'blur(8px)', borderTop: '1px solid ' + GRAY_100, display: 'flex' }}>
          {[
            { label: 'Dashboard', active: true,  path: <><path d="M3 13l9-9 9 9" /><path d="M5 11.5V21h5v-7h4v7h5v-9.5" /></> },
            { label: 'Claim',     active: false, path: <path d="M12 2l2.39 4.84 5.34.78-3.86 3.77.91 5.31L12 14.27l-4.78 2.43.91-5.31L4.27 7.62l5.34-.78L12 2z" /> },
            { label: 'My',        active: false, path: <><circle cx="12" cy="8" r="4" /><path d="M4 21v-1a8 8 0 0 1 16 0v1" /></> },
          ].map((t) => (
            <div key={t.label} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, padding: '10px 0 14px', color: t.active ? EM_600 : TXT_400 }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={t.active ? 2.4 : 2} strokeLinecap="round" strokeLinejoin="round">
                {t.path}
              </svg>
              <span style={{ fontSize: 10, fontWeight: t.active ? 600 : 500, letterSpacing: '0.02em' }}>{t.label}</span>
            </div>
          ))}
        </nav>
      </div>
    </div>
  );
}

/* ── Scroll Reveal ── */
function useReveal() {
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && e.target.classList.add('is-visible')),
      { threshold: 0.1, rootMargin: '0px 0px -60px 0px' }
    );
    document.querySelectorAll('[data-reveal]').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
}

/* ── Animated Number Counter ── */
function AnimNum({ value, suffix = '' }) {
  const ref = useRef(null);
  const [display, setDisplay] = useState('0');
  useEffect(() => {
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        const num = parseFloat(value);
        const start = performance.now();
        const dur = 1200;
        const tick = (now) => {
          const p = Math.min((now - start) / dur, 1);
          const e = 1 - Math.pow(1 - p, 3);
          setDisplay(Number.isInteger(num) ? Math.round(e * num).toString() : (e * num).toFixed(1));
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        io.unobserve(entry.target);
      }
    }, { threshold: 0.5 });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, [value]);
  return <span ref={ref}>{display}{suffix}</span>;
}

/* ════════════════════════════════════════
   APP
════════════════════════════════════════ */
export default function App() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 60);
    window.addEventListener('scroll', fn, { passive: true });
    return () => window.removeEventListener('scroll', fn);
  }, []);
  useReveal();

  return (
    <>
      {/* NAV */}
      <nav className={`topbar${scrolled ? ' topbar--solid' : ''}`}>
        <div className="topbar-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <img src="/favicon.svg" alt="" width={22} height={22} style={{ display: 'block', borderRadius: 6 }} />
            <span className="wordmark">Carbonbelt</span>
          </div>
          <a className="topbar-btn" href="https://world.org/mini-app?app_id=app_cc6eda18eb39623ea75779b3c5b84935" target="_blank" rel="noopener noreferrer">Open in World App</a>
        </div>
      </nav>

      {/* ══ HERO ══ */}
      <section className="hero">
        <div className="hero-grid">
          <div className="hero-text" data-reveal>
            <p className="hero-eyebrow">Worldcoin Mini App · Live now</p>
            <h1 className="hero-h1">
              Every AI prompt<br />has a carbon cost.<br />
              Run lean, <em>earn points back.</em>
            </h1>
            <p className="hero-desc">
              Carbonbelt estimates the carbon footprint of every LLM call you<br />
              make — Anthropic, Google, OpenAI, Ollama, and more. Route to a<br />
              local model and you bank points. Claim them on-chain later.
            </p>
            <a className="hero-cta" href="https://world.org/mini-app?app_id=app_cc6eda18eb39623ea75779b3c5b84935" target="_blank" rel="noopener noreferrer">
              Open in World App
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" /></svg>
            </a>
            <p className="hero-benefit">
              🌱 Earn points now. Claim on-chain when redemption opens.
            </p>
          </div>
          <div className="hero-phone-group" data-reveal>
            <Phone className="phone--hero">
              <ScreenDashboard />
            </Phone>
            <div className="hero-lock-float">
              <div className="scr-lock-card">
                <div className="scr-lock-header">
                  <div className="scr-lock-indicator" />
                  <span className="scr-lock-title">Proof-of-Savings Active</span>
                </div>
                <div className="scr-lock-rules">
                  <div className="scr-lock-rule">
                    <span className="scr-lock-rule-label">Quota</span>
                    <span className="scr-lock-rule-value">6.0 kWh / mo</span>
                  </div>
                  <div className="scr-lock-rule">
                    <span className="scr-lock-rule-label">Saved</span>
                    <span className="scr-lock-rule-value scr-lock-rule-value--green">2.41 kWh</span>
                  </div>
                  <div className="scr-lock-rule">
                    <span className="scr-lock-rule-label">Pending ESG</span>
                    <span className="scr-lock-rule-value">79.3 ESG</span>
                  </div>
                </div>
                <div className="scr-lock-progress">
                  <div className="scr-lock-progress-bar" style={{ width: '62%' }} />
                </div>
                <p className="scr-lock-progress-text">Efficiency target 62%</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ══ NUMBERS ══ */}
      <section className="numbers">
        <div className="numbers-inner">
          {[
            { v: '6', s: '+', l: 'providers tracked out of the box —\nAnthropic, Google, OpenAI, Ollama, vLLM, LM Studio' },
            { v: '1', s: '', l: 'human, one account.\nWorld ID enforces it at sign-in.' },
            { v: '0', s: '', l: 'extra hardware required.\nIt\'s just an OpenClaw plugin.' },
          ].map((n, i) => (
            <div key={i} className="num-block" data-reveal>
              <p className="num-val"><AnimNum value={n.v} suffix={n.s} /></p>
              <p className="num-label">{n.l}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ══ PROBLEM ══ */}
      <section className="dark-section">
        <div className="dark-inner" data-reveal>
          <p className="dark-tag">Problem</p>
          <h2 className="dark-h2">
            Every prompt has a footprint —<br /><em>and nobody is keeping score.</em>
          </h2>
          <div className="dark-list">
            {[
              'A single LLM request can use orders of magnitude more energy than a web search.',
              'Local models run on hardware you already own. The watts are already paid for.',
              'Most "green AI" claims are marketing — there\'s no per-call accounting attached.',
              'No one rewards you for picking the leaner model. Until now.',
            ].map((t, i) => (
              <div key={i} className="dark-list-item">{t}</div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ PROOF-OF-SAVINGS HIGHLIGHT ══ */}
      <section className="held-section">
        <div className="held-inner">
          <p className="held-tag" data-reveal>How points work</p>
          <h2 className="held-h2" data-reveal>
            Cloud-only earns nothing.<br />Local model earns points.
          </h2>
          <div className="held-grid">
            {[
              {
                ticker: 'GPT-4o',
                name: 'Cloud-only',
                from: '100 calls',
                to: '0 points',
                pct: '0 pts',
                path: 'M0,15 L20,15 L40,15 L60,15 L80,15 L100,15',
                negative: true,
              },
              {
                ticker: 'Llama 3',
                name: 'Local on your laptop',
                from: '100 calls',
                to: '+ points each',
                pct: '+pts',
                path: 'M0,28 L20,22 L40,18 L60,14 L80,9 L100,5',
                negative: false,
              },
              {
                ticker: 'Mixed',
                name: 'Cloud + local routing',
                from: '100 calls',
                to: 'partial credit',
                pct: '+pts',
                path: 'M0,28 L25,24 L50,20 L70,15 L85,10 L100,7',
                negative: false,
              },
            ].map((s) => (
              <div key={s.ticker} className="held-card" data-reveal>
                <div className="held-card-top">
                  <span className="held-ticker">{s.ticker}</span>
                  <span className="held-name">{s.name}</span>
                </div>
                <p className="held-pct" style={{ color: s.negative ? '#ef4444' : '#10B981' }}>{s.pct}</p>
                <div className="held-chart">
                  <svg viewBox="0 0 100 30" preserveAspectRatio="none">
                    <path d={s.path} fill="none" stroke={s.negative ? '#ef4444' : '#10B981'} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                    <circle cx="100" cy={s.path.split(' ').pop().split(',')[1]} r="3" fill={s.negative ? '#ef4444' : '#10B981'} />
                  </svg>
                </div>
                <div className="held-range">
                  <span>{s.from}</span>
                  <svg width="20" height="10" viewBox="0 0 20 10"><path d="M0 5h16M13 1l4 4-4 4" stroke="#888" strokeWidth="1.5" fill="none" /></svg>
                  <span>{s.to}</span>
                </div>
                <p className="held-period">Points are off-chain today</p>
              </div>
            ))}
          </div>
          <p className="held-footnote" data-reveal>
            Carbon estimated per call from token counts (EcoLogits methodology). <strong>Points have no monetary value yet — on-chain claim may open later.</strong>
          </p>
        </div>
      </section>

      {/* ══ FEATURES (BENTO) ══ */}
      <section className="bento-section">
        <div className="bento-inner">
          <div className="bento-header" data-reveal>
            <p className="bento-tag">Features</p>
            <h2 className="bento-h2">The full stack, explained.</h2>
          </div>

          <div className="bento-row">
            <div className="bento-card bento-card--small" data-reveal>
              <div className="bento-copy">
                <span className="feat-num">01</span>
                <h3 className="feat-title">Every provider, one hook</h3>
                <p className="feat-desc">
                  Anthropic, Google, OpenAI, Ollama, vLLM, LM Studio — Carbonbelt picks up every LLM call OpenClaw makes. No per-provider integration.
                </p>
              </div>
              <div className="bento-snippet">
                <div className="scr-asset-list">
                  {[
                    { name: 'Anthropic', desc: 'claude-sonnet-4-5', emoji: 'A', g: 'linear-gradient(135deg,#d97706,#b45309)' },
                    { name: 'OpenAI', desc: 'gpt-4o', emoji: 'O', g: 'linear-gradient(135deg,#10B981,#059669)' },
                    { name: 'Ollama', desc: 'llama3.1:8b · local', emoji: '🦙', g: 'linear-gradient(135deg,#7c3aed,#a78bfa)' },
                  ].map((p) => (
                    <div key={p.name} className="scr-asset-item">
                      <div className="scr-asset-icon" style={{ background: p.g }}>{p.emoji}</div>
                      <div className="scr-asset-info">
                        <p className="scr-asset-name">{p.name}</p>
                        <p className="scr-asset-desc">{p.desc}</p>
                      </div>
                      <p className="scr-asset-price">tracked</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="bento-card bento-card--small" data-reveal>
              <div className="bento-copy">
                <span className="feat-num">02</span>
                <h3 className="feat-title">One human, one account</h3>
                <p className="feat-desc">
                  Sign in with World ID. Proof-of-personhood means bot farms can&apos;t multiply accounts to game points.
                </p>
              </div>
              <div className="bento-snippet">
                <div className="scr-report-card" style={{ alignItems: 'center', justifyContent: 'center', gap: 16 }}>
                  <div className="lock-glow-icon">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#10B981" strokeWidth="2.5"><circle cx="12" cy="8" r="4" /><path d="M12 12c-4.418 0-8 1.79-8 4v1h16v-1c0-2.21-3.582-4-8-4z" /><circle cx="12" cy="8" r="1.5" fill="#10B981" /></svg>
                  </div>
                  <div className="lock-status-bar">
                    <div className="lock-status-fill" style={{ width: '100%' }}></div>
                  </div>
                  <button className="scr-btn" disabled style={{ width: '100%', background: '#1a1a1a', border: '1px solid #333', color: '#666', borderRadius: '12px', padding: '12px' }}>
                    Verified human · 1 account
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="bento-row">
            <div className="bento-card bento-card--small" data-reveal>
              <div className="bento-copy">
                <span className="feat-num">03</span>
                <h3 className="feat-title">One-line plugin install</h3>
                <p className="feat-desc">
                  Already running OpenClaw? Add Carbonbelt with a single npm command and paste your activation code. That&apos;s the whole setup.
                </p>
              </div>
              <div className="bento-snippet">
                <div className="scr-auto-card" style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
                  <p style={{ color: '#9ca3af', fontSize: '.7rem', margin: 0, marginBottom: 6 }}>$ install</p>
                  <p style={{ color: '#10B981', fontSize: '.78rem', margin: 0, lineHeight: 1.5 }}>openclaw plugins install<br />&nbsp;&nbsp;carbonbelt-openclaw</p>
                  <p style={{ color: '#9ca3af', fontSize: '.7rem', margin: 0, marginTop: 12, marginBottom: 6 }}>$ activate</p>
                  <p style={{ color: '#10B981', fontSize: '.78rem', margin: 0, lineHeight: 1.5 }}>openclaw config set …<br />&nbsp;&nbsp;carbonbeltCode CB-XXXX-XXXX</p>
                </div>
              </div>
            </div>

            <div className="bento-card bento-card--small" data-reveal>
              <div className="bento-copy">
                <span className="feat-num">04</span>
                <h3 className="feat-title">Earn now, claim later</h3>
                <p className="feat-desc">
                  Points are off-chain today and have no monetary value. When on-chain redemption opens, your accumulated points become claimable on World Chain.
                </p>
              </div>
              <div className="bento-snippet">
                <div className="scr-noti-card">
                  <div className="scr-noti-icon">⏳</div>
                  <div className="scr-noti-content">
                    <p className="scr-noti-title">On-chain claim — Soon</p>
                    <p className="scr-noti-desc">Your points keep accruing. We&apos;ll announce when redemption goes live.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* ══ DIFFERENT ══ */}
      <section className="dark-section">
        <div className="dark-inner" data-reveal>
          <p className="dark-tag">Different</p>
          <h2 className="dark-h2">
            Don't just run more AI.<br /><em>Run it leaner.</em>
          </h2>
          <p className="dark-sub">
            Most reward systems pay you for volume — the more you run, the more you earn.<br />
            Carbonbelt does the opposite. The more you route to a local model,<br />
            the more points you bank. Idle inference earns nothing.
          </p>
        </div>
      </section>

      {/* ══ TARGET ══ */}
      <section className="target">
        <div className="target-inner">
          <h2 className="target-h2" data-reveal>Built for you if…</h2>
          <div className="target-list">
            {[
              'You use OpenClaw daily and want every prompt to count toward something.',
              'You already run a local LLM (Ollama, LM Studio, vLLM, llama.cpp) and want credit for it.',
              'You\'re a developer who wants per-call carbon visibility without writing wrappers.',
              'You\'re tired of carbon offset tokens that aren\'t tied to anything measurable.',
            ].map((t, i) => (
              <div key={i} className="target-row" data-reveal>
                <span className="target-idx">{'0' + (i + 1)}</span>
                <p>{t}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ CTA ══ */}
      <section className="waitlist" id="waitlist">
        <div className="wl-inner" data-reveal>
          <h2 className="wl-h2">
            Run lean.<br />Earn points.
          </h2>
          <p className="wl-sub">
            Open Carbonbelt inside World App, scan the activation code into<br />
            OpenClaw, and the dashboard fills in with your first inferences.
          </p>
          <a className="wl-btn" href="https://world.org/mini-app?app_id=app_cc6eda18eb39623ea75779b3c5b84935" target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, justifyContent: 'center', textDecoration: 'none' }}>
            Open in World App
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" /></svg>
          </a>
          <p className="wl-note">
            Don&apos;t have World App?{' '}
            <a href="https://world.org/download-app" target="_blank" rel="noopener noreferrer" style={{ color: '#10B981', textDecoration: 'underline' }}>
              Download it →
            </a>
          </p>
        </div>
      </section>

      <footer className="footer">
        <div className="footer-in">
          <span className="footer-logo" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <img src="/favicon.svg" alt="" width={16} height={16} style={{ display: 'block', borderRadius: 4 }} />
            Carbonbelt
          </span>
          <span className="footer-copy">© 2026 Carbonbelt. Report by Jonghyeok Noh.</span>
        </div>
      </footer>
    </>
  );
}
