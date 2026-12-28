"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type Rate = { name: string; conversion_rate: number; total: number };
type Importance = { feature: string; importance: number };
type Decile = {
  decile: number;
  cumulative_gain: number;
  population_fraction: number;
  lift: number;
};

export function MetricCard({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note: string;
}) {
  return (
    <article className="metric-card">
      <span className="eyebrow">{label}</span>
      <strong>{value}</strong>
      <small>{note}</small>
    </article>
  );
}

function ChartCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <section className="card chart-card">
      <div className="card-heading">
        <div><h2>{title}</h2><p>{subtitle}</p></div>
      </div>
      {children}
    </section>
  );
}

export function RateChart({
  title,
  subtitle,
  data,
}: {
  title: string;
  subtitle: string;
  data: Rate[];
}) {
  const chartData = data.map((row) => ({
    ...row,
    rate: Number((row.conversion_rate * 100).toFixed(2)),
  }));
  return (
    <ChartCard title={title} subtitle={subtitle}>
      <div className="chart-wrap">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 8, right: 8, bottom: 18, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e8edf2" />
            <XAxis dataKey="name" angle={-24} textAnchor="end" interval={0} height={48} tick={{ fill: "#64748b", fontSize: 11 }} />
            <YAxis tickFormatter={(value: number) => `${value}%`} tick={{ fill: "#64748b", fontSize: 11 }} />
            <Tooltip formatter={(value) => [`${value}%`, "Tỷ lệ đồng ý"]} />
            <Bar dataKey="rate" fill="#0F766E" radius={[5, 5, 0, 0]} maxBarSize={42} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

export function MacroChart({ data }: { data: Rate[] }) {
  return <RateChart title="Yếu tố kinh tế vĩ mô" subtitle="Tỷ lệ đồng ý theo nhóm chỉ số" data={data} />;
}

export function ImportanceChart({ data }: { data: Importance[] }) {
  return (
    <ChartCard title="10 yếu tố quan trọng nhất" subtitle="Tầm quan trọng Gini của mô hình Random Forest">
      <div className="chart-wrap tall-chart">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 14, bottom: 4, left: 90 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e8edf2" />
            <XAxis type="number" tick={{ fill: "#64748b", fontSize: 11 }} />
            <YAxis type="category" dataKey="feature" width={96} tick={{ fill: "#475569", fontSize: 11 }} />
            <Tooltip formatter={(value) => [Number(value).toFixed(3), "Importance"]} />
            <Bar dataKey="importance" fill="#B81D4E" radius={[0, 5, 5, 0]} maxBarSize={22} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

export function LiftChart({ data }: { data: Decile[] }) {
  const chartData = data.map((point) => ({
    ...point,
    population: point.population_fraction * 100,
    gain: point.cumulative_gain * 100,
  }));
  return (
    <ChartCard title="Lift & cumulative gains" subtitle="Tỷ lệ chuyển đổi tích lũy khi xếp khách hàng theo xác suất">
      <div className="chart-wrap tall-chart">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 10, right: 20, bottom: 8, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e8edf2" />
            <XAxis dataKey="population" type="number" domain={[0, 100]} tickFormatter={(value: number) => `${value}%`} tick={{ fill: "#64748b", fontSize: 11 }} />
            <YAxis yAxisId="gain" tickFormatter={(value: number) => `${value}%`} tick={{ fill: "#64748b", fontSize: 11 }} />
            <YAxis yAxisId="lift" orientation="right" tick={{ fill: "#64748b", fontSize: 11 }} />
            <Tooltip formatter={(value, name) => [Number(value).toFixed(1), name]} labelFormatter={(value) => `Gọi top ${value}%`} />
            <Legend />
            <Line yAxisId="gain" type="monotone" dataKey="gain" name="Cumulative gains (%)" stroke="#B81D4E" strokeWidth={3} dot={false} />
            <Line yAxisId="gain" type="monotone" dataKey="population" name="Ngẫu nhiên (%)" stroke="#94a3b8" strokeDasharray="5 5" dot={false} />
            <Bar yAxisId="lift" dataKey="lift" name="Lift theo decile" fill="#0F766E" opacity={0.28} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

export function BenchmarkChart({
  data,
}: {
  data: { model: string; average_precision: number; roc_auc: number }[];
}) {
  return (
    <ChartCard title="So sánh mô hình" subtitle="Điểm trung bình trên 5-fold Stratified CV">
      <div className="chart-wrap tall-chart">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 10, right: 12, bottom: 8, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e8edf2" />
            <XAxis dataKey="model" tick={{ fill: "#64748b", fontSize: 11 }} />
            <YAxis domain={[0, 1]} tick={{ fill: "#64748b", fontSize: 11 }} />
            <Tooltip />
            <Legend />
            <Bar dataKey="average_precision" name="PR-AUC" fill="#B81D4E" radius={[4, 4, 0, 0]} />
            <Bar dataKey="roc_auc" name="ROC-AUC" fill="#0F766E" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}
