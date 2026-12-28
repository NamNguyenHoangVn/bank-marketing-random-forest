import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, BrainCircuit, PhoneCall } from "lucide-react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Xếp hạng Telesales Ngân hàng",
  description: "Ưu tiên khách hàng tiềm năng cho chiến dịch telesales.",
};

const tabs = [
  { href: "/", label: "Dự đoán", icon: PhoneCall },
  { href: "/analytics/", label: "Phân tích", icon: BarChart3 },
  { href: "/model/", label: "Mô hình", icon: BrainCircuit },
];

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi">
      <body>
        <header className="topbar">
          <Link className="brand" href="/">
            <span className="brand-mark"><PhoneCall size={19} /></span>
            <span>Xếp hạng Telesales Ngân hàng</span>
          </Link>
          <nav aria-label="Điều hướng chính">
            {tabs.map(({ href, label, icon: Icon }) => (
              <Link className="nav-link" href={href} key={href}>
                <Icon size={16} /> {label}
              </Link>
            ))}
          </nav>
        </header>
        <main className="page-shell">{children}</main>
        <footer className="site-footer">
          Dữ liệu: UCI Machine Learning Repository · Mô hình hỗ trợ ưu tiên,
          không thay thế đánh giá của nhân viên.
        </footer>
      </body>
    </html>
  );
}
