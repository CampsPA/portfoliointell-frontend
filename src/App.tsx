import { useState, useEffect, createContext, useContext, useCallback } from "react";
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, ReferenceLine, Legend,
  LineChart, Line
} from "recharts";

// ─── CONFIG ─────────────────────────────────────────────────────────────────

const API_BASE = (typeof import.meta !== "undefined" && (import.meta as any).env?.VITE_API_URL) || "http://localhost:8000";

// ─── TYPES ──────────────────────────────────────────────────────────────────

interface User { id: number; email: string; first_name: string; last_name: string; created_at: string; }
interface Portfolio { id: number; name: string; description?: string; user_id: number; created_at: string; }
interface Holding { id: number; ticker: string; num_shares: number; average_cost: number; portfolio_id: number; created_at: string; }
interface TickerMetric { id: number; ticker: string; current_price: number; position_value: number; weight: number; annualized_return: number; annualized_volatility: number; sharpe_ratio: number; max_drawdown: number; }
interface OptimizedAllocation { id: number; ticker: string; current_weight: number; optimized_weight: number; min_vol_weight: number; }
interface AnalysisResult {
  id: number; portfolio_id: number; calculated_at: string; total_value: number; total_cost: number;
  unrealized_profit_loss: number; annualized_return: number; annualized_volatility: number;
  sharpe_ratio: number; max_drawdown: number;
  ticker_metrics: TickerMetric[]; optimized_allocations: OptimizedAllocation[];
}
interface AuthToken { access_token: string; token_type: string; }

// ─── API CLIENT ─────────────────────────────────────────────────────────────

function getToken(): string | null { return sessionStorage.getItem("jwt_token"); }
function setToken(token: string): void { sessionStorage.setItem("jwt_token", token); }
function clearToken(): void { sessionStorage.removeItem("jwt_token"); }

async function apiFetch<T>(path: string, options: RequestInit = {}, auth = true): Promise<T> {
  const headers: Record<string, string> = { ...(options.headers as Record<string, string>) };
  if (!(options.body instanceof URLSearchParams)) headers["Content-Type"] = "application/json";
  if (auth) { const token = getToken(); if (token) headers["Authorization"] = `Bearer ${token}`; }
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!res.ok) { const err = await res.json().catch(() => ({ detail: "Request failed" })); throw new Error(err.detail || `HTTP ${res.status}`); }
  if (res.status === 204) return undefined as T;
  return res.json();
}

const api = {
  login: (email: string, password: string) => {
    const form = new URLSearchParams();
    form.append("username", email); form.append("password", password);
    return apiFetch<AuthToken>("/auth/login", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form }, false);
  },
  register: (email: string, password: string, first_name: string, last_name: string) =>
    apiFetch<User>("/auth/register", { method: "POST", body: JSON.stringify({ email, password, first_name, last_name }) }, false),
  getPortfolios: () => apiFetch<Portfolio[]>("/portfolios"),
  createPortfolio: (name: string, description?: string) => apiFetch<Portfolio>("/portfolios", { method: "POST", body: JSON.stringify({ name, description }) }),
  deletePortfolio: (id: number) => apiFetch<void>(`/portfolios/${id}`, { method: "DELETE" }),
  getHoldings: (portfolioId: number) => apiFetch<Holding[]>(`/portfolios/${portfolioId}/holdings`),
  addHolding: (portfolioId: number, ticker: string, num_shares: number, average_cost?: number) =>
    apiFetch<Holding>(`/portfolios/${portfolioId}/holdings`, { method: "POST", body: JSON.stringify({ ticker, num_shares, average_cost }) }),
  deleteHolding: (portfolioId: number, holdingId: number) => apiFetch<void>(`/portfolios/${portfolioId}/holdings/${holdingId}`, { method: "DELETE" }),
  analyzePortfolio: (portfolioId: number) => apiFetch<AnalysisResult>(`/portfolios/${portfolioId}/analyze`, { method: "POST" }),
  getAnalysis: (portfolioId: number) => apiFetch<AnalysisResult>(`/portfolios/${portfolioId}/analysis`),
  getAnalysisHistory: (portfolioId: number) => apiFetch<AnalysisResult[]>(`/portfolios/${portfolioId}/analysis/history`),
};

// ─── AUTH CONTEXT ────────────────────────────────────────────────────────────

interface AuthCtx { isAuthed: boolean; login: (e: string, p: string) => Promise<void>; logout: () => void; }
const AuthContext = createContext<AuthCtx>({ isAuthed: false, login: async () => {}, logout: () => {} });
function useAuth() { return useContext(AuthContext); }

// ─── ROUTER ──────────────────────────────────────────────────────────────────

function useRoute() {
  const [route, setRoute] = useState(window.location.hash || "#/login");
  useEffect(() => {
    const handler = () => setRoute(window.location.hash || "#/login");
    window.addEventListener("hashchange", handler);
    return () => window.removeEventListener("hashchange", handler);
  }, []);
  const navigate = (path: string) => { window.location.hash = path; };
  return { route, navigate };
}

// ─── GLOBAL STYLES ───────────────────────────────────────────────────────────

const globalStyles = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Mono:ital,wght@0,300;0,400;0,500;1,300&family=Syne:wght@400;600;700;800&display=swap');
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  :root {
    --bg: #090d12; --surface: #0e1520; --border: #1a2535; --muted: #2a3a52;
    --text: #e2ecf8; --subtle: #6b82a0; --accent: #00d4a0; --accent2: #0088ff;
    --danger: #ff4d6d; --warn: #ffb347;
    --font-ui: 'Syne', sans-serif; --font-mono: 'DM Mono', monospace;
  }
  html, body, #root { height: 100%; }
  body { background: var(--bg); color: var(--text); font-family: var(--font-mono); font-size: 14px; line-height: 1.6; -webkit-font-smoothing: antialiased; }
  a { color: var(--accent); text-decoration: none; }
  button { font-family: var(--font-mono); cursor: pointer; border: none; outline: none; }
  input, textarea { font-family: var(--font-mono); background: var(--surface); border: 1px solid var(--border); color: var(--text); border-radius: 6px; padding: 10px 14px; font-size: 14px; width: 100%; transition: border-color 0.15s; }
  input:focus, textarea:focus { outline: none; border-color: var(--accent); box-shadow: 0 0 0 2px rgba(0,212,160,0.12); }
  ::-webkit-scrollbar { width: 6px; height: 6px; }
  ::-webkit-scrollbar-track { background: var(--bg); }
  ::-webkit-scrollbar-thumb { background: var(--muted); border-radius: 3px; }
  @keyframes fadeUp { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
  @keyframes spin { to { transform: rotate(360deg); } }
  .anim-fade-up { animation: fadeUp 0.4s ease forwards; }
  .anim-fade-up-d1 { animation: fadeUp 0.4s 0.08s ease both; }
  .anim-fade-up-d2 { animation: fadeUp 0.4s 0.16s ease both; }
  .anim-fade-up-d3 { animation: fadeUp 0.4s 0.24s ease both; }
`;

const CHART_COLORS = ["#00d4a0","#0088ff","#ffb347","#ff4d6d","#a78bfa","#34d399","#f472b6","#60a5fa","#fb923c","#4ade80"];

// ─── SHARED COMPONENTS ───────────────────────────────────────────────────────

function InjectStyles() {
  useEffect(() => {
    const el = document.createElement("style");
    el.textContent = globalStyles;
    document.head.appendChild(el);
    return () => { document.head.removeChild(el); };
  }, []);
  return null;
}

function Spinner() {
  return <div style={{ width: 20, height: 20, borderRadius: "50%", border: "2px solid var(--muted)", borderTopColor: "var(--accent)", animation: "spin 0.7s linear infinite", display: "inline-block" }} />;
}

function Btn({ children, onClick, variant = "primary", disabled = false, loading = false, size = "md", style: s }: {
  children: React.ReactNode; onClick?: () => void; variant?: "primary"|"ghost"|"danger"|"outline";
  disabled?: boolean; loading?: boolean; size?: "sm"|"md"; style?: React.CSSProperties;
}) {
  const base: React.CSSProperties = { display: "inline-flex", alignItems: "center", gap: 8, fontFamily: "var(--font-mono)", fontWeight: 500, borderRadius: 6, cursor: disabled || loading ? "not-allowed" : "pointer", transition: "all 0.15s", opacity: disabled ? 0.5 : 1, padding: size === "sm" ? "6px 12px" : "10px 20px", fontSize: size === "sm" ? 12 : 13, letterSpacing: "0.03em" };
  const variants: Record<string, React.CSSProperties> = { primary: { background: "var(--accent)", color: "#000", fontWeight: 600 }, ghost: { background: "transparent", color: "var(--subtle)", border: "1px solid var(--border)" }, outline: { background: "transparent", color: "var(--accent)", border: "1px solid var(--accent)" }, danger: { background: "transparent", color: "var(--danger)", border: "1px solid var(--danger)" } };
  return <button style={{ ...base, ...variants[variant], ...s }} onClick={onClick} disabled={disabled || loading}>{loading ? <Spinner /> : children}</button>;
}

function Card({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 10, padding: 24, ...style }}>{children}</div>;
}

function Tag({ children, color = "accent" }: { children: React.ReactNode; color?: "accent"|"warn"|"danger" }) {
  const c: Record<string,string> = { accent: "var(--accent)", warn: "var(--warn)", danger: "var(--danger)" };
  return <span style={{ background: `${c[color]}18`, color: c[color], border: `1px solid ${c[color]}40`, borderRadius: 4, padding: "2px 8px", fontSize: 11, fontWeight: 500 }}>{children}</span>;
}

function MetricCard({ label, value, sub, color = "var(--text)" }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <Card style={{ padding: "18px 22px" }}>
      <div style={{ fontSize: 11, color: "var(--subtle)", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 8 }}>{label}</div>
      <div style={{ fontSize: 26, fontFamily: "var(--font-ui)", fontWeight: 700, color }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: "var(--subtle)", marginTop: 4 }}>{sub}</div>}
    </Card>
  );
}

function ErrorBanner({ msg }: { msg: string }) {
  return msg ? <div style={{ background: "rgba(255,77,109,0.1)", border: "1px solid rgba(255,77,109,0.3)", borderRadius: 6, padding: "10px 14px", color: "var(--danger)", fontSize: 13, marginBottom: 16 }}>⚠ {msg}</div> : null;
}

function Label({ children }: { children: React.ReactNode }) {
  return <label style={{ display: "block", fontSize: 11, letterSpacing: "0.07em", textTransform: "uppercase", color: "var(--subtle)", marginBottom: 6 }}>{children}</label>;
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <div style={{ fontSize: 11, color: "var(--subtle)", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 14 }}>{children}</div>;
}

function ChartTooltip({ active, payload, label, fmt }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 6, padding: "10px 14px", fontSize: 12 }}>
      {label && <div style={{ color: "var(--subtle)", marginBottom: 6 }}>{label}</div>}
      {payload.map((p: any, i: number) => (
        <div key={i} style={{ color: p.color || "var(--text)", marginBottom: 2 }}>{p.name}: {fmt ? fmt(p.value) : p.value}</div>
      ))}
    </div>
  );
}

// ─── CHARTS ──────────────────────────────────────────────────────────────────

function AllocationPieChart({ allocations }: { allocations: OptimizedAllocation[] }) {
  const currentData = allocations.map(a => ({ name: a.ticker, value: parseFloat((a.current_weight * 100).toFixed(2)) }));
  const optimizedData = allocations.map(a => ({ name: a.ticker, value: parseFloat((a.optimized_weight * 100).toFixed(2)) }));
  const label = ({ name, value }: any) => `${name} ${value}%`;
  return (
    <Card style={{ marginBottom: 24 }}>
      <SectionTitle>Portfolio Allocation — Current vs Max Sharpe</SectionTitle>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
        <div>
          <div style={{ fontSize: 12, color: "var(--subtle)", textAlign: "center", marginBottom: 8 }}>Current</div>
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie data={currentData} cx="50%" cy="50%" outerRadius={90} dataKey="value" label={label} labelLine={false}>
                {currentData.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
              </Pie>
              <Tooltip content={<ChartTooltip fmt={(v: number) => `${v}%`} />} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div>
          <div style={{ fontSize: 12, color: "var(--subtle)", textAlign: "center", marginBottom: 8 }}>Max Sharpe Optimized</div>
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie data={optimizedData} cx="50%" cy="50%" outerRadius={90} dataKey="value" label={label} labelLine={false}>
                {optimizedData.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
              </Pie>
              <Tooltip content={<ChartTooltip fmt={(v: number) => `${v}%`} />} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </Card>
  );
}

function AllocationBarChart({ allocations }: { allocations: OptimizedAllocation[] }) {
  const data = allocations.map(a => ({
    ticker: a.ticker,
    Current: parseFloat((a.current_weight * 100).toFixed(2)),
    "Max Sharpe": parseFloat((a.optimized_weight * 100).toFixed(2)),
    "Min Volatility": parseFloat((a.min_vol_weight * 100).toFixed(2)),
  }));
  return (
    <Card style={{ marginBottom: 24 }}>
      <SectionTitle>Current vs Optimized Weights</SectionTitle>
      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1a2535" vertical={false} />
          <XAxis dataKey="ticker" tick={{ fill: "#6b82a0", fontSize: 12 }} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={v => `${v}%`} tick={{ fill: "#6b82a0", fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip content={<ChartTooltip fmt={(v: number) => `${v}%`} />} />
          <Legend wrapperStyle={{ fontSize: 12, color: "#6b82a0" }} />
          <Bar dataKey="Current" fill="#0088ff" radius={[3,3,0,0]} />
          <Bar dataKey="Max Sharpe" fill="#00d4a0" radius={[3,3,0,0]} />
          <Bar dataKey="Min Volatility" fill="#ffb347" radius={[3,3,0,0]} />
        </BarChart>
      </ResponsiveContainer>
    </Card>
  );
}

function ReturnsBarChart({ tickerMetrics }: { tickerMetrics: TickerMetric[] }) {
  const data = tickerMetrics.map(tm => ({ ticker: tm.ticker, return: parseFloat((tm.annualized_return * 100).toFixed(2)) }));
  return (
    <Card style={{ marginBottom: 24 }}>
      <SectionTitle>Annualized Returns by Ticker</SectionTitle>
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1a2535" vertical={false} />
          <XAxis dataKey="ticker" tick={{ fill: "#6b82a0", fontSize: 12 }} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={v => `${v}%`} tick={{ fill: "#6b82a0", fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip content={<ChartTooltip fmt={(v: number) => `${v}%`} />} />
          <ReferenceLine y={0} stroke="#2a3a52" />
          <Bar dataKey="return" name="Ann. Return" radius={[3,3,0,0]}>
            {data.map((entry, i) => <Cell key={i} fill={entry.return >= 0 ? "#00d4a0" : "#ff4d6d"} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </Card>
  );
}

function VolatilityBarChart({ tickerMetrics }: { tickerMetrics: TickerMetric[] }) {
  const data = tickerMetrics.map(tm => ({ ticker: tm.ticker, volatility: parseFloat((tm.annualized_volatility * 100).toFixed(2)) }));
  const avg = data.reduce((s, d) => s + d.volatility, 0) / data.length;
  return (
    <Card style={{ marginBottom: 24 }}>
      <SectionTitle>Annualized Volatility by Ticker</SectionTitle>
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1a2535" vertical={false} />
          <XAxis dataKey="ticker" tick={{ fill: "#6b82a0", fontSize: 12 }} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={v => `${v}%`} tick={{ fill: "#6b82a0", fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip content={<ChartTooltip fmt={(v: number) => `${v}%`} />} />
          <ReferenceLine y={avg} stroke="#ffb347" strokeDasharray="4 4" label={{ value: "avg", fill: "#ffb347", fontSize: 10 }} />
          <Bar dataKey="volatility" name="Volatility" radius={[3,3,0,0]}>
            {data.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </Card>
  );
}

// ─── PERFORMANCE OVER TIME CHART ─────────────────────────────────────────────

function PerformanceLineChart({ history }: { history: AnalysisResult[] }) {
  const data = [...history]
    .sort((a, b) => new Date(a.calculated_at).getTime() - new Date(b.calculated_at).getTime())
    .map(a => ({
      date: new Date(a.calculated_at).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
      "Ann. Return": parseFloat((a.annualized_return * 100).toFixed(2)),
      "Volatility": parseFloat((a.annualized_volatility * 100).toFixed(2)),
      "Sharpe Ratio": parseFloat(a.sharpe_ratio.toFixed(3)),
      "Total Value": parseFloat(a.total_value.toFixed(2)),
    }));
  return (
    <Card style={{ marginBottom: 24 }}>
      <SectionTitle>Performance Over Time</SectionTitle>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
        <div>
          <div style={{ fontSize: 12, color: "var(--subtle)", marginBottom: 8 }}>Portfolio Value ($)</div>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={data} margin={{ top: 4, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1a2535" vertical={false} />
              <XAxis dataKey="date" tick={{ fill: "#6b82a0", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={v => `$${v.toLocaleString()}`} tick={{ fill: "#6b82a0", fontSize: 10 }} axisLine={false} tickLine={false} width={70} />
              <Tooltip content={<ChartTooltip fmt={(v: number) => `$${v.toLocaleString()}`} />} />
              <Line type="monotone" dataKey="Total Value" stroke="#00d4a0" strokeWidth={2} dot={{ fill: "#00d4a0", r: 4 }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div>
          <div style={{ fontSize: 12, color: "var(--subtle)", marginBottom: 8 }}>Sharpe Ratio</div>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={data} margin={{ top: 4, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1a2535" vertical={false} />
              <XAxis dataKey="date" tick={{ fill: "#6b82a0", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "#6b82a0", fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip />} />
              <ReferenceLine y={1} stroke="#ffb347" strokeDasharray="4 4" label={{ value: "target", fill: "#ffb347", fontSize: 10 }} />
              <Line type="monotone" dataKey="Sharpe Ratio" stroke="#0088ff" strokeWidth={2} dot={{ fill: "#0088ff", r: 4 }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div>
          <div style={{ fontSize: 12, color: "var(--subtle)", marginBottom: 8 }}>Annualized Return (%)</div>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={data} margin={{ top: 4, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1a2535" vertical={false} />
              <XAxis dataKey="date" tick={{ fill: "#6b82a0", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={v => `${v}%`} tick={{ fill: "#6b82a0", fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip fmt={(v: number) => `${v}%`} />} />
              <ReferenceLine y={0} stroke="#2a3a52" />
              <Line type="monotone" dataKey="Ann. Return" stroke="#00d4a0" strokeWidth={2} dot={{ fill: "#00d4a0", r: 4 }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div>
          <div style={{ fontSize: 12, color: "var(--subtle)", marginBottom: 8 }}>Volatility (%)</div>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={data} margin={{ top: 4, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1a2535" vertical={false} />
              <XAxis dataKey="date" tick={{ fill: "#6b82a0", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={v => `${v}%`} tick={{ fill: "#6b82a0", fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip fmt={(v: number) => `${v}%`} />} />
              <Line type="monotone" dataKey="Volatility" stroke="#ffb347" strokeWidth={2} dot={{ fill: "#ffb347", r: 4 }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </Card>
  );
}

// ─── ANALYSIS HISTORY TABLE ───────────────────────────────────────────────────

function AnalysisHistoryTable({ history, onSelect, selectedId }: {
  history: AnalysisResult[]; onSelect: (a: AnalysisResult) => void; selectedId: number;
}) {
  const sorted = [...history].sort((a, b) => new Date(b.calculated_at).getTime() - new Date(a.calculated_at).getTime());
  const pct = (n: number) => `${(n * 100).toFixed(2)}%`;
  const usd = (n: number) => `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return (
    <Card style={{ marginBottom: 24, padding: 0 }}>
      <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--border)" }}>
        <SectionTitle>Analysis History — click a row to view details</SectionTitle>
      </div>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ borderBottom: "1px solid var(--border)" }}>
            {["Date","Total Value","Ann. Return","Volatility","Sharpe","Max Drawdown","P&L"].map(h => (
              <th key={h} style={{ padding: "12px 16px", textAlign: "left", fontSize: 10, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--subtle)", fontWeight: 500 }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((a, i) => (
            <tr key={a.id} onClick={() => onSelect(a)}
              style={{ borderBottom: i < sorted.length - 1 ? "1px solid var(--border)" : "none", cursor: "pointer", background: a.id === selectedId ? "rgba(0,212,160,0.06)" : "transparent", transition: "background 0.1s" }}
              onMouseEnter={e => { if (a.id !== selectedId) e.currentTarget.style.background = "rgba(255,255,255,0.02)"; }}
              onMouseLeave={e => { e.currentTarget.style.background = a.id === selectedId ? "rgba(0,212,160,0.06)" : "transparent"; }}>
              <td style={{ padding: "12px 16px", color: a.id === selectedId ? "var(--accent)" : "var(--text)", fontWeight: a.id === selectedId ? 600 : 400 }}>
                {new Date(a.calculated_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                {i === 0 && <span style={{ marginLeft: 8, fontSize: 10, color: "var(--accent)", border: "1px solid var(--accent)", borderRadius: 3, padding: "1px 5px" }}>LATEST</span>}
              </td>
              <td style={{ padding: "12px 16px" }}>{usd(a.total_value)}</td>
              <td style={{ padding: "12px 16px", color: a.annualized_return >= 0 ? "var(--accent)" : "var(--danger)" }}>{pct(a.annualized_return)}</td>
              <td style={{ padding: "12px 16px", color: "var(--warn)" }}>{pct(a.annualized_volatility)}</td>
              <td style={{ padding: "12px 16px" }}>{a.sharpe_ratio.toFixed(3)}</td>
              <td style={{ padding: "12px 16px", color: "var(--danger)" }}>{pct(a.max_drawdown)}</td>
              <td style={{ padding: "12px 16px", color: a.unrealized_profit_loss >= 0 ? "var(--accent)" : "var(--danger)" }}>{usd(a.unrealized_profit_loss)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

// ─── LAYOUT ──────────────────────────────────────────────────────────────────

function Sidebar({ navigate, route }: { navigate: (p: string) => void; route: string }) {
  const { logout } = useAuth();
  return (
    <aside style={{ width: 220, flexShrink: 0, background: "var(--surface)", borderRight: "1px solid var(--border)", display: "flex", flexDirection: "column" }}>
      <div style={{ padding: "28px 24px 24px", borderBottom: "1px solid var(--border)" }}>
        <div style={{ fontFamily: "var(--font-ui)", fontWeight: 800, fontSize: 18, color: "var(--accent)", letterSpacing: "-0.02em" }}>PortfolioIntell<span style={{ color: "var(--text)" }}>.io</span></div>
        <div style={{ fontSize: 10, color: "var(--subtle)", marginTop: 2, letterSpacing: "0.06em" }}>ANALYZER</div>
      </div>
      <nav style={{ padding: "16px 12px", flex: 1 }}>
        <div onClick={() => navigate("/dashboard")} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 6, cursor: "pointer", background: route === "/dashboard" ? "rgba(0,212,160,0.08)" : "transparent", color: route === "/dashboard" ? "var(--accent)" : "var(--subtle)", transition: "all 0.15s", fontSize: 13 }}>▤ Portfolios</div>
      </nav>
      <div style={{ padding: "16px 12px", borderTop: "1px solid var(--border)" }}>
        <div onClick={logout} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 6, cursor: "pointer", color: "var(--subtle)", fontSize: 13, transition: "all 0.15s" }}
          onMouseEnter={e => (e.currentTarget.style.color = "var(--danger)")}
          onMouseLeave={e => (e.currentTarget.style.color = "var(--subtle)")}>⎋ Logout</div>
      </div>
    </aside>
  );
}

function AppLayout({ children, navigate, route }: { children: React.ReactNode; navigate: (p: string) => void; route: string }) {
  return (
    <div style={{ display: "flex", height: "100vh", overflow: "hidden" }}>
      <Sidebar navigate={navigate} route={route} />
      <main style={{ flex: 1, overflow: "auto", background: "var(--bg)", padding: "32px" }}>{children}</main>
    </div>
  );
}

// ─── LOGIN PAGE ──────────────────────────────────────────────────────────────

function LoginPage({ navigate }: { navigate: (p: string) => void }) {
  const { login } = useAuth();
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [loading, setLoading] = useState(false); const [error, setError] = useState("");
  const handleLogin = async () => { setError(""); setLoading(true); try { await login(email, password); navigate("/dashboard"); } catch (e: any) { setError(e.message); } finally { setLoading(false); } };
  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--bg)", backgroundImage: `radial-gradient(ellipse at 20% 50%, rgba(0,136,255,0.06) 0%, transparent 60%), radial-gradient(ellipse at 80% 20%, rgba(0,212,160,0.06) 0%, transparent 50%)` }}>
      <div style={{ position: "fixed", inset: 0, pointerEvents: "none", backgroundImage: `linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)`, backgroundSize: "40px 40px", opacity: 0.3 }} />
      <div style={{ width: 380, position: "relative", zIndex: 1 }} className="anim-fade-up">
        <div style={{ textAlign: "center", marginBottom: 40 }}>
          <div style={{ fontFamily: "var(--font-ui)", fontWeight: 800, fontSize: 28, color: "var(--accent)", letterSpacing: "-0.02em" }}>PortfolioIntell<span style={{ color: "var(--text)" }}>.io</span></div>
          <div style={{ fontSize: 11, color: "var(--subtle)", marginTop: 4, letterSpacing: "0.1em", textTransform: "uppercase" }}>Stock Portfolio Analyzer</div>
        </div>
        <Card>
          <div style={{ fontFamily: "var(--font-ui)", fontWeight: 700, fontSize: 18, marginBottom: 24 }}>Sign in</div>
          <ErrorBanner msg={error} />
          <div style={{ marginBottom: 16 }}><Label>Email</Label><input type="email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} onKeyDown={e => e.key === "Enter" && handleLogin()} /></div>
          <div style={{ marginBottom: 24 }}><Label>Password</Label><input type="password" placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} onKeyDown={e => e.key === "Enter" && handleLogin()} /></div>
          <Btn onClick={handleLogin} loading={loading} style={{ width: "100%", justifyContent: "center" }}>Sign in →</Btn>
          <div style={{ marginTop: 20, textAlign: "center", fontSize: 12, color: "var(--subtle)" }}>No account? <span style={{ color: "var(--accent)", cursor: "pointer" }} onClick={() => navigate("/register")}>Create one</span></div>
        </Card>
      </div>
    </div>
  );
}

// ─── REGISTER PAGE ───────────────────────────────────────────────────────────

function RegisterPage({ navigate }: { navigate: (p: string) => void }) {
  const { login } = useAuth();
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [firstName, setFirstName] = useState(""); const [lastName, setLastName] = useState(""); const [loading, setLoading] = useState(false); const [error, setError] = useState("");
  const handleRegister = async () => { setError(""); setLoading(true); try { await api.register(email, password, firstName, lastName); await login(email, password); navigate("/dashboard"); } catch (e: any) { setError(e.message); } finally { setLoading(false); } };
  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--bg)" }}>
      <div style={{ width: 420 }} className="anim-fade-up">
        <div style={{ textAlign: "center", marginBottom: 40 }}>
          <div style={{ fontFamily: "var(--font-ui)", fontWeight: 800, fontSize: 28, color: "var(--accent)" }}>PortfolioIntell<span style={{ color: "var(--text)" }}>.io</span></div>
        </div>
        <Card>
          <div style={{ fontFamily: "var(--font-ui)", fontWeight: 700, fontSize: 18, marginBottom: 24 }}>Create account</div>
          <ErrorBanner msg={error} />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 16 }}>
            <div><Label>First Name</Label><input placeholder="John" value={firstName} onChange={e => setFirstName(e.target.value)} /></div>
            <div><Label>Last Name</Label><input placeholder="Doe" value={lastName} onChange={e => setLastName(e.target.value)} /></div>
          </div>
          <div style={{ marginBottom: 16 }}><Label>Email</Label><input type="email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} /></div>
          <div style={{ marginBottom: 24 }}><Label>Password</Label><input type="password" placeholder="Min. 8 characters" value={password} onChange={e => setPassword(e.target.value)} onKeyDown={e => e.key === "Enter" && handleRegister()} /></div>
          <Btn onClick={handleRegister} loading={loading} style={{ width: "100%", justifyContent: "center" }}>Create account →</Btn>
          <div style={{ marginTop: 20, textAlign: "center", fontSize: 12, color: "var(--subtle)" }}>Already have an account? <span style={{ color: "var(--accent)", cursor: "pointer" }} onClick={() => navigate("/login")}>Sign in</span></div>
        </Card>
      </div>
    </div>
  );
}

// ─── DASHBOARD PAGE ───────────────────────────────────────────────────────────

function DashboardPage({ navigate }: { navigate: (p: string) => void }) {
  const [portfolios, setPortfolios] = useState<Portfolio[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");

  const load = useCallback(async () => {
    try { const data = await api.getPortfolios(); setPortfolios(data); }
    catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleCreate = async () => {
    if (!name.trim()) return;
    setCreating(true);
    try { await api.createPortfolio(name, desc || undefined); setName(""); setDesc(""); setShowForm(false); await load(); }
    catch (e: any) { setError(e.message); }
    finally { setCreating(false); }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this portfolio?")) return;
    try { await api.deletePortfolio(id); setPortfolios(p => p.filter(x => x.id !== id)); }
    catch (e: any) { setError(e.message); }
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 32 }} className="anim-fade-up">
        <div>
          <h1 style={{ fontFamily: "var(--font-ui)", fontWeight: 800, fontSize: 28, letterSpacing: "-0.02em" }}>My Portfolios</h1>
          <div style={{ color: "var(--subtle)", fontSize: 13, marginTop: 4 }}>{portfolios.length} portfolio{portfolios.length !== 1 ? "s" : ""}</div>
        </div>
        <Btn onClick={() => setShowForm(s => !s)} variant={showForm ? "ghost" : "primary"}>{showForm ? "✕ Cancel" : "+ New Portfolio"}</Btn>
      </div>
      <ErrorBanner msg={error} />
      {showForm && (
        <Card style={{ marginBottom: 24 }}>
          <div style={{ fontFamily: "var(--font-ui)", fontWeight: 600, marginBottom: 16 }}>New Portfolio</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
            <div><Label>Name *</Label><input placeholder="e.g. Growth Portfolio" value={name} onChange={e => setName(e.target.value)} /></div>
            <div><Label>Description</Label><input placeholder="Optional note" value={desc} onChange={e => setDesc(e.target.value)} /></div>
          </div>
          <Btn onClick={handleCreate} loading={creating}>Create Portfolio</Btn>
        </Card>
      )}
      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 60 }}><Spinner /></div>
      ) : portfolios.length === 0 ? (
        <div style={{ border: "1px dashed var(--border)", borderRadius: 10, padding: 60, textAlign: "center", color: "var(--subtle)" }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>📈</div>
          <div style={{ fontFamily: "var(--font-ui)", fontWeight: 600, marginBottom: 8, color: "var(--text)" }}>No portfolios yet</div>
          <div style={{ fontSize: 13 }}>Create your first portfolio to start tracking and analyzing your holdings.</div>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 16 }}>
          {portfolios.map((p, i) => (
            <div key={p.id} className={`anim-fade-up-d${Math.min(i + 1, 3) as 1|2|3}`}>
              <div
                style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 10, padding: 24, cursor: "pointer", transition: "all 0.15s" }}
                onMouseEnter={(e: React.MouseEvent<HTMLDivElement>) => (e.currentTarget.style.borderColor = "var(--accent)")}
                onMouseLeave={(e: React.MouseEvent<HTMLDivElement>) => (e.currentTarget.style.borderColor = "var(--border)")}>
                <div onClick={() => navigate(`/portfolio/${p.id}`)} style={{ marginBottom: 16 }}>
                  <div style={{ fontFamily: "var(--font-ui)", fontWeight: 700, fontSize: 16, marginBottom: 4 }}>{p.name}</div>
                  {p.description && <div style={{ fontSize: 12, color: "var(--subtle)" }}>{p.description}</div>}
                  <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 8 }}>Created {new Date(p.created_at).toLocaleDateString()}</div>
                </div>
                <div style={{ display: "flex", gap: 8, justifyContent: "space-between" }}>
                  <Btn size="sm" variant="outline" onClick={() => navigate(`/portfolio/${p.id}`)}>View →</Btn>
                  <Btn size="sm" variant="danger" onClick={() => handleDelete(p.id)}>Delete</Btn>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── PORTFOLIO DETAIL PAGE ───────────────────────────────────────────────────

function PortfolioPage({ id, navigate }: { id: number; navigate: (p: string) => void }) {
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [history, setHistory] = useState<AnalysisResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"holdings"|"analysis"|"history">("holdings");
  const [showAddForm, setShowAddForm] = useState(false);
  const [ticker, setTicker] = useState(""); const [shares, setShares] = useState(""); const [cost, setCost] = useState(""); const [adding, setAdding] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const h = await api.getHoldings(id);
      setHoldings(h);
      try {
        const [a, hist] = await Promise.all([api.getAnalysis(id), api.getAnalysisHistory(id)]);
        setAnalysis(a);
        setHistory(hist);
      } catch { }
    } catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  }, [id]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleAddHolding = async () => {
    if (!ticker || !shares) return; setAdding(true);
    try { await api.addHolding(id, ticker.toUpperCase(), parseFloat(shares), cost ? parseFloat(cost) : undefined); setTicker(""); setShares(""); setCost(""); setShowAddForm(false); await loadData(); }
    catch (e: any) { setError(e.message); } finally { setAdding(false); }
  };

  const handleDeleteHolding = async (holdingId: number) => {
    try { await api.deleteHolding(id, holdingId); setHoldings(h => h.filter(x => x.id !== holdingId)); } catch (e: any) { setError(e.message); }
  };

  const handleAnalyze = async () => {
    setAnalyzing(true); setError("");
    try {
      const result = await api.analyzePortfolio(id);
      setAnalysis(result);
      setHistory(prev => [result, ...prev.filter(a => a.id !== result.id)]);
      setTab("analysis");
    } catch (e: any) { setError(e.message); } finally { setAnalyzing(false); }
  };

  const pct = (n: number) => `${(n * 100).toFixed(2)}%`;
  const usd = (n: number) => `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  if (loading) return <div style={{ display: "flex", justifyContent: "center", padding: 80 }}><Spinner /></div>;

  const tabs = ["holdings", "analysis", "history"] as const;

  return (
    <div>
      <div className="anim-fade-up" style={{ marginBottom: 32 }}>
        <div onClick={() => navigate("/dashboard")} style={{ fontSize: 12, color: "var(--subtle)", cursor: "pointer", marginBottom: 12, display: "inline-flex", alignItems: "center", gap: 4 }}>← Back to portfolios</div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <h1 style={{ fontFamily: "var(--font-ui)", fontWeight: 800, fontSize: 28, letterSpacing: "-0.02em" }}>Portfolio #{id}</h1>
            <div style={{ color: "var(--subtle)", fontSize: 13, marginTop: 4 }}>{holdings.length} holding{holdings.length !== 1 ? "s" : ""} · {history.length} analysis run{history.length !== 1 ? "s" : ""}</div>
          </div>
          <Btn onClick={handleAnalyze} loading={analyzing} disabled={holdings.length < 2}>⚡ Run Analysis</Btn>
        </div>
      </div>
      <ErrorBanner msg={error} />

      <div style={{ display: "flex", gap: 4, marginBottom: 24, borderBottom: "1px solid var(--border)" }} className="anim-fade-up-d1">
        {tabs.map(t => (
          <div key={t} onClick={() => setTab(t)} style={{ padding: "10px 18px", cursor: "pointer", fontSize: 13, color: tab === t ? "var(--accent)" : "var(--subtle)", borderBottom: `2px solid ${tab === t ? "var(--accent)" : "transparent"}`, marginBottom: -1, transition: "all 0.15s", textTransform: "capitalize" }}>
            {t}
            {t === "analysis" && analysis && <span style={{ marginLeft: 6 }}><Tag color="accent">✓</Tag></span>}
            {t === "history" && history.length > 0 && <span style={{ marginLeft: 6 }}><Tag color="warn">{history.length}</Tag></span>}
          </div>
        ))}
      </div>

      {tab === "holdings" && (
        <div className="anim-fade-up-d2">
          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 16 }}>
            <Btn size="sm" variant="outline" onClick={() => setShowAddForm(s => !s)}>{showAddForm ? "✕ Cancel" : "+ Add Holding"}</Btn>
          </div>
          {showAddForm && (
            <Card style={{ marginBottom: 20 }}>
              <div style={{ fontFamily: "var(--font-ui)", fontWeight: 600, marginBottom: 16 }}>Add Holding</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 16 }}>
                <div><Label>Ticker</Label><input placeholder="AAPL" value={ticker} onChange={e => setTicker(e.target.value)} /></div>
                <div><Label>Shares</Label><input type="number" placeholder="10" value={shares} onChange={e => setShares(e.target.value)} /></div>
                <div><Label>Avg Cost (optional)</Label><input type="number" placeholder="Leave blank for live price" value={cost} onChange={e => setCost(e.target.value)} /></div>
              </div>
              <Btn size="sm" onClick={handleAddHolding} loading={adding}>Add</Btn>
            </Card>
          )}
          {holdings.length === 0 ? (
            <div style={{ border: "1px dashed var(--border)", borderRadius: 10, padding: 48, textAlign: "center", color: "var(--subtle)" }}>
              <div style={{ fontFamily: "var(--font-ui)", fontWeight: 600, marginBottom: 8, color: "var(--text)" }}>No holdings</div>
              <div style={{ fontSize: 13 }}>Add at least 2 stock holdings to run an analysis.</div>
            </div>
          ) : (
            <Card style={{ padding: 0 }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--border)" }}>
                    {["Ticker","Shares","Avg Cost","Position Value",""].map(h => (
                      <th key={h} style={{ padding: "12px 16px", textAlign: "left", fontSize: 10, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--subtle)", fontWeight: 500 }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {holdings.map((h, i) => (
                    <tr key={h.id} style={{ borderBottom: i < holdings.length - 1 ? "1px solid var(--border)" : "none", transition: "background 0.1s" }}
                      onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,255,255,0.02)")}
                      onMouseLeave={e => (e.currentTarget.style.background = "transparent")}>
                      <td style={{ padding: "14px 16px", fontWeight: 600, color: "var(--accent)" }}>{h.ticker}</td>
                      <td style={{ padding: "14px 16px" }}>{h.num_shares.toLocaleString()}</td>
                      <td style={{ padding: "14px 16px" }}>{usd(h.average_cost)}</td>
                      <td style={{ padding: "14px 16px", color: "var(--subtle)" }}>{usd(h.num_shares * h.average_cost)}</td>
                      <td style={{ padding: "14px 16px" }}><Btn size="sm" variant="danger" onClick={() => handleDeleteHolding(h.id)}>✕</Btn></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </div>
      )}

      {tab === "analysis" && (
        <div className="anim-fade-up-d2">
          {!analysis ? (
            <div style={{ border: "1px dashed var(--border)", borderRadius: 10, padding: 60, textAlign: "center", color: "var(--subtle)" }}>
              <div style={{ fontSize: 32, marginBottom: 12 }}>📊</div>
              <div style={{ fontFamily: "var(--font-ui)", fontWeight: 600, marginBottom: 8, color: "var(--text)" }}>No analysis yet</div>
              <div style={{ fontSize: 13, marginBottom: 24 }}>Add at least 2 holdings and run an analysis to see portfolio metrics.</div>
              <Btn onClick={handleAnalyze} loading={analyzing} disabled={holdings.length < 2}>⚡ Run Analysis</Btn>
            </div>
          ) : (
            <div>
              <div style={{ marginBottom: 24 }}>
                <SectionTitle>Portfolio Summary</SectionTitle>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 12 }}>
                  <MetricCard label="Total Value" value={usd(analysis.total_value)} />
                  <MetricCard label="Total Cost" value={usd(analysis.total_cost)} />
                  <MetricCard label="Unrealized P&L" value={usd(analysis.unrealized_profit_loss)} color={analysis.unrealized_profit_loss >= 0 ? "var(--accent)" : "var(--danger)"} />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
                  <MetricCard label="Annualized Return" value={pct(analysis.annualized_return)} color={analysis.annualized_return >= 0 ? "var(--accent)" : "var(--danger)"} />
                  <MetricCard label="Volatility" value={pct(analysis.annualized_volatility)} color="var(--warn)" />
                  <MetricCard label="Sharpe Ratio" value={analysis.sharpe_ratio.toFixed(3)} sub="Risk-adjusted return" />
                  <MetricCard label="Max Drawdown" value={pct(analysis.max_drawdown)} color="var(--danger)" />
                </div>
              </div>
              {analysis.optimized_allocations?.length > 0 && <>
                <AllocationPieChart allocations={analysis.optimized_allocations} />
                <AllocationBarChart allocations={analysis.optimized_allocations} />
              </>}
              {analysis.ticker_metrics?.length > 0 && <>
                <ReturnsBarChart tickerMetrics={analysis.ticker_metrics} />
                <VolatilityBarChart tickerMetrics={analysis.ticker_metrics} />
              </>}
              {analysis.ticker_metrics?.length > 0 && (
                <div style={{ marginBottom: 24 }}>
                  <SectionTitle>Per-Ticker Metrics</SectionTitle>
                  <Card style={{ padding: 0 }}>
                    <table style={{ width: "100%", borderCollapse: "collapse" }}>
                      <thead>
                        <tr style={{ borderBottom: "1px solid var(--border)" }}>
                          {["Ticker","Current Price","Position Value","Weight","Ann. Return","Volatility","Sharpe","Max Drawdown"].map(h => (
                            <th key={h} style={{ padding: "12px 16px", textAlign: "left", fontSize: 10, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--subtle)", fontWeight: 500 }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {analysis.ticker_metrics.map((tm, i) => (
                          <tr key={tm.ticker} style={{ borderBottom: i < analysis.ticker_metrics.length - 1 ? "1px solid var(--border)" : "none" }}>
                            <td style={{ padding: "12px 16px", fontWeight: 600, color: "var(--accent)" }}>{tm.ticker}</td>
                            <td style={{ padding: "12px 16px" }}>{usd(tm.current_price)}</td>
                            <td style={{ padding: "12px 16px" }}>{usd(tm.position_value)}</td>
                            <td style={{ padding: "12px 16px" }}>{pct(tm.weight)}</td>
                            <td style={{ padding: "12px 16px", color: tm.annualized_return >= 0 ? "var(--accent)" : "var(--danger)" }}>{pct(tm.annualized_return)}</td>
                            <td style={{ padding: "12px 16px", color: "var(--warn)" }}>{pct(tm.annualized_volatility)}</td>
                            <td style={{ padding: "12px 16px" }}>{tm.sharpe_ratio.toFixed(3)}</td>
                            <td style={{ padding: "12px 16px", color: "var(--danger)" }}>{pct(tm.max_drawdown)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </Card>
                </div>
              )}
              {analysis.optimized_allocations?.length > 0 && (
                <div>
                  <SectionTitle>Optimized Allocations</SectionTitle>
                  <Card style={{ padding: 0 }}>
                    <table style={{ width: "100%", borderCollapse: "collapse" }}>
                      <thead>
                        <tr style={{ borderBottom: "1px solid var(--border)" }}>
                          {["Ticker","Current Weight","Max Sharpe Weight","Min Volatility Weight"].map(h => (
                            <th key={h} style={{ padding: "12px 16px", textAlign: "left", fontSize: 10, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--subtle)", fontWeight: 500 }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {analysis.optimized_allocations.map((oa, i) => (
                          <tr key={oa.ticker} style={{ borderBottom: i < analysis.optimized_allocations.length - 1 ? "1px solid var(--border)" : "none" }}>
                            <td style={{ padding: "12px 16px", fontWeight: 600, color: "var(--accent)" }}>{oa.ticker}</td>
                            <td style={{ padding: "12px 16px" }}>{pct(oa.current_weight)}</td>
                            <td style={{ padding: "12px 16px" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                <div style={{ height: 4, width: 100, background: "var(--border)", borderRadius: 2, overflow: "hidden" }}><div style={{ height: "100%", width: `${(oa.optimized_weight * 100).toFixed(1)}%`, background: "var(--accent)", borderRadius: 2 }} /></div>
                                {pct(oa.optimized_weight)}
                              </div>
                            </td>
                            <td style={{ padding: "12px 16px" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                <div style={{ height: 4, width: 100, background: "var(--border)", borderRadius: 2, overflow: "hidden" }}><div style={{ height: "100%", width: `${(oa.min_vol_weight * 100).toFixed(1)}%`, background: "var(--accent2)", borderRadius: 2 }} /></div>
                                {pct(oa.min_vol_weight)}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </Card>
                  <div style={{ marginTop: 8, fontSize: 11, color: "var(--muted)" }}>Last analyzed: {new Date(analysis.calculated_at).toLocaleString()}</div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {tab === "history" && (
        <div className="anim-fade-up-d2">
          {history.length === 0 ? (
            <div style={{ border: "1px dashed var(--border)", borderRadius: 10, padding: 60, textAlign: "center", color: "var(--subtle)" }}>
              <div style={{ fontSize: 32, marginBottom: 12 }}>📅</div>
              <div style={{ fontFamily: "var(--font-ui)", fontWeight: 600, marginBottom: 8, color: "var(--text)" }}>No history yet</div>
              <div style={{ fontSize: 13, marginBottom: 24 }}>Run your first analysis to start tracking performance over time.</div>
              <Btn onClick={handleAnalyze} loading={analyzing} disabled={holdings.length < 2}>⚡ Run Analysis</Btn>
            </div>
          ) : (
            <>
              {history.length >= 2 && <PerformanceLineChart history={history} />}
              {history.length === 1 && (
                <div style={{ background: "rgba(0,136,255,0.06)", border: "1px solid rgba(0,136,255,0.2)", borderRadius: 8, padding: "12px 16px", fontSize: 13, color: "var(--accent2)", marginBottom: 24 }}>
                  💡 Run another analysis in 30 days to start seeing performance trends over time.
                </div>
              )}
              <AnalysisHistoryTable
                history={history}
                selectedId={analysis?.id ?? -1}
                onSelect={(selected) => { setAnalysis(selected); setTab("analysis"); }}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ─── ROOT APP ─────────────────────────────────────────────────────────────────

export default function App() {
  const [isAuthed, setIsAuthed] = useState(() => !!getToken());
  const { route, navigate } = useRoute();
  const login = async (email: string, password: string) => { const data = await api.login(email, password); setToken(data.access_token); setIsAuthed(true); };
  const logout = () => { clearToken(); setIsAuthed(false); navigate("/login"); };
  useEffect(() => {
    const path = route.replace("#", "");
    if (!isAuthed && path !== "/register") navigate("/login");
    else if (isAuthed && (path === "/login" || path === "/register" || path === "/")) navigate("/dashboard");
  }, [isAuthed, route]);
  const path = route.replace("#", "");
  const renderPage = () => {
    if (path === "/login") return <LoginPage navigate={navigate} />;
    if (path === "/register") return <RegisterPage navigate={navigate} />;
    if (!isAuthed) return <LoginPage navigate={navigate} />;
    if (path === "/dashboard") return <AppLayout navigate={navigate} route={path}><DashboardPage navigate={navigate} /></AppLayout>;
    const match = path.match(/^\/portfolio\/(\d+)$/);
    if (match) return <AppLayout navigate={navigate} route={path}><PortfolioPage id={parseInt(match[1])} navigate={navigate} /></AppLayout>;
    return <AppLayout navigate={navigate} route={path}><div style={{ textAlign: "center", padding: 80, color: "var(--subtle)" }}>404 — Page not found</div></AppLayout>;
  };
  return <AuthContext.Provider value={{ isAuthed, login, logout }}><InjectStyles />{renderPage()}</AuthContext.Provider>;
}
