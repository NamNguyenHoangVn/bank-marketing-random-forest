"use client";

import { useEffect, useState } from "react";
import { ImportanceChart, MacroChart, MetricCard, RateChart } from "../ui";

type Rate = { name: string; conversion_rate: number; total: number };
type Analytics = {
  rows: number;
  class_balance: Record<string, { count: number; share: number }>;
  conversion_rates: Record<string, Rate[]>;
  macroeconomic_conversion_rates: Record<string, Rate[]>;
  top_feature_importances: { feature: string; importance: number }[];
};

export default function AnalyticsPage() {
  const [data, setData] = useState<Analytics | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    fetch("/analytics", { headers: { Accept: "application/json" } })
      .then((response) => {
        if (!response.ok) throw new Error("Không thể tải dữ liệu phân tích.");
        return response.json();
      })
      .then(setData)
      .catch((err: Error) => setError(err.message));
  }, []);

  if (error) return <div className="error-box">{error}</div>;
  if (!data) return <div className="loading">Đang tải phân tích chiến dịch...</div>;
  const highPriority = data.class_balance?.yes?.share ?? 0;
  const macro = [
    ...(data.macroeconomic_conversion_rates?.euribor3m ?? []).map((rate) => ({
      ...rate,
      name: `Euribor · ${rate.name}`,
    })),
    ...(data.macroeconomic_conversion_rates?.["nr.employed"] ?? []).map((rate) => ({
      ...rate,
      name: `Employment · ${rate.name}`,
    })),
  ];
  return (
    <>
      <div className="page-heading">
        <span className="eyebrow">Tổng quan dữ liệu</span>
        <h1>Phân tích chiến dịch telesales</h1>
        <p>Khám phá tỷ lệ đồng ý theo kênh liên hệ, thời điểm, nhóm khách hàng và bối cảnh kinh tế.</p>
      </div>
      <div className="metric-grid">
        <MetricCard label="Khách hàng" value={data.rows.toLocaleString("vi-VN")} note="UCI Bank Marketing · dữ liệu đầy đủ" />
        <MetricCard label="Đồng ý đăng ký" value={`${(highPriority * 100).toFixed(1).replace(".", ",")}%`} note={`${data.class_balance?.yes?.count.toLocaleString("vi-VN") ?? 0} khách hàng đăng ký`} />
        <MetricCard label="Năng lực gọi tham khảo" value="45.000 → Top 5.000" note="Xếp hạng khoảng 12% danh sách" />
      </div>
      <div className="chart-grid">
        <RateChart title="Tỷ lệ đồng ý theo kênh liên hệ" subtitle="So sánh cellular và telephone" data={data.conversion_rates.contact ?? []} />
        <RateChart title="Tỷ lệ đồng ý theo tháng" subtitle="Hiệu quả chuyển đổi theo thời điểm" data={data.conversion_rates.month ?? []} />
        <RateChart title="Tỷ lệ đồng ý theo nghề nghiệp" subtitle="Tỷ lệ phản hồi tích cực theo nhóm" data={data.conversion_rates.job ?? []} />
        <RateChart title="Kết quả chiến dịch trước" subtitle="Tỷ lệ đồng ý theo poutcome" data={data.conversion_rates.poutcome ?? []} />
        <MacroChart data={macro} />
        <ImportanceChart data={data.top_feature_importances ?? []} />
      </div>
    </>
  );
}
