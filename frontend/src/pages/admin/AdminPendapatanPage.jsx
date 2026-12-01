import React, { useState, useEffect } from "react";
import { adminService, API_BASE_URL } from "../../services/api";
import { BackofficeLayout } from "../../components/layout/BackofficeLayout";
import { formatRupiah } from "../../utils/formatters";
import {
  ReceiptText,
  Calendar,
  FileSpreadsheet,
  FileDown,
  TrendingUp,
  Clock,
  Sparkles,
  Download,
  Filter,
  CheckCircle2,
  Moon,
  Sun
} from "lucide-react";
import { Button, Badge, Skeleton, EmptyState } from "../../components/common/UIComponents";

export default function AdminPendapatanPage() {
  const [summary, setSummary] = useState(null);
  const [fieldContributions, setFieldContributions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters - Default to current year to cover active bookings
  const now = new Date();
  const defaultStart = `${now.getFullYear()}-01-01`;
  const defaultEnd = `${now.getFullYear()}-12-31`;

  const [startDate, setStartDate] = useState(defaultStart);
  const [endDate, setEndDate] = useState(defaultEnd);
  const [fieldFilter, setFieldFilter] = useState("all");

  useEffect(() => {
    loadRevenueData();
  }, [startDate, endDate, fieldFilter]);

  const loadRevenueData = async () => {
    setIsLoading(true);
    try {
      const data = await adminService.getRevenueSummary({
        startDate,
        endDate,
        fieldId: fieldFilter !== "all" ? fieldFilter : undefined,
      });

      if (data) {
        const top = (data.per_lapangan && data.per_lapangan.length > 0) ? data.per_lapangan[0] : null;
        const totalRev = Number(data.ringkasan?.total_pendapatan || 0);
        const totalHrs = Number(data.ringkasan?.total_jam || 0);
        const totalTrx = Number(data.ringkasan?.total_transaksi || 0);

        setSummary({
          totalRevenue: totalRev,
          totalHours: totalHrs,
          totalTransactions: totalTrx,
          topField: top ? {
            name: top.lapangan_nama,
            category: top.jenis_lapangan_nama,
            revenue: Number(top.total_pendapatan || 0),
            hours: Number(top.total_jam || 0),
            bookings: Number(top.jumlah_transaksi || 0),
            percentage: totalRev > 0 ? ((Number(top.total_pendapatan) / totalRev) * 100).toFixed(1) : 0
          } : null
        });

        setFieldContributions((data.per_lapangan || []).map((item) => {
          const rev = Number(item.total_pendapatan || 0);
          const hrs = Number(item.total_jam || 0);
          return {
            name: item.lapangan_nama,
            category: item.jenis_lapangan_nama,
            totalBookings: Number(item.jumlah_transaksi || 0),
            totalHours: hrs,
            totalRevenue: rev,
            avgPerHour: hrs > 0 ? Math.round(rev / hrs) : 0,
            share: totalRev > 0 ? ((rev / totalRev) * 100).toFixed(1) : 0
          };
        }));
      }
    } catch (err) {
      setSummary(null);
      setFieldContributions([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleExport = async (type) => {
    if (type === "csv") {
      try {
        const token = localStorage.getItem("arenafit_token");
        const queryParams = new URLSearchParams();
        if (startDate) queryParams.set("start_date", startDate);
        if (endDate) queryParams.set("end_date", endDate);
        if (fieldFilter !== "all") queryParams.set("lapangan_id", fieldFilter);

        const response = await fetch(`${API_BASE_URL}/admin/rekap-pendapatan/ekspor?${queryParams.toString()}`, {
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          }
        });

        if (!response.ok) {
          throw new Error("Gagal mengekspor laporan pendapatan dari server.");
        }

        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.setAttribute("download", `Rekap-Pendapatan-ArenaFit-${startDate || "awal"}-sd-${endDate || "kini"}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      } catch (err) {
        alert(err.message || "Gagal mengunduh CSV");
      }
    } else {
      window.print();
    }
  };

  return (
    <BackofficeLayout roleRequired="admin">
      <div id="printable-report" className="space-y-6">
        {/* Header Khusus Cetak / Print PDF (Hanya Tampil saat Mode Print) */}
        <div className="hidden print:block pb-4 mb-4 border-b-2 border-slate-900">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-2xl font-black text-slate-900">Arena<span className="text-emerald-600">Fit</span></span>
                <span className="text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-bold">OFFICIAL REPORT</span>
              </div>
              <h1 className="text-lg font-bold text-slate-800">Laporan Rekapitulasi Pendapatan & Operasional Lapangan</h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Periode Analisis: <b>{startDate || "Semua"}</b> s.d. <b>{endDate || "Semua"}</b> • Dicetak pada: {new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" })}
              </p>
            </div>
            <div className="text-right text-xs text-slate-500">
              <p className="font-bold text-slate-800">Backoffice Finance & Ops</p>
              <p>Dokumen Resmi Terverifikasi</p>
            </div>
          </div>
        </div>

        {/* Top Header & Actions Layar Biasa (Disembunyikan saat print) */}
        <div className="no-print mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
              FINANCE & AUDIT / LAPORAN PENDAPATAN
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              Rekapitulasi Finansial & Operasional Lapangan
            </h1>
          </div>

          {/* Date Filter & Export Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-white border border-slate-200 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-800">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="bg-transparent focus:outline-none"
              />
              <span>–</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="bg-transparent focus:outline-none"
              />
            </div>

            <Button
              variant="outline"
              size="sm"
              className="text-slate-700 bg-white font-semibold"
              icon={FileDown}
              onClick={() => handleExport("pdf")}
            >
              Ekspor / Cetak PDF
            </Button>

            <Button
              size="sm"
              className="bg-[#22C55E] hover:bg-[#16A34A] text-slate-950 font-bold"
              icon={FileSpreadsheet}
              onClick={() => handleExport("csv")}
            >
              Ekspor Excel (.CSV)
            </Button>
          </div>
        </div>

        {/* Metric Cards Banner */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 print:grid-cols-3 print:gap-4 print-avoid-break">
          {/* Card 1: Total Omzet */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs relative overflow-hidden print:border print:p-4">
            <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">TOTAL PENDAPATAN</span>
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {formatRupiah(summary?.totalRevenue || 0)}
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
              <span>{summary?.totalTransactions || 0} Total Transaksi</span>
              <span className="text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded text-[10px]">
                Lunas / Selesai
              </span>
            </div>
          </div>

          {/* Card 2: Jam Tersewa */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs print:border print:p-4">
            <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">TOTAL DURASI OPERASIONAL</span>
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {summary?.totalHours || 0} <span className="text-sm font-normal text-slate-500">Jam Main</span>
            </div>
            <div className="mt-2 text-xs text-slate-500">
              Rata-rata: <b>{formatRupiah(summary?.totalHours > 0 ? Math.round((summary?.totalRevenue || 0) / summary.totalHours) : 0)}</b> / jam
            </div>
          </div>

          {/* Card 3: Lapangan Terlaris */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs print:border print:p-4">
            <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">LAPANGAN KONTRIBUSI TERTINGGI</span>
            <div className="text-lg sm:text-xl font-extrabold text-slate-900 truncate">
              {summary?.topField?.name || "Belum Ada Transaksi"}
            </div>
            <div className="mt-2 text-xs text-emerald-600 font-bold">
              {formatRupiah(summary?.topField?.revenue || 0)}
              {summary?.topField?.percentage ? (
                <span className="text-slate-400 font-normal ml-1">({summary.topField.percentage}% dari omzet)</span>
              ) : null}
            </div>
          </div>
        </div>

        {/* Kontribusi Pendapatan per Lapangan Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden print:border print:rounded-none print-avoid-break">
          <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Rincian Finansial Menurut Lapangan</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Daftar breakdown total pemesanan, jam pemakaian, dan pendapatan bruto setiap unit lapangan.
              </p>
            </div>
            <span className="text-xs text-slate-400 no-print">Sumber Data: MySQL Real-time</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase print:bg-slate-100">
                <tr>
                  <th className="py-3 px-4">NAMA LAPANGAN</th>
                  <th className="py-3 px-4">KATEGORI OLAHRAGA</th>
                  <th className="py-3 px-4 text-center">TOTAL SEWA</th>
                  <th className="py-3 px-4 text-center">TOTAL JAM</th>
                  <th className="py-3 px-4">TARIF RATA-RATA</th>
                  <th className="py-3 px-4">PENDAPATAN BRUTO</th>
                  <th className="py-3 px-4 text-right">KONTRIBUSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading && (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400">
                      Memuat ringkasan finansial...
                    </td>
                  </tr>
                )}

                {!isLoading && fieldContributions.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-8">
                      <EmptyState
                        title="Tidak ada data pendapatan"
                        description="Belum ada transaksi sewa terselesaikan pada rentang tanggal yang dipilih."
                      />
                    </td>
                  </tr>
                )}

                {!isLoading &&
                  fieldContributions.map((fc, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-bold text-slate-900">
                        {fc.name}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {fc.category || "-"}
                      </td>
                      <td className="py-3 px-4 text-center font-semibold text-slate-800">
                        {fc.totalBookings} Booking
                      </td>
                      <td className="py-3 px-4 text-center font-bold text-slate-800">
                        {fc.totalHours} Jam
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600">
                        {formatRupiah(fc.avgPerHour)} / jam
                      </td>
                      <td className="py-3 px-4 font-extrabold text-emerald-600">
                        {formatRupiah(fc.totalRevenue)}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-slate-700">
                        {fc.share}%
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Tanda Tangan Khusus Mode Cetak */}
        <div className="hidden print:block pt-8 text-xs text-slate-700 print-avoid-break">
          <div className="grid grid-cols-2 gap-8 text-center">
            <div>
              <p className="text-slate-500 mb-16">Dibuat Oleh (Admin Keuangan):</p>
              <p className="font-bold underline text-slate-900">Siti Rahmawati</p>
              <p className="text-[11px] text-slate-500">Super Administrator ArenaFit</p>
            </div>
            <div>
              <p className="text-slate-500 mb-16">Disetujui Oleh (Direksi Operasional):</p>
              <p className="font-bold underline text-slate-900">Manajemen ArenaFit</p>
              <p className="text-[11px] text-slate-500">PT Arena Fit Solusindo</p>
            </div>
          </div>
        </div>

        {/* Bottom Notes (Disembunyikan saat print agar hemat kertas) */}
        <div className="no-print grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 bg-white rounded-2xl border border-slate-200 flex items-start gap-3">
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl shrink-0">
              <Moon className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-bold text-slate-900">Komponen Tarif Bertingkat</h4>
              <p className="text-slate-500 mt-1">
                Sesi jam malam secara otomatis memberlakukan premi lampu yang terdata ke total pendapatan. Sistem mengagregasi tarif siang dan malam secara otomatis.
              </p>
            </div>
          </div>

          <div className="p-4 bg-white rounded-2xl border border-slate-200 flex items-start gap-3">
            <div className="p-2 bg-sky-50 text-sky-600 rounded-xl shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-bold text-slate-900">Sinkronisasi Audit Transaksi</h4>
              <p className="text-slate-500 mt-1">
                Seluruh transaksi terekam melalui kasir fisik (Tunai/QRIS) dan booking online via ArenaFit App tanpa ada selisih piutang yang tertunda pada periode aktif ini.
              </p>
            </div>
          </div>
        </div>
      </div>
    </BackofficeLayout>
  );
}
