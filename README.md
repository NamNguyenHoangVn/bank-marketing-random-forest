<div align="center">
  <h1>Bank Marketing Telesales Ranking</h1>
  <p>TT-03-Random-Forest · Xếp hạng khách hàng tiềm năng cho chiến dịch telesales</p>
  <p>
    <a href="https://github.com/NamNguyenHoangVn/bank-marketing-random-forest"><img src="https://img.shields.io/badge/Python-3.14-3776AB?style=for-the-badge&logo=python&logoColor=white" alt="Python"></a>
    <a href="https://scikit-learn.org/"><img src="https://img.shields.io/badge/scikit--learn-Random%20Forest-F7931E?style=for-the-badge&logo=scikitlearn&logoColor=white" alt="scikit-learn"></a>
    <a href="https://fastapi.tiangolo.com/"><img src="https://img.shields.io/badge/FastAPI-API-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI"></a>
    <a href="https://nextjs.org/"><img src="https://img.shields.io/badge/Next.js-Static%20Export-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js"></a>
  </p>
  <p>
    <a href="https://huggingface.co/hoangnam12332/bank-marketing-rf"><img src="https://img.shields.io/badge/Hugging%20Face-Model-FFD21E?style=for-the-badge&logo=huggingface&logoColor=black" alt="HF Model"></a>
    <a href="https://huggingface.co/datasets/hoangnam12332/bank-marketing-uci"><img src="https://img.shields.io/badge/Hugging%20Face-Dataset-FFD21E?style=for-the-badge&logo=huggingface&logoColor=black" alt="HF Dataset"></a>
  </p>
</div>

## English

An end-to-end telesales lead-ranking application built on the UCI Bank Marketing dataset. It estimates whether a customer will subscribe to a term deposit, helping a calling team prioritize a limited outreach list. The dataset contains 41,188 examples and 20 predictors; `y` is the subscription outcome.

**Anti-leakage by design:** `duration` is removed before splitting, cross-validation, training, and inference. Call duration is only known after a call ends and would make a pre-call ranking unusable.

### Ranking and evaluation

The reference calling capacity is 5,000 of 41,188 customers (12.14%). `Precision@Top12%` is measured on the same fraction of the held-out test set; `Lift@Top12%` compares that precision with random calling. Because the original dataset has 41,188 records, the interface's `45,000 → Top 5,000` display is an operational scale illustration.

Held-out test results (seed 42; stratified 80/20 split):

| Metric | Score |
| --- | ---: |
| ROC-AUC | 0.8131 |
| PR-AUC | 0.4937 |
| F1 | 0.5226 |
| Recall | 0.6282 |
| Precision | 0.4474 |
| Precision@Top12% | 0.5155 |
| Lift@Top12% | 4.58× |

The 5-fold Stratified CV benchmark is reported on the training split:

| Model | ROC-AUC | PR-AUC | F1 | Precision | Recall |
| --- | ---: | ---: | ---: | ---: | ---: |
| Dummy | 0.5000 | 0.1127 | 0.0000 | 0.0000 | 0.0000 |
| Logistic Regression | 0.7889 | 0.4493 | 0.3386 | 0.6574 | 0.2282 |
| Decision Tree | 0.6206 | 0.1790 | 0.3196 | 0.3066 | 0.3340 |
| Random Forest | 0.7707 | 0.4092 | 0.3669 | 0.5433 | 0.2775 |

The test metrics and five-fold stratified benchmark are generated in [`artifacts/metadata.json`](./artifacts/metadata.json); the cumulative gains/lift curve is in [`artifacts/lift_curve.json`](./artifacts/lift_curve.json).

### Project layout

```text
.
├── api.py
├── artifacts/                 # tracked model metrics and chart data
├── bank-additional-full.csv    # UCI source data (semicolon-delimited)
├── bank_marketing_rf.pkl       # fitted preprocessing + Random Forest pipeline
├── frontend/                  # Next.js App Router, static export
├── main.py                     # benchmark, tune, evaluate, export
├── ml_utils.py                 # shared data, preprocessing, metrics, artifacts
├── requirements.txt
└── start_public.sh
```

### Run locally

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python main.py
cd frontend
npm ci
npm run build
cd ..
uvicorn api:app --host 127.0.0.1 --port 8000
```

Open <http://127.0.0.1:8000>. If the CSV is missing, the training loader downloads the official UCI archive; it can also be placed in the project root as `bank-additional-full.csv`.

To build a temporary public URL, install `cloudflared` and run `./start_public.sh`. The tunnel URL is ephemeral and is intentionally not stored in GitHub metadata.

### Data attribution

Moro, S., Rita, P., & Cortez, P. (2014). *Bank Marketing*. UCI Machine Learning Repository. <https://doi.org/10.24432/C5K306>. The dataset is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Tiếng Việt

Ứng dụng xếp hạng khách hàng tiềm năng cho chiến dịch telesales, sử dụng dữ liệu Bank Marketing của UCI. Mô hình ước tính khả năng khách hàng đăng ký tiền gửi có kỳ hạn, giúp đội ngũ gọi điện ưu tiên danh sách phù hợp.

**Chống rò rỉ dữ liệu:** `duration` được loại bỏ trước khi chia tập, cross-validation, huấn luyện và suy luận. Đây là thời lượng chỉ biết sau khi cuộc gọi kết thúc, không thể dùng để xếp hạng trước cuộc gọi.

### Xếp hạng và đánh giá

Năng lực tham chiếu là 5.000 trên 41.188 khách hàng (12,14%). `Precision@Top12%` đo tỷ lệ đồng ý trong nhóm được xếp hạng cao nhất trên tập kiểm thử; `Lift@Top12%` so sánh với gọi ngẫu nhiên. Giao diện `45.000 → Top 5.000` minh họa quy mô vận hành dự kiến.

Kết quả kiểm thử và benchmark Stratified CV 5-fold được lưu trong [`artifacts/metadata.json`](./artifacts/metadata.json); biểu đồ gains/lift nằm trong [`artifacts/lift_curve.json`](./artifacts/lift_curve.json).

### Chạy ứng dụng

Làm theo các lệnh ở mục **Run locally**. Nếu thiếu CSV, chương trình tự tải bộ dữ liệu chính thức từ UCI. Có thể chạy `./start_public.sh` để dựng giao diện và mở Cloudflare Tunnel tạm thời; không lưu URL tạm này vào GitHub.

### Nguồn dữ liệu

Moro, S., Rita, P., & Cortez, P. (2014). *Bank Marketing*. UCI Machine Learning Repository. <https://doi.org/10.24432/C5K306>. Giấy phép dữ liệu [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
