import React, { useState, useEffect } from "react";
import { bookingService, fieldService } from "../../services/api";
import { BackofficeLayout } from "../../components/layout/BackofficeLayout";
import { formatRupiah, formatDateIndo } from "../../utils/formatters";
import {
  CalendarDays,
  Clock,
  Plus,
  Search,
  CheckCircle,
  XCircle,
  Check,
  CreditCard,
  User,
  Phone,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  Activity
} from "lucide-react";
import { Button, Badge, Skeleton, EmptyState, Modal, InputField } from "../../components/common/UIComponents";

export default function PetugasDashboardPage() {
  const [bookings, setBookings] = useState([]);
  const [fieldList, setFieldList] = useState([]);
  const [walkInSlots, setWalkInSlots] = useState([]);
  const [isLoadingWalkInSlots, setIsLoadingWalkInSlots] = useState(false);
  const [walkInScheduleError, setWalkInScheduleError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [requestError, setRequestError] = useState("");

  // Pagination & Filter params
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [totalRows, setTotalRows] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");

  // Walk-in modal
  const [isWalkInModalOpen, setIsWalkInModalOpen] = useState(false);
  const [walkInData, setWalkInData] = useState({
    customerName: "",
    customerPhone: "",
    fieldId: "",
    slotHour: "",
    playDate: new Date().toISOString().split("T")[0],
  });

  // Action Confirmation Modals
  const [confirmModalData, setConfirmModalData] = useState(null); // { id, action: 'pay' | 'cancel' | 'complete' }
  const [isProcessingAction, setIsProcessingAction] = useState(false);

  useEffect(() => {
    loadDashboardData();
  }, [page, limit, statusFilter]);

  useEffect(() => {
    if (!isWalkInModalOpen || fieldList.length > 0) return;

    fieldService.getFields({ status: "aktif" })
      .then((data) => {
        const fields = Array.isArray(data) ? data : [];
        setFieldList(fields);
        if (fields.length > 0) {
          setWalkInData((current) => ({ ...current, fieldId: current.fieldId || String(fields[0].id) }));
        }
      })
      .catch((err) => setWalkInScheduleError(err.message || "Gagal memuat lapangan."));
  }, [isWalkInModalOpen, fieldList.length]);

  useEffect(() => {
    if (!isWalkInModalOpen || !walkInData.fieldId || !walkInData.playDate) {
      setWalkInSlots([]);
      return;
    }

    let active = true;
    setIsLoadingWalkInSlots(true);
    setWalkInScheduleError("");
    bookingService.getDailySlotGrid(walkInData.fieldId, walkInData.playDate)
      .then((slots) => {
        if (!active) return;
        const available = slots.filter((slot) => slot.status === "kosong");
        setWalkInSlots(available);
        setWalkInData((current) => ({
          ...current,
          slotHour: available.some((slot) => slot.jam_mulai === current.slotHour)
            ? current.slotHour
            : "",
        }));
      })
      .catch((err) => {
        if (!active) return;
        setWalkInSlots([]);
        setWalkInScheduleError(err.message || "Gagal memuat slot kosong.");
      })
      .finally(() => {
        if (active) setIsLoadingWalkInSlots(false);
      });

    return () => {
      active = false;
    };
  }, [isWalkInModalOpen, walkInData.fieldId, walkInData.playDate]);

  const loadDashboardData = async () => {
    setIsLoading(true);
    setRequestError("");
    try {
      const params = {
        page,
        limit,
        status: statusFilter !== "all" ? statusFilter : undefined,
        search: searchTerm || undefined,
      };

      const res = await bookingService.getFrontdeskBookings(params);
      const list = res?.bookings || res?.data?.bookings || (Array.isArray(res) ? res : []);
      setBookings(list.map((booking) => ({
        ...booking,
        bookingCode: booking.kode_booking,
        customerName: booking.penyewa_nama,
        customerPhone: booking.penyewa_no_hp,
        fieldName: booking.lapangan_nama,
        playDate: booking.tanggal,
        slotTime: `${String(booking.jam_mulai).slice(0, 5)} - ${String(booking.jam_selesai).slice(0, 5)}`,
        totalAmount: booking.total_biaya,
        paymentMethod: booking.metode_bayar,
        isWalkIn: Boolean(booking.dibuat_oleh_user_id),
      })));
      const total = res?.total_data || res?.pagination?.total_data || list.length;
      setTotalRows(total);
      setTotalPages(res?.total_pages || res?.pagination?.total_pages || Math.ceil(total / limit) || 1);
    } catch (err) {
      setBookings([]);
      setTotalRows(0);
      setTotalPages(1);
      setRequestError(err.message || "Gagal memuat daftar booking.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    loadDashboardData();
  };

  const handleCreateWalkIn = async (e) => {
    e.preventDefault();
    if (!walkInData.fieldId || !walkInData.slotHour) {
      setWalkInScheduleError("Pilih lapangan dan slot yang masih kosong.");
      return;
    }
    setIsProcessingAction(true);
    try {
      await bookingService.createWalkInBooking(walkInData);
      setIsWalkInModalOpen(false);
      setWalkInData({
        customerName: "",
        customerPhone: "",
        fieldId: "",
        slotHour: "",
        playDate: new Date().toISOString().split("T")[0],
      });
      loadDashboardData();
    } catch (err) {
      alert(err.message || "Gagal membuat reservasi walk-in.");
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleConfirmAction = async () => {
    if (!confirmModalData) return;
    setIsProcessingAction(true);
    try {
      if (confirmModalData.action === "pay") {
        const method = String(confirmModalData.method || "tunai").toLowerCase();
        await bookingService.confirmPayment(confirmModalData.booking.id, ["tunai","qris","transfer"].includes(method) ? method : "tunai");
      } else if (confirmModalData.action === "cancel") {
        await bookingService.cancelPetugasBooking(confirmModalData.booking.id);
      } else if (confirmModalData.action === "complete") {
        await bookingService.markComplete(confirmModalData.booking.id);
      }
      setConfirmModalData(null);
      loadDashboardData();
    } catch (err) {
      alert(err.message || "Gagal memproses aksi reservasi.");
    } finally {
      setIsProcessingAction(false);
    }
  };

  return (
    <BackofficeLayout roleRequired="frontdesk">
      {/* Title & Metric Bar Harian */}
      {requestError && (
        <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          Gagal memuat daftar booking: {requestError}
        </div>
      )}

      <div className="mb-6">
        <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
          OPERASIONAL HARIAN • LIVE MODE
        </div>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Kelola & Konfirmasi Booking</h1>
            <p className="text-xs text-slate-500 mt-1">
              Monitoring reservasi real-time, pencatatan tamu walk-in, dan validasi transaksi kasir.
            </p>
          </div>

          {/* Metric cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white px-4 py-3 rounded-2xl border border-slate-200 min-w-[140px]">
              <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
              <span>Total Booking</span>
                <CalendarDays className="w-4 h-4 text-slate-400" />
              </div>
            <div className="text-xl font-extrabold text-slate-900">{totalRows}</div>
            </div>

            <div className="bg-white px-4 py-3 rounded-2xl border border-slate-200 min-w-[140px]">
              <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
              <span>Menunggu (halaman ini)</span>
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
              </div>
              <div className="text-xl font-extrabold text-amber-600">
              {bookings.filter((booking) => booking.status === "menunggu_pembayaran").length}
              </div>
            </div>

            <div className="bg-white px-4 py-3 rounded-2xl border border-slate-200 min-w-[140px]">
              <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
              <span>Halaman</span>
                <Activity className="w-4 h-4 text-emerald-500" />
              </div>
            <div className="text-xl font-extrabold text-slate-900">{page} / {totalPages}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Action Bar & Quick Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 bg-white p-3.5 rounded-2xl border border-slate-200">
        <Button
          onClick={() => setIsWalkInModalOpen(true)}
          className="bg-[#22C55E] hover:bg-[#16A34A] text-slate-950 font-bold"
          icon={Plus}
        >
          + Buat Booking (Atas Nama Tamu Walk-in)
        </Button>

        {/* Search & Status Filters */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Cari kode/nama tamu..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#22C55E]"
            />
          </form>

          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
            {[
              { id: "all", label: "Semua" },
              { id: "menunggu_pembayaran", label: "Menunggu Bayar" },
              { id: "dikonfirmasi", label: "Dikonfirmasi" },
              { id: "selesai", label: "Selesai" },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => {
                  setStatusFilter(f.id);
                  setPage(1);
                }}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors ${
                  statusFilter === f.id
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Table Section (Server-Side Pagination Ready: Limit 10-15 rows) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-400 font-bold uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-4">WAKTU & KODE</th>
                <th className="py-3.5 px-4">PENYEWA & KONTAK</th>
                <th className="py-3.5 px-4">LAPANGAN</th>
                <th className="py-3.5 px-4">JADWAL MAIN</th>
                <th className="py-3.5 px-4">TOTAL BIAYA</th>
                <th className="py-3.5 px-4">STATUS</th>
                <th className="py-3.5 px-4 text-right">AKSI KASIR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {isLoading && (
                <tr>
                  <td colSpan={7} className="p-8 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-6 h-6 border-2 border-[#22C55E] border-t-transparent rounded-full animate-spin" />
                      <span className="text-xs text-slate-400">Memuat data booking dari server...</span>
                    </div>
                  </td>
                </tr>
              )}

              {!isLoading && !requestError && bookings.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-8">
                    <EmptyState
                      title="Tidak ada data transaksi"
                      description="Belum ada reservasi masuk sesuai kriteria pencarian Anda."
                    />
                  </td>
                </tr>
              )}

              {!isLoading && !requestError &&
                bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-mono font-bold text-slate-900">#{b.bookingCode || b.id}</div>
                      <span className="text-[10px] text-slate-400">
                        {b.isWalkIn ? (
                          <span className="bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded font-semibold">WALK-IN</span>
                        ) : (
                          "ONLINE APP"
                        )}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{b.customerName || "Tamu Kasir"}</div>
                      <div className="text-[11px] text-slate-500">{b.customerPhone || "-"}</div>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-800">{b.fieldName}</td>
                    <td className="py-3.5 px-4">
                      <div>{b.playDate}</div>
                      <div className="text-[11px] text-slate-500 font-mono">{b.slotTime}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{formatRupiah(b.totalAmount)}</div>
                      <span className="text-[10px] text-slate-400 capitalize">{b.paymentMethod || "Belum Bayar"}</span>
                    </td>
                    <td className="py-3.5 px-4">
                      {b.status === "menunggu_pembayaran" && (
                        <Badge variant="warning" dot={true}>Menunggu Bayar</Badge>
                      )}
                      {(b.status === "terkonfirmasi" || b.status === "dikonfirmasi") && (
                        <Badge variant="success" dot={true}>Lunas / Valid</Badge>
                      )}
                      {b.status === "selesai" && (
                        <Badge variant="info" dot={true}>Selesai Main</Badge>
                      )}
                      {b.status === "dibatalkan" && (
                        <Badge variant="danger" dot={true}>Batal</Badge>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {b.status === "menunggu_pembayaran" && (
                          <>
                            <Button
                              size="sm"
                              className="bg-[#22C55E] hover:bg-[#16A34A] text-slate-950 font-bold"
                              onClick={() => setConfirmModalData({ booking: b, action: "pay" })}
                            >
                              Konfirmasi Bayar
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-rose-600 hover:bg-rose-50"
                              onClick={() => setConfirmModalData({ booking: b, action: "cancel" })}
                            >
                              Batalkan
                            </Button>
                          </>
                        )}
                        {(b.status === "terkonfirmasi" || b.status === "dikonfirmasi") && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                            onClick={() => setConfirmModalData({ booking: b, action: "complete" })}
                          >
                            Tandai Selesai
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {/* Server-Side Pagination Bar */}
        <div className="px-6 py-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div>
            Menampilkan <strong className="text-slate-800">{bookings.length}</strong> dari{" "}
            <strong className="text-slate-800">{totalRows}</strong> booking (Server Indexed LIMIT {limit})
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              <ChevronLeft className="w-3.5 h-3.5 mr-1" />
              Sebelumnya
            </Button>
            <span className="px-3 py-1 font-bold text-slate-800 bg-slate-100 rounded-lg">
              Halaman {page} dari {totalPages || 1}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage(page + 1)}
            >
              Berikutnya
              <ChevronRight className="w-3.5 h-3.5 ml-1" />
            </Button>
          </div>
        </div>
      </div>

      {/* MODAL: Tambah Booking Tamu Walk-in */}
      <Modal
        isOpen={isWalkInModalOpen}
        onClose={() => setIsWalkInModalOpen(false)}
        title="Form Booking Walk-In (Atas Nama Tamu)"
      >
        <form onSubmit={handleCreateWalkIn} className="space-y-4">
          <InputField
            id="customerName"
            label="Nama Tamu / Pemesan"
            placeholder="Contoh: Rian Prakoso"
            type="text"
            icon={User}
            value={walkInData.customerName}
            onChange={(e) => setWalkInData({ ...walkInData, customerName: e.target.value })}
            required
          />

          <InputField
            id="customerPhone"
            label="Nomor WhatsApp Tamu"
            placeholder="08xxxxxxxxxx"
            type="tel"
            icon={Phone}
            value={walkInData.customerPhone}
            onChange={(e) => setWalkInData({ ...walkInData, customerPhone: e.target.value })}
            required
          />

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase">
                Pilih Lapangan
              </label>
              <select
                value={walkInData.fieldId}
                onChange={(e) => setWalkInData({ ...walkInData, fieldId: e.target.value, slotHour: "" })}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none"
                required
              >
                <option value="">-- Pilih Lapangan --</option>
                {fieldList.map((field) => (
                  <option key={field.id} value={String(field.id)}>{field.nama}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase">
                Tanggal Main
              </label>
              <input
                type="date"
                value={walkInData.playDate}
                onChange={(e) => setWalkInData({ ...walkInData, playDate: e.target.value, slotHour: "" })}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none"
                required
              />
            </div>
          </div>

          <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase">
                Slot Kosong
              </label>
              <select
                value={walkInData.slotHour}
                onChange={(e) => setWalkInData({ ...walkInData, slotHour: e.target.value })}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none"
                required
                disabled={isLoadingWalkInSlots || walkInSlots.length === 0}
              >
                <option value="">
                  {isLoadingWalkInSlots ? "Memuat slot..." : "Pilih slot kosong"}
                </option>
                {walkInSlots.map((slot) => (
                  <option key={slot.jam_mulai} value={slot.jam_mulai}>
                    {String(slot.jam_mulai).slice(0, 5)} - {String(slot.jam_selesai).slice(0, 5)} · {formatRupiah(slot.harga_per_jam)}
                  </option>
                ))}
              </select>
              {walkInScheduleError && (
                <p role="alert" className="mt-2 text-xs text-rose-600">{walkInScheduleError}</p>
              )}
              {!isLoadingWalkInSlots && !walkInScheduleError && walkInSlots.length === 0 && (
                <p className="mt-2 text-xs text-slate-500">Tidak ada slot kosong pada tanggal dan lapangan ini.</p>
              )}
          </div>

          <p className="text-xs text-slate-500">
            Tarif booking dihitung otomatis oleh backend berdasarkan jadwal dan tarif lapangan. Pembayaran dikonfirmasi melalui aksi kasir setelah booking dibuat.
          </p>

          <div className="pt-2 flex gap-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setIsWalkInModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              className="flex-1 bg-[#22C55E] text-slate-950 font-bold"
              isLoading={isProcessingAction}
            >
              Simpan & Terbitkan Struk
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Kasir Action Confirmation (Bayar, Batal, Selesai) */}
      <Modal
        isOpen={!!confirmModalData}
        onClose={() => setConfirmModalData(null)}
        title={
          confirmModalData?.action === "pay"
            ? "Konfirmasi Pembayaran Kasir"
            : confirmModalData?.action === "cancel"
            ? "Konfirmasi Pembatalan Booking"
            : "Tandai Sesi Lapangan Selesai"
        }
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            Booking: <strong>#{confirmModalData?.booking?.bookingCode || confirmModalData?.booking?.id}</strong> atas nama{" "}
            <strong>{confirmModalData?.booking?.customerName}</strong>.
          </p>

          {confirmModalData?.action === "pay" && (
            <div className="space-y-3">
              <label className="block text-xs font-semibold text-slate-700 uppercase">
                Pilih Jalur Bayar
              </label>
              <select
                defaultValue="Tunai"
                onChange={(e) => setConfirmModalData({ ...confirmModalData, method: e.target.value })}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-slate-50"
              >
                <option value="Tunai">Tunai / Cash Fisik</option>
                <option value="QRIS">QRIS Statis Kasir</option>
                <option value="Debit">Kartu Debit</option>
              </select>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setConfirmModalData(null)}
            >
              Batal
            </Button>
            <Button
              variant={confirmModalData?.action === "cancel" ? "danger" : "primary"}
              size="sm"
              isLoading={isProcessingAction}
              onClick={handleConfirmAction}
            >
              Proses Tindakan
            </Button>
          </div>
        </div>
      </Modal>
    </BackofficeLayout>
  );
}
