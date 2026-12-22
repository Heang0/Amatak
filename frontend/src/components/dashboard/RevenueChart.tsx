import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

export default function RevenueChart({ data }: { data: { shortDate: string; revenue: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
        <defs>
          <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#F97316" stopOpacity={0.25}/>
            <stop offset="95%" stopColor="#F97316" stopOpacity={0}/>
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(150, 150, 150, 0.1)" />
        <XAxis
          dataKey="shortDate"
          axisLine={false}
          tickLine={false}
          tick={{ fontSize: 12, fill: '#9CA3AF' }}
          dy={10}
        />
        <YAxis
          axisLine={false}
          tickLine={false}
          tick={{ fontSize: 12, fill: '#9CA3AF' }}
          tickFormatter={(val: number) => `$${val}`}
        />
        <Tooltip
          contentStyle={{
            borderRadius: '16px',
            border: '1px solid rgba(255,255,255,0.1)',
            backgroundColor: '#111622',
            color: '#fff',
            boxShadow: '0 10px 25px -5px rgba(0,0,0,0.3)'
          }}
          itemStyle={{ color: '#F97316', fontWeight: 'bold' }}
          formatter={value => [`$${(Number(value) || 0).toFixed(2)}`, 'Revenue']}
        />
        <Area type="monotone" dataKey="revenue" stroke="#F97316" strokeWidth={3} fillOpacity={1} fill="url(#colorRev)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}
