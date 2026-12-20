import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export default function SalesChart({daily, metric, date, money, labels}: {
  daily: { date: string; revenue: number; orders: number }[];
  metric: 'revenue' | 'orders';
  date: (value: string, year?: boolean) => string;
  money: (value: number) => string;
  labels: { revenue: string; orders: string };
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
    <AreaChart data={daily} margin={{ top: 10, right: 10, left: -4, bottom: 0 }}>
      <defs><linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#E84C3D" stopOpacity={0.24}/><stop offset="100%" stopColor="#E84C3D" stopOpacity={0.01}/></linearGradient></defs>
      <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="#94a3b8" strokeOpacity={0.24} />
      <XAxis dataKey="date" tickFormatter={v => date(String(v))} axisLine={false} tickLine={false} minTickGap={28} tick={{ fontSize: 11, fill: '#8792a3' }} />
      <YAxis allowDecimals={metric === 'revenue'} tickFormatter={v => Number(v).toLocaleString('en', { notation: 'compact' })} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#8792a3' }} />
      <Tooltip labelFormatter={v => date(String(v), true)} formatter={v => [metric === 'revenue' ? money(Number(v)) : String(v), labels[metric]]} contentStyle={{ background: '#111827', border: 0, color: '#fff', fontSize: 13 }} itemStyle={{ color: '#fff' }} />
      <Area type="linear" dataKey={metric} stroke="#E84C3D" strokeWidth={2.5} fill="url(#salesFill)" isAnimationActive={false} />
    </AreaChart>
  </ResponsiveContainer>
  );
}
