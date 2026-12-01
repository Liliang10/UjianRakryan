import React, { useState, useEffect } from "react";
import { bookingService } from "../../services/api";
import { formatRupiah, formatDateIndo } from "../../utils/formatters";
import { TopNav, Footer } from "../../components/layout/PortalLayout";
import {
  History,
  QrCode,
  Printer,
  Download,
  AlertTriangle,
  XCircle,
  Clock,
  CheckCircle,
  FileText,
  Search,
  ExternalLink,
  MessageSquare
} from "lucide-react";
import { Button, Badge, Skeleton, EmptyState, Modal } from "../../components/common/UIComponents";

export default function BookingHistoryPage() {
  const [bookings, setBookings] = useState([]);
  const [activeTab, setActiveTab] = useState("all"); // 'all', 'menunggu_pembayaran', 'dikonfirmasi', 'dibatalkan'
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [requestError, setRequestError] = useState("");

  // Modal / Receipt state
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [isTicketModalOpen, setIsTicketModalOpen] = useState(false);
  const [cancelModalBooking, setCancelModalBooking] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [isCancelling, setIsCancelling] = useState(false);

  useEffect(() => {
    loadBookings();
  }, [activeTab]);

  const loadBookings = async () => {
    setIsLoading(true);
    setRequestError("");
    try {
      const params = {};
      if (activeTab !== "all") params.status = activeTab;
      if (searchQuery) params.search = searchQuery;

      const data = await bookingService.getMyBookings(params);
      const rows = Array.isArray(data) ? data : data?.data || [];
      setBookings(rows.map((item) => ({
        ...item,
        bookingCode: item.kode_booking,
        fieldName: item.lapangan_nama,
        playDate: item.tanggal,
        slotTime: `${String(item.jam_mulai).slice(0, 5)} - ${String(item.jam_selesai).slice(0, 5)}`,
        totalAmount: item.total_biaya,
        createdAt: item.created_at,
      })));
    } catch (err) {
      setBookings([]);
      setRequestError(err.message || "Gagal memuat riwayat booking.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancelBooking = async () => {
    if (!cancelModalBooking) return;
    setIsCancelling(true);
    try {
      await bookingService.cancelBooking(cancelModalBooking.id, cancelReason);
      setCancelModalBooking(null);
      setCancelReason("");
      loadBookings();
    } catch (err) {
      alert(err.message || "Gagal membatalkan reservasi.");
    } finally {
      setIsCancelling(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPDF = () => {
    // In real backend, window.open or triggers PDF stream
    window.print();
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case "menunggu_pembayaran":
        return <Badge variant="warning" dot={true}>Menunggu Pembayaran</Badge>;
      case "dikonfirmasi":
        return <Badge variant="success" dot={true}>Dikonfirmasi</Badge>;
      case "selesai":
        return <Badge variant="info" dot={true}>Selesai Main</Badge>;
      case "dibatalkan":
        return <Badge variant="danger" dot={true}>Dibatalkan</Badge>;
      default:
        return <Badge variant="neutral">{status}</Badge>;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <div className="no-print">
        <TopNav />
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full no-print">
        {/* Breadcrumb & Header Title */}
        <div className="mb-6">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
            PORTAL PENYEWA / RIWAYAT & BUKTI RESERVASI
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Riwayat & E-Tiket Booking</h1>
              <p className="text-xs text-slate-500 mt-1">
                Pantau status sewa lapangan, kelola pesanan tertunda, dan unduh bukti transaksi resmi.
              </p>
            </div>
            {/* Summary Metrics */}
            <div className="flex items-center gap-3">
              <div className="bg-white px-4 py-2 rounded-xl border border-slate-200 text-left">
                <span className="text-[10px] text-slate-400 block font-bold uppercase">BOOKING AKTIF</span>
                <span className="text-base font-extrabold text-slate-900">
                  {bookings.filter((b) => b.status === "menunggu_pembayaran" || b.status === "dikonfirmasi").length} Jadwal
                </span>
              </div>
              <div className="bg-white px-4 py-2 rounded-xl border border-slate-200 text-left">
                <span className="text-[10px] text-slate-400 block font-bold uppercase">SELESAI MAIN</span>
                <span className="text-base font-extrabold text-emerald-600">
                  {bookings.filter((b) => b.status === "selesai").length} Jam
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Tab Filters & Search Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 bg-white p-3 rounded-2xl border border-slate-200">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
            {[
              { id: "all", label: "Semua" },
              { id: "menunggu_pembayaran", label: "Menunggu Pembayaran" },
              { id: "dikonfirmasi", label: "Dikonfirmasi / Selesai" },
              { id: "dibatalkan", label: "Dibatalkan" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                  activeTab === tab.id
                    ? "bg-slate-900 text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Cari Kode atau Lapangan..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && loadBookings()}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#22C55E]"
            />
          </div>
        </div>

        {/* Loading Skeletons */}
        {isLoading && (
          <div className="space-y-4">
            {[1, 2, 3].map((n) => (
              <div key={n} className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
                <Skeleton className="h-6 w-1/4" />
                <Skeleton className="h-10 w-full" />
              </div>
            ))}
          </div>
        )}

        {requestError && !isLoading && (
          <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            Gagal memuat riwayat booking: {requestError}
          </div>
        )}

        {/* Empty State */}
        {!isLoading && !requestError && bookings.length === 0 && (
          <EmptyState
            icon={History}
            title="Belum ada riwayat booking"
            description="Anda belum memiliki daftar reservasi lapangan. Silakan cari lapangan dan booking slot pilihan Anda."
            actionLabel="Jelajahi Lapangan Sekarang"
            onAction={() => (window.location.href = "/lapangan")}
          />
        )}

        {/* Bookings List Cards */}
        {!isLoading && !requestError && bookings.length > 0 && (
          <div className="space-y-4">
            {bookings.map((item) => {
              const isWaitingPayment = item.status === "menunggu_pembayaran";
              const isConfirmed = item.status === "dikonfirmasi" || item.status === "selesai";

              return (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:border-slate-300 transition-all"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    {/* Col 1: Booking Code & Field Info */}
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-extrabold text-slate-900">
                          #{item.bookingCode || `BK-${item.id}`}
                        </span>
                        {getStatusBadge(item.status)}
                      </div>
                      <h3 className="text-base font-bold text-slate-800">{item.fieldName}</h3>
                      <p className="text-xs text-slate-500">
                        Dipesan pada: {formatDateIndo(item.createdAt || new Date())}
                      </p>
                    </div>

                    {/* Col 2: Schedule & Slots */}
                    <div className="text-xs text-slate-600 bg-slate-50 px-4 py-2.5 rounded-xl border border-slate-200/80">
                      <div className="font-semibold text-slate-800 flex items-center gap-1.5 mb-1">
                        <Clock className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{item.playDate || "Jadwal Bermain"}</span>
                      </div>
                      <div className="text-slate-500">
                        {item.slotTime}
                      </div>
                    </div>

                    {/* Col 3: Price */}
                    <div className="text-left md:text-right">
                      <span className="text-[10px] text-slate-400 block uppercase font-bold">TOTAL BIAYA</span>
                      <div className="text-lg font-extrabold text-slate-900">
                        {formatRupiah(item.totalAmount)}
                      </div>
                      {isWaitingPayment && (
                        <span className="text-[11px] text-rose-500 font-medium">Batas: 15 menit</span>
                      )}
                    </div>

                    {/* Col 4: Action Buttons */}
                    <div className="flex items-center gap-2 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100">
                      {/* E-Tiket Bukti Booking (Bisa dilihat jika dikonfirmasi atau selesai) */}
                      {isConfirmed && (
                        <Button
                          variant="outline"
                          size="sm"
                          icon={FileText}
                          onClick={() => {
                            setSelectedTicket(item);
                            setIsTicketModalOpen(true);
                          }}
                        >
                          E-Tiket & Struk
                        </Button>
                      )}

                      {/* Batalkan Booking: HANYA untuk status menunggu_pembayaran */}
                      {isWaitingPayment && (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-rose-600 hover:bg-rose-50 border border-rose-200"
                            onClick={() => setCancelModalBooking(item)}
                          >
                            Batalkan
                          </Button>
                          <Button
                            size="sm"
                            className="bg-[#22C55E] text-slate-950 font-bold"
                            onClick={() => {
                              setSelectedTicket(item);
                              setIsTicketModalOpen(true);
                            }}
                          >
                            Bayar Sekarang
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Reschedule / Help Banner */}
        <div className="mt-12 bg-white rounded-2xl border border-slate-200 p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-900 text-[#22C55E] flex items-center justify-center shrink-0">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900">Butuh Jadwal Ulang (Reschedule) atau Refund?</h4>
              <p className="text-xs text-slate-500">
                Hubungi pengelola lapangan selambat-lambatnya 6 jam sebelum jam tanding dimulai.
              </p>
            </div>
          </div>
          <a
            href="https://wa.me/6281230944410"
            target="_blank"
            rel="noreferrer"
            className="text-xs font-bold text-slate-800 bg-slate-100 hover:bg-slate-200 px-4 py-2.5 rounded-xl transition-colors"
          >
            WhatsApp Helpdesk
          </a>
        </div>
      </main>

      {/* MODAL / STRUK CETAK: E-Tiket & Bukti Resmi */}
      {selectedTicket && (
        <Modal
          isOpen={isTicketModalOpen}
          onClose={() => setIsTicketModalOpen(false)}
          title="Bukti Reservasi & E-Tiket Resmi"
          maxWidth="max-w-md"
        >
          {/* Printable Invoice Container */}
          <div id="printable-receipt" className="space-y-4">
            <div className="text-center pb-4 border-b border-dashed border-slate-300">
              <div className="flex items-center justify-center gap-1.5 mb-1">
                <span className="font-extrabold text-xl text-slate-900">Arena<span className="text-[#22C55E]">Fit</span></span>
              </div>
              <p className="text-[11px] text-slate-500">STRUK BUKTI PEMBAYARAN & E-TIKET RESMI</p>
              <p className="text-xs font-mono font-bold text-slate-800 mt-2">
                #{selectedTicket.bookingCode || `BK-${selectedTicket.id}`}
              </p>
            </div>

            {/* QR Mock code */}
            <div className="py-2 text-center bg-slate-50 rounded-xl border border-slate-200">
              <QrCode className="w-28 h-28 mx-auto text-slate-800" />
              <p className="text-[10px] text-slate-400 mt-1 uppercase tracking-wider font-mono">
                Tunjukkan QR ini ke Petugas Kasir Lapangan
              </p>
            </div>

            {/* Detail rows */}
            <div className="text-xs space-y-2 py-2 border-b border-dashed border-slate-300">
              <div className="flex justify-between">
                <span className="text-slate-500">Lapangan:</span>
                <span className="font-bold text-slate-800">{selectedTicket.fieldName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Tanggal:</span>
                <span className="font-semibold text-slate-800">{selectedTicket.playDate || "Hari Ini"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Status Pembayaran:</span>
                <span className="font-bold uppercase text-emerald-600">{selectedTicket.status}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Total Biaya:</span>
                <span className="font-extrabold text-slate-900">{formatRupiah(selectedTicket.totalAmount)}</span>
              </div>
            </div>

            <div className="text-[10px] text-slate-400 text-center leading-relaxed">
              Dicetak via ArenaFit Web Platform. Bukti sah hak pakai lapangan olahraga sesuai jadwal tercantum.
            </div>

            {/* Action buttons - Hidden during print via @media print */}
            <div className="no-print pt-3 flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                icon={Printer}
                onClick={handlePrint}
              >
                Cetak via Browser
              </Button>
              <Button
                className="flex-1 bg-slate-900 hover:bg-slate-800 text-white"
                icon={Download}
                onClick={handleDownloadPDF}
              >
                Unduh PDF
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal Batalkan Booking (Hanya untuk yang masih status menunggu_pembayaran) */}
      <Modal
        isOpen={!!cancelModalBooking}
        onClose={() => setCancelModalBooking(null)}
        title="Konfirmasi Pembatalan Booking"
      >
        <div className="space-y-4">
          <div className="p-3 bg-rose-50 text-rose-800 text-xs rounded-xl flex items-start gap-2 border border-rose-200">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Reservasi kode <strong>#{cancelModalBooking?.bookingCode || cancelModalBooking?.id}</strong> akan dibatalkan dan slot jam akan dilepaskan kembali ke publik.
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Alasan Pembatalan (Opsional)
            </label>
            <textarea
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Contoh: Perubahan jadwal anggota tim..."
              rows={3}
              className="w-full text-xs p-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-rose-400"
            />
          </div>

          <div className="flex gap-2 justify-end pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCancelModalBooking(null)}
            >
              Batal
            </Button>
            <Button
              variant="danger"
              size="sm"
              isLoading={isCancelling}
              onClick={handleCancelBooking}
            >
              Ya, Batalkan Reservasi
            </Button>
          </div>
        </div>
      </Modal>

      <div className="no-print">
        <Footer />
      </div>
    </div>
  );
}
