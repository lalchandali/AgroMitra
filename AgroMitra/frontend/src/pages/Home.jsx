import { Link } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  YAxis,
  Tooltip
} from "recharts"
import { getPricePrediction, getDemandForecast, getWeatherAlert, getSowingCalendar, getMarketPrices, getLiveMarketFeed, getFeaturedTestimonials, submitTestimonial, getMyTestimonial, getStoredUser, resolveImageUrl } from '../api/agromitra'
import ModelDisclosure from '../components/ModelDisclosure'
import toast from 'react-hot-toast'
import TeamSection from '../components/TeamSection';

const features = [
  { icon: '🤖', title: 'AI Price Prediction', badge: 'ML · Prophet + XGBoost', ai: true, desc: 'Forecasts prices up to 30 days ahead when a trained crop-and-district model is available; a statistical fallback handles other cases.' },
  { icon: '📊', title: 'Demand Forecasting', badge: 'ML · LSTM', ai: true, desc: 'Uses trained LSTM demand models where available, with a statistical fallback for unsupported crop-and-district combinations.' },
  { icon: '🌱', title: 'Crop Recommendation', badge: 'Rule-based scoring', ai: true, desc: 'Ranks crops using district, soil, planting month, land size, budget, and experience with a transparent scoring engine.' },
  { icon: '🌤️', title: 'Weather & Sowing Guidance', badge: 'Live data + rules', ai: true, desc: 'Combines live district weather with rule-based alerts and a crop knowledge base for seasonal sowing guidance.' },
  { icon: '💳', title: 'bKash & Nagad Payments', desc: 'Secure digital payments with escrow protection. Farmers get paid instantly on delivery confirmation.' },
  { icon: '🗣️', title: 'Bengali Interface', desc: 'Fully bilingual Bengali and English platform designed for rural farmers with low digital literacy.' },
]
const stats = [
  { val: '17M+', label: 'Bangladeshi Farmers', icon: '👨‍🌾' },
  { val: '64', label: 'Districts Supported', icon: '🗺️' },
  { val: 'Not evaluated', label: 'Saved forecast metrics', icon: '🤖' },
  { val: '35%+', label: 'Farmer Income Increase', icon: '📈' },
]

// role comes back from the API as an emoji-prefixed label (e.g. "🌾 Farmer").
// This picks a bigger avatar emoji to show next to the testimonial author.
const roleAvatar = (role) => {
  if (!role) return '🧑'
  if (role.includes('Farmer')) return '👨‍🌾'
  if (role.includes('Buyer')) return '🧑‍💼'
  if (role.includes('Consumer')) return '🧺'
  if (role.includes('Admin')) return '🛠️'
  return '🧑'
}

const gapRows = [
  { problem: 'Farmers earn only 20–40% of market price', solution: 'Direct farmer-to-buyer marketplace — zero middlemen' },
  { problem: '3–5 middlemen layers extract 60–80% value', solution: 'Price estimates with model details; saved evaluation metrics are shown when available' },
  { problem: '25–30% post-harvest food waste every year', solution: 'Demand estimates where data and model artifacts are available, with a transparent fallback' },
  { problem: 'No real-time price data for rural farmers', solution: 'Real-time market data in Bengali and English' },
  { problem: 'Cash-based risky transactions with no records', solution: 'Secure bKash/Nagad payments with escrow protection' },
  { problem: 'Buyers can\u2019t verify quality before paying', solution: 'Quality grading and photos on every listing' },
  { problem: 'Disputes have no neutral record to settle them', solution: 'Every order timestamped and traceable end to end' },
  { problem: 'Smallholders can\u2019t plan which crop to grow next', solution: 'AI crop recommendation matched to soil and budget' },
  { problem: 'Buyers travel far to find trustworthy sellers', solution: 'Verified farmer profiles with trust scores, browsed from anywhere' },
]

const DEMO_CROPS = ['Tomato', 'Onion', 'Potato', 'Brinjal', 'Cabbage', 'Garlic', 'Rice', 'Ginger']
const DEMO_DISTRICTS = [
  "Bagerhat", "Bandarban", "Barguna", "Barishal", "Bhola", "Bogura",
  "Brahmanbaria", "Chandpur", "Chapai Nawabganj", "Chattogram", "Chuadanga",
  "Cumilla", "Cox's Bazar", "Dhaka", "Dinajpur", "Faridpur", "Feni", "Gaibandha",
  "Gazipur", "Gopalganj", "Habiganj", "Jamalpur", "Jashore", "Jhalokathi",
  "Jhenaidah", "Joypurhat", "Khagrachhari", "Khulna", "Kishoreganj", "Kurigram",
  "Kushtia", "Lakshmipur", "Lalmonirhat", "Madaripur", "Magura", "Manikganj",
  "Meherpur", "Moulvibazar", "Munshiganj", "Mymensingh", "Naogaon", "Narail",
  "Narayanganj", "Narsingdi", "Natore", "Netrokona", "Nilphamari", "Noakhali",
  "Pabna", "Panchagarh", "Patuakhali", "Pirojpur", "Rajbari", "Rajshahi",
  "Rangamati", "Rangpur", "Satkhira", "Shariatpur", "Sherpur", "Sirajganj",
  "Sunamganj", "Sylhet", "Tangail", "Thakurgaon"
]
const DEMO_CROP_EMOJI = { Tomato: '🍅', Onion: '🧅', Potato: '🥔', Brinjal: '🍆', Cabbage: '🥬', Garlic: '🧄', Rice: '🌾', Ginger: '🫚' }

// Crop -> emoji, used for the Sowing Calendar cards
const CROP_EMOJI = { Tomato: '🍅', Onion: '🧅', Potato: '🥔', Brinjal: '🍆', Cabbage: '🥬', Garlic: '🧄', Rice: '🌾', Ginger: '🫚' }

const getWindDirection = (degrees) => {
  if (degrees == null) return null
  return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(degrees / 45) % 8]
}

const getWeatherIcon = (condition = '') => {
  const value = condition.toLowerCase()
  if (value.includes('thunder')) return '⛈️'
  if (value.includes('rain') || value.includes('drizzle')) return '🌧️'
  if (value.includes('snow')) return '🌨️'
  if (value.includes('cloud') || value.includes('mist') || value.includes('fog')) return '☁️'
  return '☀️'
}

const formatWeatherTime = (timestamp) => {
  if (!timestamp) return '—'
  return new Intl.DateTimeFormat('en-BD', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Dhaka',
  }).format(new Date(timestamp * 1000))
}

const Home = () => {
  const rootRef = useRef(null)

  // ── Live AI price/demand demo ───────────────────────────────
  const [demoCrop, setDemoCrop] = useState('Tomato')
  const [demoDistrict, setDemoDistrict] = useState('Dhaka')
  const [demoLoading, setDemoLoading] = useState(false)
  const [demoData, setDemoData] = useState(null)
  const [demoError, setDemoError] = useState(false)
  const [liveFeed, setLiveFeed] = useState(null)
  const [liveFeedLoading, setLiveFeedLoading] = useState(true)
  const [liveFeedError, setLiveFeedError] = useState(false)

  // ── Weather alert ────────────────────────────────────────────
  const [weatherDistrict, setWeatherDistrict] = useState('Dhaka')
  const [weather, setWeather] = useState(null)
  const [weatherLoading, setWeatherLoading] = useState(false)
  const [weatherError, setWeatherError] = useState(false)
  const [weatherRefresh, setWeatherRefresh] = useState(0)
  const [weatherUpdatedAt, setWeatherUpdatedAt] = useState(null)

  // ── Market price table ───────────────────────────────────────
  const [marketPrices, setMarketPrices] = useState([])
  const [marketLoading, setMarketLoading] = useState(false)
  const [marketError, setMarketError] = useState(false)

  // ── Sowing calendar ──────────────────────────────────────────
  const [calendar, setCalendar] = useState(null)
  const [calendarLoading, setCalendarLoading] = useState(false)
  const [calendarError, setCalendarError] = useState(false)

  // ── Testimonials (dynamic, admin-approved) ────────────────────
  const [testimonials, setTestimonials] = useState([])
  const [testimonialsLoading, setTestimonialsLoading] = useState(true)
  const [testimonialsError, setTestimonialsError] = useState(false)
  const [showTestimonialForm, setShowTestimonialForm] = useState(false)
  const [testimonialQuote, setTestimonialQuote] = useState('')
  const [testimonialRating, setTestimonialRating] = useState(5)
  const [testimonialSubmitting, setTestimonialSubmitting] = useState(false)
  const [myTestimonial, setMyTestimonial] = useState(null)
  const currentUser = getStoredUser()

  useEffect(() => {
    let cancelled = false
    setDemoLoading(true)
    setDemoError(false)
    Promise.all([
      getPricePrediction(demoCrop, demoDistrict, 7),
      getDemandForecast(demoCrop, demoDistrict, 7),
    ])
      .then(([priceRes, demandRes]) => {
        if (cancelled) return
        setDemoData({ price: priceRes.data, demand: demandRes.data })
      })
      .catch(() => { if (!cancelled) setDemoError(true) })
      .finally(() => { if (!cancelled) setDemoLoading(false) })
    return () => { cancelled = true }
  }, [demoCrop, demoDistrict])

  // Refresh the public DAM headline ticker every five minutes.
  useEffect(() => {
    let cancelled = false
    const refreshLiveFeed = () => {
      getLiveMarketFeed()
        .then(res => {
          if (cancelled) return
          setLiveFeed(res.data)
          setLiveFeedError(false)
        })
        .catch(() => { if (!cancelled) setLiveFeedError(true) })
        .finally(() => { if (!cancelled) setLiveFeedLoading(false) })
    }

    refreshLiveFeed()
    const timer = window.setInterval(refreshLiveFeed, 5 * 60 * 1000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [])

  // ── Fetch weather alert whenever the chosen district changes ──
  useEffect(() => {
    let cancelled = false
    setWeatherLoading(true)
    setWeatherError(false)
    getWeatherAlert(weatherDistrict)
      .then(res => {
        if (cancelled) return
        setWeather(res.data)
        setWeatherUpdatedAt(new Date())
      })
      .catch(() => {
        if (cancelled) return
        setWeather(null)
        setWeatherError(true)
      })
      .finally(() => { if (!cancelled) setWeatherLoading(false) })
    return () => { cancelled = true }
  }, [weatherDistrict, weatherRefresh])

  // ── Fetch today's wholesale market prices (once) ──────────────
  useEffect(() => {
    let cancelled = false
    setMarketLoading(true)
    setMarketError(false)
    getMarketPrices()
      .then(res => { if (!cancelled) setMarketPrices(res.data?.prices || []) })
      .catch(() => { if (!cancelled) setMarketError(true) })
      .finally(() => { if (!cancelled) setMarketLoading(false) })
    return () => { cancelled = true }
  }, [])

  // ── Fetch this month's sowing calendar (once) ─────────────────
  useEffect(() => {
    let cancelled = false
    setCalendarLoading(true)
    setCalendarError(false)
    getSowingCalendar()
      .then(res => { if (!cancelled) setCalendar(res.data) })
      .catch(() => { if (!cancelled) setCalendarError(true) })
      .finally(() => { if (!cancelled) setCalendarLoading(false) })
    return () => { cancelled = true }
  }, [])

  // ── Fetch approved testimonials for the homepage (once) ────────
  useEffect(() => {
    let cancelled = false
    setTestimonialsLoading(true)
    setTestimonialsError(false)
    getFeaturedTestimonials(6)
      .then(res => { if (!cancelled) setTestimonials(res.data || []) })
      .catch(() => { if (!cancelled) setTestimonialsError(true) })
      .finally(() => { if (!cancelled) setTestimonialsLoading(false) })
    return () => { cancelled = true }
  }, [])

  // ── If logged in, check whether this user already has a testimonial ──
  useEffect(() => {
    if (!currentUser) return
    let cancelled = false
    getMyTestimonial()
      .then(res => { if (!cancelled) setMyTestimonial(res.data) })
      .catch(() => { })
    return () => { cancelled = true }
  }, [currentUser])

  const handleTestimonialSubmit = async (e) => {
    e.preventDefault()
    if (testimonialQuote.trim().length < 10) {
      toast.error('অন্তত ১০ অক্ষরের feedback লিখুন।')
      return
    }
    setTestimonialSubmitting(true)
    try {
      const res = await submitTestimonial({ quote: testimonialQuote.trim(), rating: testimonialRating })
      setMyTestimonial(res.data)
      setShowTestimonialForm(false)
      setTestimonialQuote('')
      toast.success('ধন্যবাদ! Admin approve করলেই এটা এখানে দেখা যাবে।')
    } catch {
      toast.error('জমা দিতে সমস্যা হয়েছে, আবার চেষ্টা করুন।')
    } finally {
      setTestimonialSubmitting(false)
    }
  }

  useEffect(() => {
    const els = rootRef.current?.querySelectorAll('.am-reveal, .am-flip-card, .am-stat')
    if (!els?.length) return
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('am-in-view')
            observer.unobserve(entry.target)
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -40px 0px' }
    )
    els.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [])

  // Convert a per-kg price (what the AI backend returns) to an
  // approximate per-maund price (1 maund ≈ 37.3242 kg) for the
  // wholesale-style table, and figure out a simple day-over-day arrow.
  const PER_MAUND_KG = 37.3242
  const marketRows = marketPrices.map(p => {
    const perMaund = p.avg_price * PER_MAUND_KG
    const minPerMaund = p.min_price * PER_MAUND_KG
    const maxPerMaund = p.max_price * PER_MAUND_KG
    const diff = maxPerMaund - minPerMaund
    let status = 'Stable'
    if (diff > perMaund * 0.15) status = 'High Demand'
    else if (diff < perMaund * 0.05) status = 'Ample Stock'
    return {
      crop: p.crop_name,
      district: p.district,
      perMaund: Math.round(perMaund),
      minPerMaund: Math.round(minPerMaund),
      maxPerMaund: Math.round(maxPerMaund),
      status,
      lastUpdated: p.last_updated,
    }
  }).slice(0, 8)

  return (
    <div className="am-home" ref={rootRef}>
      {/* ===== HERO ===== */}
      <div className="am-hero">
        <div className="am-eyebrow">From the field to your hands</div>
        <h1>Where Bangladesh's harvest meets <em>fair value</em></h1>
        <p>
          AgroMitra is an AI-powered marketplace connecting farmers directly with buyers —
          no middlemen, transparent pricing, and payments protected until delivery.
        </p>
        <div className="am-hero-btns">
          <Link to="/farmer" className="am-btn am-btn-primary">👨‍🌾 I'm a Farmer</Link>
          <Link to="/buyer" className="am-btn am-btn-outline">🛒 I'm a Buyer</Link>
        </div>
        <div className="am-field-rows" />
      </div>

      {/* ===== STATS ===== */}
      <div className="am-stats-container">
        <div className="am-stats">
          {stats.map((s, i) => (
            <div key={i} className="am-stat">
              <div className="am-stat-icon">{s.icon}</div>
              <div className="am-stat-info">
                <div className="am-stat-val">{s.val}</div>
                <div className="am-stat-label">{s.label}</div>
              </div>
              <div className="am-stat-bar" />
            </div>
          ))}
        </div>
      </div>

      {/* ===== FEATURES ===== */}
      <div className="am-section am-reveal">
        <div className="am-section-head">
          <div className="am-section-eyebrow">AI & decision support</div>
          <h2>How intelligence powers AgroMitra</h2>
          <p className="am-section-sub">See where trained ML models are used—and where transparent rules and live data guide decisions.</p>
        </div>
        <div className="am-features">
          {features.map((f, i) => (
            <div key={i} className={`am-feature${f.ai ? ' am-feature-ai' : ''}`}>
              <div className="am-feature-top">
                <div className="am-feature-icon-circle">{f.icon}</div>
                <div className="am-feature-num">{String(i + 1).padStart(2, '0')}</div>
              </div>
              <h3>{f.title}</h3>
              {f.badge && <span className="am-feature-badge">{f.badge}</span>}
              <p>{f.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ===== LIVE AI DEMO ===== */}
      <div className="am-section am-reveal">
        <div className="am-section-head">
          <div className="am-section-eyebrow">See it in action</div>
          <h2>Live market ticker, price and demand estimates</h2>
          <p className="am-section-sub">The official DAM ticker refreshes every five minutes; forecasts use the available history and trained models.</p>
        </div>

        <div className="am-demo">
          <div className="am-demo-controls">
            <div className="am-select-wrapper">
              <select className="am-demo-select" value={demoCrop} onChange={e => setDemoCrop(e.target.value)}>
                {DEMO_CROPS.map(c => <option key={c} value={c}>{DEMO_CROP_EMOJI[c]} {c}</option>)}
              </select>
            </div>
            <div className="am-select-wrapper">
              <select className="am-demo-select" value={demoDistrict} onChange={e => setDemoDistrict(e.target.value)}>
                {DEMO_DISTRICTS.map(d => <option key={d} value={d}>📍 {d}</option>)}
              </select>
            </div>
          </div>

          {demoLoading && (
            <div className="am-demo-loading">
              <span className="am-demo-spinner" />
              Running live AI forecast for {demoCrop} in {demoDistrict}…
            </div>
          )}

          {demoError && !demoLoading && (
            <div className="am-demo-error">⚠️ Could not reach the AI service. Please confirm the backend is live.</div>
          )}

          {demoData && !demoLoading && !demoError && (() => {
            const sparkData = demoData.price.forecasts?.map(f => ({ price: f.predicted_price })) || []
            const priceForecast = demoData.price.forecasts?.[0]
            const demandForecast = demoData.demand.forecasts?.[0]
            const isUp = (demoData.price.summary?.trend_pct ?? 0) > 0
            const strokeColor = isUp ? '#2E7D32' : '#D32F2F'
            //const fillColor = isUp ? 'rgba(46, 125, 50, 0.15)' : 'rgba(211, 47, 47, 0.15)'

            return (
              <div className="am-demo-results">
                {/* Card 1: Current Price */}
                <div className="am-demo-card am-demo-card-highlight">
                  <div className="am-demo-card-header">
                    <span className="am-demo-card-icon">💰</span>
                    <span className="am-demo-card-label">Current Price</span>
                  </div>
                  <div className="am-demo-card-val">
                    ৳{demoData.price.current_price ?? demoData.price.market_average?.value ?? '—'}<span>/kg</span>
                  </div>
                  {priceForecast?.lower_bound != null && priceForecast?.upper_bound != null && (
                    <p className="am-demo-card-meta">
                      Next-day estimate: ৳{priceForecast.lower_bound}–৳{priceForecast.upper_bound}/kg
                    </p>
                  )}
                  {demoData.price.model_used !== 'prophet_xgboost_hybrid_v1' && demoData.price.market_average && (
                    <p className="am-demo-card-meta">
                      Latest market average: ৳{demoData.price.market_average.value}/kg
                    </p>
                  )}
                  <div className="am-demo-spark">
                    <ResponsiveContainer width="100%" height={50}>
                      <AreaChart data={sparkData}>
                        <defs>
                          <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor={strokeColor} stopOpacity={0.3} />
                            <stop offset="95%" stopColor={strokeColor} stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <YAxis domain={['dataMin - 1', 'dataMax + 1']} hide />
                        <Tooltip labelFormatter={() => 'Forecast'} />
                        <Area type="monotone" dataKey="price" stroke={strokeColor} fillOpacity={1} fill="url(#colorPrice)" strokeWidth={2.5} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Card 2: 7-Day Trend */}
                <div className="am-demo-card">
                  <div className="am-demo-card-header">
                    <span className="am-demo-card-icon">{isUp ? '📈' : '📉'}</span>
                    <span className="am-demo-card-label">7-Day Trend</span>
                  </div>
                  <div className={`am-demo-card-val ${isUp ? 'am-demo-up' : 'am-demo-down'}`}>
                    {isUp ? '↑' : '↓'} {Math.abs(demoData.price.summary?.trend_pct ?? 0).toFixed(1)}%
                  </div>
                  <p className="am-demo-card-meta">Based on recent shifts</p>
                </div>

                {/* Card 3: Market Outlook */}
                <div className="am-demo-card">
                  <div className="am-demo-card-header">
                    <span className="am-demo-card-icon">🧭</span>
                    <span className="am-demo-card-label">Market Outlook</span>
                  </div>
                  <div className="am-demo-card-val am-demo-card-val-sm">
                    {demoData.price.summary?.market_outlook || 'Stable'}
                  </div>
                  <p className="am-demo-card-meta">Smart suggestion</p>
                </div>

                {/* Card 4: Demand Signal */}
                <div className="am-demo-card">
                  <div className="am-demo-card-header">
                    <span className="am-demo-card-icon">📊</span>
                    <span className="am-demo-card-label">Demand Signal</span>
                  </div>
                  <div className="am-demo-card-val am-demo-card-val-sm">
                    {demandForecast?.market_signal || (demandForecast ? 'Forecast available' : 'Insufficient data')}
                  </div>
                  {demandForecast?.lower_bound != null && demandForecast?.upper_bound != null && (
                    <p className="am-demo-card-meta">
                      Next-day estimate: {demandForecast.lower_bound}–{demandForecast.upper_bound} kg
                    </p>
                  )}
                  {demoData.demand.model_used !== 'lstm_demand_v2' && demoData.demand.market_average && (
                    <p className="am-demo-card-meta">
                      Latest market average: ৳{demoData.demand.market_average.value}/kg
                    </p>
                  )}
                </div>
              </div>
            )
          })()}
          {demoData && !demoLoading && !demoError && (
            <div className="am-demo-results">
              <ModelDisclosure
                modelKey="price-prediction"
                cropName={demoCrop}
                district={demoDistrict}
                modelName={demoData.price.model_name}
                message={demoData.price.message}
                lowConfidence={demoData.price.low_confidence}
              />
              <ModelDisclosure
                modelKey="demand-forecast"
                cropName={demoCrop}
                district={demoDistrict}
                modelName={demoData.demand.model_name}
                message={demoData.demand.message}
                lowConfidence={demoData.demand.low_confidence}
              />
            </div>
          )}

          <div className="am-demo-live-feed" aria-live="polite">
            <div className="am-demo-live-feed-head">
              <div>
                <strong>Official DAM market ticker</strong>
                <p className="am-demo-card-meta">
                  {liveFeed?.source || 'Bangladesh Department of Agricultural Marketing'}
                  {liveFeed?.fetched_at && ` · Checked ${new Intl.DateTimeFormat('en-BD', {
                    dateStyle: 'medium', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Dhaka',
                  }).format(new Date(liveFeed.fetched_at))} Bangladesh time`}
                </p>
              </div>
              <span className={`badge ${liveFeed?.stale || liveFeedError ? 'badge-orange' : 'badge-green'}`}>
                {liveFeed?.stale || liveFeedError ? 'Showing last available data' : liveFeed ? 'Connected' : 'Connecting'}
              </span>
            </div>

            {liveFeedLoading && !liveFeed && <p className="am-demo-card-meta">Connecting to DAM…</p>}
            {liveFeedError && !liveFeed && <p className="am-demo-card-meta">DAM is temporarily unavailable. The live ticker will retry automatically.</p>}
            {liveFeed?.items?.length > 0 && (
              <div className="table-container">
                <table>
                  <thead>
                    <tr><th>Commodity</th><th>DAM ticker range</th><th>Change</th></tr>
                  </thead>
                  <tbody>
                    {liveFeed.items.map(item => (
                      <tr key={item.commodity}>
                        <td><strong>{item.commodity}</strong></td>
                        <td>৳{item.min_price.toLocaleString()} – ৳{item.max_price.toLocaleString()}</td>
                        <td>{item.change_pct == null ? '—' : `${item.change_pct > 0 ? '+' : ''}${item.change_pct.toFixed(2)}%`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="am-demo-card-meta am-demo-live-feed-note">
              {liveFeed?.scope_note || 'This official ticker does not specify market, price type, or unit. Treat it as a headline snapshot, not a district-specific transaction price. DAM publishes daily; five-minute checks display updates when DAM posts them.'}
              {' '}<a href={liveFeed?.source_url || 'https://market.dam.gov.bd/?L=E'} target="_blank" rel="noreferrer">Open DAM source</a>
            </p>
          </div>
        </div>
      </div>

      {/* ===== PROBLEM / SOLUTION ===== */}
      <div className="am-section am-reveal">
        <div className="am-section-head">
          <div className="am-section-eyebrow">The gap we close</div>
          <h2>From a broken chain to a direct line</h2>
          <p className="am-section-sub">Nine everyday frictions in Bangladesh's crop trade — and what replaces each one.</p>
        </div>
        <div className="am-flip-grid">
          {gapRows.map((row, i) => (
            <div key={i} className="am-flip-card">
              <div className="am-flip-inner">
                <div className="am-flip-front">
                  <div className="am-flip-top">
                    <div className="am-flip-icon-circle">⚠️</div>
                    <div className="am-flip-num">{String(i + 1).padStart(2, '0')}</div>
                  </div>
                  <span className="am-flip-tag tag-problem">Traditional Issue</span>
                  <p>{row.problem}</p>
                </div>
                <div className="am-flip-back">
                  <div className="am-flip-top">
                    <div className="am-flip-icon-circle-success">✅</div>
                  </div>
                  <span className="am-flip-tag tag-solution">AgroMitra Solution</span>
                  <p>{row.solution}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 1. LOCAL WEATHER & FARM ADVISORY — live from OpenWeatherMap */}
      <section className="am-section am-reveal">
        <div className="am-section-head">
          <span className="am-section-eyebrow">Live local conditions</span>
          <h2>🌦️ Weather & Farm Advisory</h2>
          <p className="am-section-sub">Current conditions and practical weather alerts for districts across Bangladesh.</p>
        </div>

        <div className="am-weather-panel">
          <div className="am-weather-toolbar">
            <label className="am-weather-controls-label" htmlFor="home-weather-district">
              📍 Weather for
            </label>
            <select
              id="home-weather-district"
              className="am-demo-select am-weather-select"
              value={weatherDistrict}
              onChange={e => setWeatherDistrict(e.target.value)}
            >
              {DEMO_DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
            <button
              type="button"
              className="am-weather-refresh"
              onClick={() => setWeatherRefresh(value => value + 1)}
              disabled={weatherLoading}
            >
              {weatherLoading ? '⏳ Updating…' : '🔄 Refresh'}
            </button>
          </div>

          {weatherLoading && (
            <div className="am-demo-loading" role="status">
              <span className="am-demo-spinner" />
              Checking live conditions in {weatherDistrict}…
            </div>
          )}

          {weatherError && !weatherLoading && (
            <div className="am-demo-error" role="alert">
              ⚠️ Could not load weather for {weatherDistrict}. Please try refreshing.
            </div>
          )}

          {weather && !weatherLoading && !weatherError && (
            <>
              <div className="am-weather-current">
                <div className="am-weather-summary">
                  <div className="am-weather-summary-icon" aria-hidden="true">
                    {getWeatherIcon(weather.condition)}
                  </div>
                  <div className="am-weather-summary-main">
                    <span className="am-weather-location">📍 {weather.district}, Bangladesh</span>
                    <div className="am-weather-temperature">
                      {weather.temperature_c ?? '—'}<span>°C</span>
                    </div>
                    <span className="am-weather-description">
                      {weather.condition}
                      {weather.feels_like_c != null && ` · Feels like ${weather.feels_like_c}°C`}
                    </span>
                  </div>
                  <span className={`am-weather-status${weather.has_alert ? ' is-alert' : ''}`}>
                    {weather.has_alert ? '⚠️ Advisory' : '✅ No active alerts'}
                  </span>
                </div>

                <div className="am-weather-metrics">
                  {[
                    { icon: '🌡️', label: 'Temperature range', value: weather.min_temp_c != null && weather.max_temp_c != null ? `${weather.min_temp_c}° – ${weather.max_temp_c}°C` : null },
                    { icon: '💧', label: 'Humidity', value: weather.humidity_pct != null ? `${weather.humidity_pct}%` : null, featured: true },
                    { icon: '💨', label: 'Wind', value: weather.wind_speed_ms != null ? `${weather.wind_speed_ms} m/s${getWindDirection(weather.wind_direction_deg) ? ` ${getWindDirection(weather.wind_direction_deg)}` : ''}` : null, featured: true },
                    { icon: '🌬️', label: 'Wind gust', value: weather.wind_gust_ms != null ? `${weather.wind_gust_ms} m/s` : null },
                    { icon: '☁️', label: 'Cloud cover', value: weather.clouds_pct != null ? `${weather.clouds_pct}%` : null },
                    { icon: '👁️', label: 'Visibility', value: weather.visibility_km != null ? `${weather.visibility_km} km` : null },
                    { icon: '🧭', label: 'Pressure', value: weather.pressure_hpa != null ? `${weather.pressure_hpa} hPa` : null },
                    { icon: '🌅', label: 'Sunrise · Sunset', value: weather.sunrise_unix && weather.sunset_unix ? `${formatWeatherTime(weather.sunrise_unix)} · ${formatWeatherTime(weather.sunset_unix)}` : null },
                  ].filter(item => item.value != null).map(item => (
                    <div className={`am-weather-metric${item.featured ? ' is-featured' : ''}`} key={item.label}>
                      <span className="am-weather-metric-label"><span aria-hidden="true">{item.icon}</span>{item.label}</span>
                      <strong>{item.value}</strong>
                    </div>
                  ))}
                </div>
              </div>

              <div className={`am-weather-advisory${weather.has_alert ? ' is-alert' : ''}`} role={weather.has_alert ? 'alert' : 'status'}>
                <span className="am-weather-advisory-icon" aria-hidden="true">{weather.has_alert ? '⚠️' : '✅'}</span>
                <div>
                  <strong>
                    {weather.has_alert
                      ? weather.alert_title || 'Weather advisory'
                      : 'No active weather alerts'}
                  </strong>
                  {weather.has_alert && weather.alert_message && <p>{weather.alert_message}</p>}
                </div>
              </div>

              <div className="am-weather-footer">
                <span>{weather.alert_source}</span>
                {weatherUpdatedAt && (
                  <span>Updated {weatherUpdatedAt.toLocaleTimeString('en-BD', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Dhaka' })} (Bangladesh time)</span>
                )}
              </div>
            </>
          )}
        </div>
      </section>

      {/* 2. REAL-TIME MARKET PRICE — live from our backend (per-kg converted to per-maund) */}
      <section className="am-section">
        <div className="am-section-head">
          <span className="am-section-eyebrow">Saved Market Data</span>
          <h2>📊 Current Market Rates (Today's Wholesale Prices)</h2>
          <p className="am-section-sub">These rates come from AgroMitra's imported price history and update when new data is added. See the official DAM ticker above for its current headline prices.</p>
        </div>

        {marketLoading && (
          <div className="am-demo-loading">
            <span className="am-demo-spinner" />
            Loading today's market rates…
          </div>
        )}

        {marketError && !marketLoading && (
          <div className="am-demo-error">⚠️ Could not load market prices right now.</div>
        )}

        {!marketLoading && !marketError && marketRows.length > 0 && (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Crop Name</th>
                  <th>District</th>
                  <th>Price (per Maund)</th>
                  <th>Price Range</th>
                  <th>Range Signal</th>
                </tr>
              </thead>
              <tbody>
                {marketRows.map((r, i) => (
                  <tr key={i}>
                    <td><strong>{CROP_EMOJI[r.crop] || '🌿'} {r.crop}</strong></td>
                    <td>{r.district}</td>
                    <td>৳{r.perMaund.toLocaleString()}</td>
                    <td style={{ fontSize: 13, color: 'var(--gray)' }}>৳{r.minPerMaund.toLocaleString()} – ৳{r.maxPerMaund.toLocaleString()}</td>
                    <td>
                      <span className={`badge ${r.status === 'High Demand' ? 'badge-green' : r.status === 'Ample Stock' ? 'badge-orange' : 'badge-blue'}`}>
                        {r.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!marketLoading && !marketError && marketRows.length === 0 && (
          <div style={{ textAlign: 'center', padding: 30, color: 'var(--gray)' }}>No market price data available right now.</div>
        )}
      </section>

      {/* 3. REGIONAL SOWING CALENDAR — live from our backend, derived from CROP_DB.best_months */}
      <section className="am-section">
        <div className="am-section-head">
          <span className="am-section-eyebrow">Cultivation Guide</span>
          <h2>📅 Regional Sowing Calendar ({calendar?.month_name || 'This Month'})</h2>
          <p className="am-section-sub">Plant the right crop at the right time to maximize seasonal yield.</p>
        </div>

        {calendarLoading && (
          <div className="am-demo-loading">
            <span className="am-demo-spinner" />
            Building this month's sowing calendar…
          </div>
        )}

        {calendarError && !calendarLoading && (
          <div className="am-demo-error">⚠️ Could not load the sowing calendar right now.</div>
        )}

        {!calendarLoading && !calendarError && calendar?.crops?.length > 0 && (
          <div className="grid-3">
            {calendar.crops.map((c, i) => (
              <div className="card" key={i}>
                <div className="card-title">{CROP_EMOJI[c.crop] || '🌿'} {c.crop} ({c.name_bn})</div>
                <div className="form-group" style={{ marginBottom: '8px' }}>
                  <span className="form-label">Grow duration: {c.grow_days} days • {c.difficulty}</span>
                </div>
                <p style={{ fontSize: '13px', color: 'var(--gray)', lineHeight: '1.5' }}>
                  Best suited to {c.soil_types.join(', ')} soil, with {c.water_need.toLowerCase()} water needs.
                  {c.districts?.length > 0 && ` Commonly grown in ${c.districts.slice(0, 3).join(', ')}.`}
                </p>
                <div style={{ marginTop: '12px' }}>
                  <span className={`badge ${c.market_demand === 'Very High' ? 'badge-green' : c.market_demand === 'High' ? 'badge-blue' : 'badge-orange'}`}>
                    Demand: {c.market_demand}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {!calendarLoading && !calendarError && calendar && calendar.crops?.length === 0 && (
          <div style={{ textAlign: 'center', padding: 30, color: 'var(--gray)' }}>
            No recommended crops for {calendar.month_name} in our current database.
          </div>
        )}
      </section>

      {/* 5. PROJECT ROADMAP & TECH STACK — intentionally static, descriptive content */}
      <section className="am-section" style={{ borderTop: '1px solid var(--gray-light)', paddingTop: '50px' }}>
        <div className="am-section-head">
          <span className="am-section-eyebrow">Technical Architecture</span>
          <h2>⚙️ Project Specifications & Tech Stack</h2>
          <p className="am-section-sub">UU | Department of Computer Science & Engineering</p>
        </div>

        <div className="grid-3" style={{ textAlign: 'center' }}>
          <div className="card">
            <div style={{ fontSize: '32px', marginBottom: '10px' }}>💻</div>
            <h4 style={{ marginBottom: '6px' }}>Frontend Framework</h4>
            <p style={{ fontSize: '14px', color: 'var(--gray)', lineHeight: '1.6' }}>Built on <strong>React.js</strong> using modular, reusable components. Interacts with the backend via asynchronous <strong>Axios HTTP client</strong> requests, ensuring seamless page state changes without reloads.</p>
          </div>

          <div className="card" >
            <div style={{ fontSize: '32px', marginBottom: '10px' }}>⚡</div>
            <h3 style={{ fontSize: '18px', marginBottom: '8px' }}>FastAPI Backend</h3>
            <p style={{ fontSize: '14px', color: 'var(--gray)', lineHeight: '1.6' }}>
              Powered by an asynchronous <strong>Python FastAPI</strong> REST server. Handles machine learning model execution (Prophet + XGBoost) and performs rapid request routing using type-safe Pydantic models.
            </p>
          </div>

          <div className="card">
            <div style={{ fontSize: '32px', marginBottom: '10px' }}>🧠</div>
            <h4 style={{ marginBottom: '6px' }}>Core Algorithms</h4>
            <p style={{ fontSize: '14px', color: 'var(--gray)', lineHeight: '1.6' }}>
              Employs a knowledge-based <strong>Rule-Based Crop Recommendation System</strong> that filters optimal crops by season, budget, and market trends. Powered by a <strong>Regional Soil Profile Mapping Engine</strong> that parses static district-wise soil matrices (N-P-K baselines and soil textures) without requiring live hardware testing.
            </p>
          </div>
        </div>
      </section>
      {/* ===== HOW IT WORKS ===== */}
      <section className="am-section am-reveal">
        <div className="am-section-head">
          <div className="am-section-eyebrow">Simple & Transparent</div>
          <h2>How AgroMitra Works</h2>
          <p className="am-section-sub">From harvest to payment in 4 simple steps.</p>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 24, position: 'relative' }}>
          {[
            { step: '01', icon: '👨‍🌾', title: 'Farmer Lists Crop', desc: 'Farmer registers, lists produce with price, quantity, quality grade and photos.' },
            { step: '02', icon: '🛒', title: 'Buyer Places Order', desc: 'Buyer browses verified listings, checks AI fair price, and places order securely.' },
            { step: '03', icon: '🔒', title: 'Payment in Escrow', desc: 'bKash/Nagad payment is held safely in AgroMitra escrow — neither party can misuse it.' },
            { step: '04', icon: '✅', title: 'Delivery & Release', desc: 'Farmer delivers, buyer confirms receipt, escrow releases funds instantly to farmer.' },
          ].map((s, i) => (
            <div key={i} style={{
              background: 'white', borderRadius: 12, padding: 28,
              boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
              borderTop: '4px solid var(--green)', position: 'relative'
            }}>
              <div style={{
                position: 'absolute', top: -16, left: 24,
                background: 'var(--green-dark)', color: 'white',
                fontWeight: 800, fontSize: 13, padding: '4px 12px',
                borderRadius: 20
              }}>Step {s.step}</div>
              <div style={{ fontSize: 40, marginBottom: 14, marginTop: 8 }}>{s.icon}</div>
              <h3 style={{ fontSize: 17, fontWeight: 700, marginBottom: 8, color: 'var(--gray-dark)' }}>{s.title}</h3>
              <p style={{ fontSize: 14, color: 'var(--gray)', lineHeight: 1.6 }}>{s.desc}</p>
              {i < 3 && (
                <div style={{
                  position: 'absolute', right: -12, top: '50%',
                  transform: 'translateY(-50%)',
                  fontSize: 20, color: 'var(--green-light)', zIndex: 1,
                  display: 'none' // hidden on mobile, shown on desktop via CSS
                }}>→</div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* ===== TESTIMONIALS ===== */}
      <section className="am-section am-reveal">
        <div className="am-section-head">
          <div className="am-section-eyebrow">Farmer & Buyer Stories</div>
          <h2>Real impact, real people</h2>
          <p className="am-section-sub">How AgroMitra is changing lives across Bangladesh.</p>
        </div>

        {testimonialsLoading && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20 }}>
            {[1, 2, 3].map(i => (
              <div key={i} style={{ background: 'white', borderRadius: 12, padding: 24, boxShadow: '0 2px 12px rgba(0,0,0,0.08)', height: 180, opacity: 0.5 }} />
            ))}
          </div>
        )}

        {!testimonialsLoading && testimonialsError && (
          <p style={{ textAlign: 'center', color: 'var(--gray)' }}>এই মুহূর্তে stories লোড করা যাচ্ছে না।</p>
        )}

        {!testimonialsLoading && !testimonialsError && testimonials.length === 0 && (
          <p style={{ textAlign: 'center', color: 'var(--gray)' }}>এখনো কোনো story approve হয়নি — প্রথম story-টা আপনিই দিন!</p>
        )}

        {!testimonialsLoading && !testimonialsError && testimonials.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20 }}>
            {testimonials.map((t) => (
              <div key={t.testimonial_id} style={{
                background: 'white', borderRadius: 12, padding: 24,
                boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
                borderLeft: '4px solid var(--green)',
                display: 'flex', flexDirection: 'column', gap: 12
              }}>
                <div style={{ fontSize: 24 }}>{'⭐'.repeat(t.rating)}</div>
                <p style={{ fontSize: 14, color: 'var(--gray-dark)', lineHeight: 1.7, fontStyle: 'italic' }}>
                  "{t.quote}"
                </p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 'auto' }}>
                  {t.profile_photo_url ? (
                    <img
                      src={resolveImageUrl(t.profile_photo_url)}
                      alt={t.name}
                      style={{ width: 40, height: 40, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
                      onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'inline' }}
                    />
                  ) : null}
                  <span style={{ fontSize: 32, display: t.profile_photo_url ? 'none' : 'inline' }}>{roleAvatar(t.role)}</span>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>{t.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--gray)' }}>{t.role}{t.district ? `, ${t.district}` : ''}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Share your story CTA — only for logged-in users */}
        <div style={{ textAlign: 'center', marginTop: 28 }}>
          {!currentUser && (
            <p style={{ color: 'var(--gray)', fontSize: 14 }}>
              আপনারও কোনো experience আছে? <Link to="/auth" style={{ marginTop: 4, color: 'var(--green)', borderColor: 'var(--green)', fontWeight: 600, padding: '5px 10px', border: '1px solid var(--green)', borderWidth: 2, borderRadius: 8, cursor: 'pointer', background: 'white', textDecoration: 'none' }}> Login করে</Link> নিজের story শেয়ার করুন।
            </p>
          )}
          {currentUser && myTestimonial && (
            <p style={{ color: 'var(--gray)', fontSize: 14 }}>
              {myTestimonial.is_approved
                ? '✅ আপনার story এখানে দেখানো হচ্ছে। ধন্যবাদ!'
                : '⏳ আপনার story জমা হয়েছে, admin approve করার অপেক্ষায় আছে।'}
              {' '}
              <button onClick={() => { setShowTestimonialForm(v => !v); setTestimonialQuote(myTestimonial.quote); setTestimonialRating(myTestimonial.rating) }}
                style={{ background: 'none', border: 'none', color: 'var(--green)', fontWeight: 600, cursor: 'pointer', textDecoration: 'underline' }}>
                Edit করুন
              </button>
            </p>
          )}
          {currentUser && !myTestimonial && !showTestimonialForm && (
            <button className="am-btn am-btn-outline" onClick={() => setShowTestimonialForm(true)} style={{ marginTop: 12, color: 'var(--green)', borderColor: 'var(--green)', borderWidth: 3, fontWeight: 600, padding: '10px 20px', fontSize: 14, borderRadius: 8, cursor: 'pointer', }}>
              ✍️ Share Your Story
            </button>
          )}

          {currentUser && showTestimonialForm && (
            <form onSubmit={handleTestimonialSubmit} style={{
              maxWidth: 480, margin: '20px auto 0', background: 'white', borderRadius: 12,
              padding: 24, boxShadow: '0 2px 12px rgba(0,0,0,0.08)', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 14
            }}>
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Rating</label>
                <div style={{ display: 'flex', gap: 4 }}>
                  {[1, 2, 3, 4, 5].map(n => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setTestimonialRating(n)}
                      aria-label={`${n} star`}
                      style={{
                        background: 'none', border: 'none', padding: 4,
                        fontSize: 26, lineHeight: 1, cursor: 'pointer',
                        opacity: n <= testimonialRating ? 1 : 0.3,
                      }}
                    >
                      ⭐
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>আপনার feedback</label>
                <textarea
                  value={testimonialQuote}
                  onChange={(e) => setTestimonialQuote(e.target.value)}
                  maxLength={500}
                  rows={4}
                  placeholder="AgroMitra ব্যবহার করে আপনার অভিজ্ঞতা লিখুন..."
                  style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', fontFamily: 'inherit', fontSize: 14, resize: 'vertical' }}
                />
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="submit" className="am-btn am-btn-primary" disabled={testimonialSubmitting}>
                  {testimonialSubmitting ? 'জমা হচ্ছে...' : 'জমা দিন'}
                </button>
                <button type="button" className="am-btn am-btn-outline" onClick={() => setShowTestimonialForm(false)}>বাতিল</button>
              </div>
            </form>
          )}
        </div>
      </section>
      {/* ===== TEAM ===== */}
      <TeamSection />

      {/* ===== CTA ===== */}
      <div className="am-section am-reveal">
        <div className="am-cta">
          <h2>Ready to transform Bangladeshi agriculture?</h2>
          <p>Join thousands of farmers and smart buyers already using AgroMitra</p>
          <div className="am-hero-btns">
            <Link to="/farmer" className="am-btn am-btn-primary">Get Started as Farmer</Link>
            <Link to="/buyer" className="am-btn am-btn-outline">Browse Marketplace</Link>
          </div>
        </div>
      </div>
      {/* ===== FOOTER ===== */}
      <footer style={{
        background: 'var(--green-dark)', color: 'rgba(255,255,255,0.85)',
        padding: '48px 24px 24px', marginTop: 60
      }}>
        <div style={{ maxWidth: 1200, margin: '0 auto' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 32, marginBottom: 40 }}>

            {/* Brand */}
            <div>
              <div style={{ fontSize: 22, fontWeight: 800, color: 'white', marginBottom: 10 }}>🌾 AgroMitra</div>
              <p style={{ fontSize: 13, lineHeight: 1.7, opacity: 0.8 }}>
                AI-powered agricultural marketplace connecting Bangladeshi farmers directly with buyers.
                Fair prices. Zero middlemen. Secure payments.
              </p>
            </div>

            {/* Platform */}
            <div>
              <div style={{ fontWeight: 700, color: 'white', marginBottom: 12, fontSize: 14 }}>Platform</div>
              {[
                ['👨‍🌾 Farmer Dashboard', '/farmer'],
                ['🛒 Buyer Marketplace', '/buyer'],
                ['🛡️ Admin Panel', '/admin'],
                ['🔐 Login / Register', '/auth'],
              ].map(([label, path], i) => (
                <div key={i} style={{ marginBottom: 8 }}>
                  <Link to={path} style={{ color: 'rgba(255,255,255,0.75)', fontSize: 13, textDecoration: 'none' }}
                    onMouseOver={e => e.target.style.color = 'white'}
                    onMouseOut={e => e.target.style.color = 'rgba(255,255,255,0.75)'}
                  >{label}</Link>
                </div>
              ))}
            </div>

            {/* AI Features */}
            <div>
              <div style={{ fontWeight: 700, color: 'white', marginBottom: 12, fontSize: 14 }}>AI Features</div>
              {[
                '🤖 Price Prediction (Prophet + XGBoost)',
                '📊 Demand Forecasting (LSTM)',
                '🌱 Crop Recommendation',
                '💰 Fair Price Analysis',
                '🌤️ Weather Alerts',
                '📅 Sowing Calendar',
              ].map((f, i) => (
                <div key={i} style={{ fontSize: 13, color: 'rgba(255,255,255,0.7)', marginBottom: 6 }}>{f}</div>
              ))}
            </div>

            {/* Tech Stack */}
            <div>
              <div style={{ fontWeight: 700, color: 'white', marginBottom: 12, fontSize: 14 }}>Tech Stack</div>
              {[
                '⚛️ React.js + Vite',
                '⚡ FastAPI (Python)',
                '🗄️ PostgreSQL',
                '🔐 JWT Authentication',
                '💚 bKash / Nagad Escrow',
                '🌐 OpenWeatherMap API',
              ].map((t, i) => (
                <div key={i} style={{ fontSize: 13, color: 'rgba(255,255,255,0.7)', marginBottom: 6 }}>{t}</div>
              ))}
            </div>
          </div>

          {/* Bottom bar */}
          <div style={{
            borderTop: '1px solid rgba(255,255,255,0.15)',
            paddingTop: 20, display: 'flex',
            justifyContent: 'space-between', alignItems: 'center',
            flexWrap: 'wrap', gap: 12
          }}>
            <div style={{ fontSize: 13, opacity: 0.7 }}>
              © 2026 AgroMitra · Uttara University, CSE Department · Final Year Project
            </div>
            <div style={{ fontSize: 13, opacity: 0.7 }}>
              Developed by <strong style={{ color: 'white' }}>Md Lal Chand Ali</strong> · Supervised by <strong style={{ color: 'white' }}>Md. Ashraful Kabir</strong>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default Home
