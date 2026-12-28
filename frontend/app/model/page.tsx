"use client";

import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { BenchmarkChart, LiftChart, MetricCard } from "../ui";

type ModelInfo = {
  metrics: {
    roc_auc: number;
    pr_auc: number;
    f1: number;
    precision_at_top12_pct: number;
    lift_at_top12_pct: number;
    confusion_matrix: number[][];
  };
  benchmark: { model: string; average_precision: number; roc_auc: number; f1: number; precision: number; recall: number }[];
  lift_curve: { deciles: { decile: number; cumulative_gain: number; population_fraction: number; lift: number }[] };
  duration_dropped: boolean;
};

function pct(value: number) { return `${(value * 100).toFixed(1)}%`; }

export default function ModelPage() {
  const [data, setData] = useState<ModelInfo | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    fetch("/model-info")
      .then((response) => {
        if (!response.ok) throw new Error("Không thể tải thông tin mô hình.");
        return response.json();
      })
      .then(setData)
      .catch((err: Error) => setError(err.message));
  }, []);
  if (error) return <div className="error-box">{error}</div>;
  if (!data) return <div className="loading">Đang tải đánh giá mô hình...</div>;
  const { metrics } = data;
  const matrix = metrics.confusion_matrix;
  return (
    <>
      <div className="page-heading">
        <span className="eyebrow">Model card · TT-03-Random-Forest</span>
        <h1>Đánh giá mô hình</h1>
        <p>Benchmark, hiệu quả xếp hạng và chất lượng trên tập kiểm thử chưa được dùng để chọn mô hình.</p>
      </div>
      {data.duration_dropped && (
        <div className="anti-leakage">
          <AlertTriangle size={20} />
          <span><strong>Chống rò rỉ dữ liệu:</strong> biến <code>duration</code> đã bị loại bỏ trước khi chia tập và huấn luyện. Thời lượng cuộc gọi chỉ biết sau khi cuộc gọi kết thúc, không phù hợp để xếp hạng khách hàng trước cuộc gọi.</span>
        </div>
      )}
      <div className="metric-grid">
        <MetricCard label="Precision@Top12%" value={pct(metrics.precision_at_top12_pct)} note="Tỷ lệ đồng ý trong danh sách gọi ưu tiên" />
        <MetricCard label="Lift@Top12%" value={`${metrics.lift_at_top12_pct.toFixed(2)}×`} note="So với gọi ngẫu nhiên" />
        <MetricCard label="ROC-AUC" value={metrics.roc_auc.toFixed(3)} note="Khả năng phân biệt hai lớp" />
        <MetricCard label="PR-AUC" value={metrics.pr_auc.toFixed(3)} note="Average precision trên tập kiểm thử" />
        <MetricCard label="F1" value={metrics.f1.toFixed(3)} note="Ngưỡng phân lớp mặc định" />
      </div>
      <div className="chart-grid">
        <LiftChart data={data.lift_curve.deciles} />
        <BenchmarkChart data={data.benchmark} />
      </div>
      <section className="card confusion">
        <div className="card-heading" style={{ padding: 18 }}><h2>Confusion matrix</h2><p>Ngưỡng phân lớp mặc định · hàng là nhãn thực, cột là nhãn dự đoán</p></div>
        <div className="table-wrap">
          <table><thead><tr><th></th><th>Dự đoán: no</th><th>Dự đoán: yes</th></tr></thead>
            <tbody><tr><th>Thực tế: no</th><td>{matrix[0][0].toLocaleString("vi-VN")}</td><td>{matrix[0][1].toLocaleString("vi-VN")}</td></tr>
              <tr><th>Thực tế: yes</th><td>{matrix[1][0].toLocaleString("vi-VN")}</td><td>{matrix[1][1].toLocaleString("vi-VN")}</td></tr></tbody>
          </table>
        </div>
      </section>
      <section className="card confusion">
        <div className="card-heading" style={{ padding: 18 }}><h2>Benchmark 5-fold Stratified CV</h2><p>Toàn bộ mô hình được huấn luyện và so sánh trên training set</p></div>
        <div className="table-wrap">
          <table><thead><tr><th>Mô hình</th><th>ROC-AUC</th><th>PR-AUC</th><th>F1</th><th>Precision</th><th>Recall</th></tr></thead>
            <tbody>{data.benchmark.map((row) => <tr key={row.model}><td>{row.model}</td><td>{row.roc_auc.toFixed(3)}</td><td>{row.average_precision.toFixed(3)}</td><td>{row.f1.toFixed(3)}</td><td>{row.precision.toFixed(3)}</td><td>{row.recall.toFixed(3)}</td></tr>)}</tbody>
          </table>
        </div>
      </section>
    </>
  );
}
