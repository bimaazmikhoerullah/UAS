import React, { useState } from 'react';
import { MonitorCheck, ShieldCheck, Store } from 'lucide-react';
import { ASSET_IMAGES } from '@/src/data/mockData';
import { BrandLogo } from './BrandLogo';

export interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const AuthLayout: React.FC<AuthLayoutProps> = ({
  title,
  subtitle,
  children,
  footer,
}) => {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col lg:flex-row">
      {/* Left Branding Panel — Desktop Split Screen */}
      <aside className="hidden lg:flex lg:w-[48%] xl:w-[50%] bg-[#1E3A8A] text-white flex-col justify-between p-10 xl:p-14 relative overflow-hidden">
        {/* Subtle architectural blue grid decoration */}
        <div
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, #DBEAFE 1px, transparent 0)',
            backgroundSize: '28px 28px',
          }}
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center justify-between">
          <BrandLogo size="lg" tone="light" />
        </div>

        <div className="relative z-10 max-w-xl my-auto py-8 space-y-6">
          <div className="space-y-3">
            <h2 className="font-display text-3xl xl:text-4xl font-bold tracking-tight text-white leading-tight [text-wrap:balance]">
              Manage Your Business Smarter.
            </h2>
            <p className="text-[#DBEAFE] text-base leading-relaxed max-w-lg">
              Kelola transaksi kasir, pantau stok outlet secara real-time, dan
              rapikan laporan penjualan harian dalam satu sistem kasir yang cepat
              dan mudah dipelajari.
            </p>
          </div>

          {/* POS Showcase Illustration */}
          <div className="rounded-2xl overflow-hidden border border-white/15 bg-[#172554] shadow-lg aspect-[4/3] w-full max-w-lg">
            {!imgError ? (
              <img
                src={ASSET_IMAGES.authShowcase}
                alt="Terminal kasir WARUNG POS di meja pelayanan toko modern"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-[#1E40AF]/40 space-y-3">
                <Store className="w-12 h-12 text-[#DBEAFE]" aria-hidden="true" />
                <p className="font-display font-semibold text-white">
                  WARUNG POS Cashier Terminal
                </p>
                <p className="text-xs text-[#DBEAFE]">
                  Point-of-sale terintegrasi untuk kasir dan pemilik outlet
                </p>
              </div>
            )}
          </div>

          {/* Concise feature list without pill clutter */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 text-sm text-[#EFF6FF]">
            <div className="flex items-start gap-2.5">
              <MonitorCheck className="w-4 h-4 text-[#93C5FD] mt-0.5 shrink-0" aria-hidden="true" />
              <span>Kasir cepat untuk meja toko, tablet, maupun ponsel</span>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#93C5FD] mt-0.5 shrink-0" aria-hidden="true" />
              <span>Keamanan akses berbasis PIN kasir 6 digit per outlet</span>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-[#BFDBFE] flex items-center gap-2">
          <span>WARUNG POS Merchant Platform</span>
          <span aria-hidden="true">·</span>
          <span>Blue &amp; White Retail Interface</span>
        </div>
      </aside>

      {/* Right Auth Form Column */}
      <main className="flex-1 flex flex-col justify-between min-h-screen px-4 py-6 sm:px-8 sm:py-8 lg:px-12 xl:px-16">
        {/* Compact Mobile Branding Header */}
        <header className="lg:hidden flex items-center justify-between pb-4 border-b border-[#E2E8F0]">
          <BrandLogo size="sm" tone="dark" />
          <span className="text-xs font-medium text-[#64748B]">
            Merchant Access
          </span>
        </header>

        <div className="flex-1 flex items-center justify-center py-6 sm:py-10">
          <div className="w-full max-w-[440px] space-y-6">
            {/* Mobile Headline Context */}
            <div className="lg:hidden space-y-1 text-left">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                Manage Your Business Smarter.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs p-6 sm:p-8 space-y-6">
              <div className="space-y-1.5">
                <h1 className="font-display text-2xl font-bold text-[#1E3A8A] tracking-tight">
                  {title}
                </h1>
                <p className="text-sm text-[#64748B] leading-relaxed">
                  {subtitle}
                </p>
              </div>

              {children}
            </div>

            {footer && <div className="text-center text-sm text-[#64748B]">{footer}</div>}
          </div>
        </div>

        <footer className="pt-4 text-center text-xs text-[#64748B]">
          <span>© 2026 WARUNG POS</span>
          <span className="mx-2" aria-hidden="true">·</span>
          <span>Simulasi Antarmuka Frontend</span>
        </footer>
      </main>
    </div>
  );
};
