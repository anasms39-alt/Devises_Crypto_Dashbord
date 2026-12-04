import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatNumber } from '../utils/format';

export default function AssetChart({
  data = [],
  dataKey = 'price',
  xKey = 'label',
  unitLabel = '',
  decimals = 2,
  height = 260,
}) {
  if (!data || data.length === 0) {
    return (
      <div
        className="flex items-center justify-center rounded-xl text-sm"
        style={{ height, color: 'var(--text-secondary)', backgroundColor: 'var(--bg-surface-2)' }}
      >
        Aucune donnée historique disponible.
      </div>
    );
  }

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
          <defs>
            <linearGradient id="cryptoFxGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#35B9B0" stopOpacity={0.42} />
              <stop offset="95%" stopColor="#35B9B0" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(165, 229, 217, 0.16)" vertical={false} />
          <XAxis
            dataKey={xKey}
            tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            minTickGap={24}
          />
          <YAxis
            domain={['auto', 'auto']}
            tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={68}
            tickFormatter={(val) => formatNumber(val, decimals)}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-color)',
              borderRadius: '12px',
              color: 'var(--text-primary)',
              fontSize: '12px',
            }}
            formatter={(val) => [
              `${formatNumber(val, decimals)}${unitLabel ? ` ${unitLabel}` : ''}`,
              'Valeur',
            ]}
          />
          <Area
            type="monotone"
            dataKey={dataKey}
            stroke="#35B9B0"
            strokeWidth={2.2}
            fill="url(#cryptoFxGradient)"
            activeDot={{ r: 5, fill: '#35B9B0' }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
