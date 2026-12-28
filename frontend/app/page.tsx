"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { ArrowRight, Check, LoaderCircle, Sparkles } from "lucide-react";

type Lead = {
  age: number;
  job: string;
  marital: string;
  education: string;
  default: string;
  housing: string;
  loan: string;
  contact: string;
  month: string;
  day_of_week: string;
  campaign: number;
  pdays: number;
  previous: number;
  poutcome: string;
  "emp.var.rate": number;
  "cons.price.idx": number;
  "cons.conf.idx": number;
  euribor3m: number;
  "nr.employed": number;
};
type Prediction = {
  prediction: string;
  probability: number;
  priority_tier: string;
  top_factors: { feature: string; importance: number }[];
};

const initialLead: Lead = {
  age: 42,
  job: "admin.",
  marital: "married",
  education: "university.degree",
  default: "no",
  housing: "yes",
  loan: "no",
  contact: "cellular",
  month: "may",
  day_of_week: "thu",
  campaign: 1,
  pdays: 999,
  previous: 0,
  poutcome: "nonexistent",
  "emp.var.rate": 1.1,
  "cons.price.idx": 93.994,
  "cons.conf.idx": -36.4,
  euribor3m: 4.857,
  "nr.employed": 5191,
};

const categorical: { key: keyof Lead; label: string; options: string[] }[] = [
  { key: "job", label: "Nghề nghiệp", options: ["admin.", "blue-collar", "entrepreneur", "housemaid", "management", "retired", "self-employed", "services", "student", "technician", "unemployed", "unknown"] },
  { key: "marital", label: "Tình trạng hôn nhân", options: ["married", "single", "divorced", "unknown"] },
  { key: "housing", label: "Vay mua nhà", options: ["yes", "no", "unknown"] },
  { key: "loan", label: "Vay cá nhân", options: ["no", "yes", "unknown"] },
  { key: "contact", label: "Kênh liên hệ", options: ["cellular", "telephone"] },
  { key: "month", label: "Tháng liên hệ", options: ["may", "jun", "jul", "aug", "oct", "nov", "dec", "mar", "apr", "sep"] },
  { key: "education", label: "Trình độ học vấn", options: ["university.degree", "high.school", "basic.9y", "professional.course", "basic.4y", "basic.6y", "illiterate", "unknown"] },
  { key: "default", label: "Nợ tín dụng quá hạn", options: ["no", "yes", "unknown"] },
  { key: "day_of_week", label: "Ngày liên hệ", options: ["mon", "tue", "wed", "thu", "fri"] },
  { key: "poutcome", label: "Kết quả chiến dịch trước", options: ["nonexistent", "failure", "success"] },
];
const numeric: { key: keyof Lead; label: string; min: number; max: number; step?: number }[] = [
  { key: "age", label: "Tuổi", min: 17, max: 98 },
  { key: "campaign", label: "Số lần liên hệ chiến dịch này", min: 1, max: 56 },
  { key: "pdays", label: "Số ngày từ lần liên hệ trước (999 = chưa từng)", min: 0, max: 999 },
  { key: "previous", label: "Số lần liên hệ trước đây", min: 0, max: 7 },
  { key: "emp.var.rate", label: "Tỷ lệ thay đổi việc làm", min: -3.4, max: 1.4, step: 0.1 },
  { key: "cons.price.idx", label: "Chỉ số giá tiêu dùng", min: 92.201, max: 94.767, step: 0.001 },
  { key: "cons.conf.idx", label: "Chỉ số niềm tin tiêu dùng", min: -50.8, max: -26.9, step: 0.1 },
  { key: "euribor3m", label: "Lãi suất Euribor 3 tháng", min: 0.634, max: 5.045, step: 0.001 },
  { key: "nr.employed", label: "Số lao động (nghìn)", min: 4963.6, max: 5228.1, step: 0.1 },
];

export default function Home() {
  const [lead, setLead] = useState<Lead>(initialLead);
  const [prediction, setPrediction] = useState<Prediction | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function update(key: keyof Lead, event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    const value = event.target.type === "number" ? Number(event.target.value) : event.target.value;
    setLead((current) => ({ ...current, [key]: value }));
  }

  function fillSample() {
    const highIntent: Lead = {
      ...initialLead,
      age: 67,
      job: "retired",
      marital: "married",
      education: "high.school",
      contact: "cellular",
      month: "mar",
      campaign: 1,
      pdays: 6,
      previous: 2,
      poutcome: "success",
      "emp.var.rate": -1.8,
      "cons.price.idx": 92.843,
      "cons.conf.idx": -50,
      euribor3m: 1.3,
      "nr.employed": 5099.1,
    };
    setLead(highIntent);
    setPrediction(null);
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(lead),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(typeof payload.detail === "string" ? payload.detail : "Thông tin đầu vào chưa hợp lệ.");
      }
      setPrediction(payload as Prediction);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể kết nối tới máy chủ.");
    } finally {
      setLoading(false);
    }
  }

  function field(key: keyof Lead, label: string, options?: string[]) {
    if (options) {
      return (
        <div className="field" key={key}>
          <label htmlFor={key}>{label}</label>
          <select id={key} value={String(lead[key])} onChange={(event) => update(key, event)}>
            {options.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
        </div>
      );
    }
    const definition = numeric.find((item) => item.key === key);
    if (!definition) return null;
    return (
      <div className="field" key={key}>
        <label htmlFor={key}>{label}</label>
        <input
          id={key}
          type="number"
          min={definition.min}
          max={definition.max}
          step={definition.step ?? 1}
          required
          value={Number(lead[key])}
          onChange={(event) => update(key, event)}
        />
      </div>
    );
  }

  return (
    <>
      <div className="page-heading">
        <span className="eyebrow">Bank Marketing · Lead scoring</span>
        <h1>Ưu tiên đúng khách hàng, đúng thời điểm</h1>
        <p>Ước tính khả năng đăng ký tiền gửi có kỳ hạn để đội ngũ telesales tập trung vào những khách hàng tiềm năng nhất.</p>
      </div>
      <div className="form-layout">
        <form className="card form-card" onSubmit={submit}>
          <h2 className="section-title">Thông tin khách hàng & chiến dịch</h2>
          <p className="section-subtitle">Điền thông tin có sẵn trước cuộc gọi. Mô hình không sử dụng thời lượng cuộc gọi.</p>
          <div className="fields-grid">
            {field("age", "Tuổi")}
            {field("job", "Nghề nghiệp", categorical.find((item) => item.key === "job")?.options)}
            {field("marital", "Tình trạng hôn nhân", categorical.find((item) => item.key === "marital")?.options)}
            {field("housing", "Vay mua nhà", categorical.find((item) => item.key === "housing")?.options)}
            {field("loan", "Vay cá nhân", categorical.find((item) => item.key === "loan")?.options)}
            {field("contact", "Kênh liên hệ", categorical.find((item) => item.key === "contact")?.options)}
            {field("month", "Tháng liên hệ", categorical.find((item) => item.key === "month")?.options)}
            {field("campaign", "Số lần liên hệ chiến dịch này")}
          </div>
          <details className="more-fields">
            <summary>Thông tin thêm</summary>
            <div className="fields-grid">
              {categorical.filter((item) => ["education", "default", "day_of_week", "poutcome"].includes(item.key)).map((item) => field(item.key, item.label, item.options))}
              {numeric.filter((item) => item.key !== "age" && item.key !== "campaign").map((item) => field(item.key, item.label))}
            </div>
          </details>
          <div className="form-actions">
            <button className="primary-button" type="submit" disabled={loading}>
              {loading ? <LoaderCircle size={17} className="spin" /> : <Sparkles size={17} />}
              {loading ? "Đang chấm điểm..." : "Chấm điểm khách hàng"}
            </button>
            <button className="text-button" type="button" onClick={fillSample}>Điền mẫu khách hàng</button>
          </div>
          {error && <div className="error-box" role="alert">{error}</div>}
        </form>

        <aside className="card result-card" aria-live="polite">
          {prediction ? (
            <>
              <div className="result-heading">
                <div><span className="eyebrow">Kết quả chấm điểm</span><h2 className="section-title">{prediction.prediction === "yes" ? "Có khả năng đăng ký" : "Khả năng đăng ký thấp"}</h2></div>
                <span className="tier-pill"><Check size={14} />{prediction.priority_tier}</span>
              </div>
              <div className="probability">{(prediction.probability * 100).toFixed(1)}%</div>
              <div className="progress-track"><div className="progress-fill" style={{ width: `${prediction.probability * 100}%` }} /></div>
              <p className="section-subtitle" style={{ marginTop: 10 }}>Xác suất đăng ký tiền gửi có kỳ hạn</p>
              <h3 className="section-title">Yếu tố quan trọng của mô hình</h3>
              <ul className="factor-list">
                {prediction.top_factors.map((factor) => (
                  <li key={factor.feature}><span>{factor.feature}</span><strong>{(factor.importance * 100).toFixed(1)}%</strong></li>
                ))}
              </ul>
              <div className="notice">Ưu tiên Top 12% là ngưỡng tham khảo theo năng lực gọi khoảng 5.000 khách trên quy mô 41.188 khách hàng.</div>
            </>
          ) : (
            <div className="empty-state">
              <div className="empty-icon"><ArrowRight size={25} /></div>
              <h2>Sẵn sàng xếp hạng khách hàng</h2>
              <p>Nhập thông tin khách hàng, sau đó chấm điểm để xem xác suất và mức độ ưu tiên gọi.</p>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
