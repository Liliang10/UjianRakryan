import React, { useState, useEffect } from "react";
import { bookingService, fieldService } from "../../services/api";
import { BackofficeLayout } from "../../components/layout/BackofficeLayout";
import { formatRupiah } from "../../utils/formatters";
import {
  CalendarDays,
  Clock,
  Moon,
  User,
  Phone,
  RefreshCw,
  Printer,
} from "lucide-react";
import { Button, Badge, Skeleton, EmptyState, Modal, InputField } from "../../components/common/UIComponents";

export default function PetugasJadwalPage() {
  const [fieldList, setFieldList] = useState([]);
  const [selectedField, setSelectedField] = useState("");
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split("T")[0]);
  const [slots, setSlots] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [requestError, setRequestError] = useState("");

  // Quick Walk-in Side Panel form state
  const [walkInForm, setWalkInForm] = useState({
    customerName: "",
    customerPhone: "",
    selectedSlotHour: "",
    durationHours: 1,
  });

  const [isSubmittingWalkIn, setIsSubmittingWalkIn] = useState(false);

  useEffect(() => {
    let active = true;
    const loadFields = async () => {
      try {
        const data = await fieldService.getFields({ status: "aktif" });
        const list = Array.isArray(data) ? data : [];
        if (!active) return;
        setFieldList(list);
        if (list.length > 0) {
          setSelectedField(String(list[0].id));
        }
      } catch (err) {
        if (active) setRequestError(err.message || "Gagal memuat daftar lapangan.");
      }
    };
    loadFields();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    loadDailySlots();
  }, [selectedField, selectedDate]);

  const loadDailySlots = async () => {
    if (!selectedField) {
      setSlots([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setRequestError("");
    try {
      const slotData = await bookingService.getDailySlotGrid(selectedField, selectedDate);
      setSlots(Array.isArray(slotData) ? slotData : []);
    } catch (err) {
      setSlots([]);
      setRequestError(err.message || "Gagal memuat jadwal lapangan.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleWalkInSubmit = async (e) => {
    e.preventDefault();
    if (!selectedField || !walkInForm.selectedSlotHour) {
      alert("Pilih slot kosong dari jadwal sebelum membuat booking walk-in.");
      return;
    }
    const startIndex = slots.findIndex(
      (slot) => String(slot.jam_mulai).slice(0, 5) === walkInForm.selectedSlotHour.slice(0, 5)
    );
    const selectedSlots = startIndex < 0
      ? []
      : slots.slice(startIndex, startIndex + walkInForm.durationHours);
    const isRangeAvailable =
      selectedSlots.length === walkInForm.durationHours &&
      selectedSlots.every((slot, index) =>
        slot.status === "kosong" &&
        (index === 0 || selectedSlots[index - 1].jam_selesai === slot.jam_mulai)
      );
    if (!isRangeAvailable) {
      alert("Durasi pilihan melewati slot yang tidak tersedia. Pilih durasi atau slot lain.");
      return;
    }

    setIsSubmittingWalkIn(true);
    try {
      const booking = await bookingService.createWalkInBooking({
        fieldId: selectedField,
        playDate: selectedDate,
        customerName: walkInForm.customerName,
        customerPhone: walkInForm.customerPhone,
        slotHour: walkInForm.selectedSlotHour,
        durationHours: walkInForm.durationHours,
      });
      alert(`Booking ${booking.kode_booking} berhasil dibuat. Total: ${formatRupiah(booking.total_biaya)}. Pembayaran masih menunggu konfirmasi kasir.`);
      setWalkInForm({
        ...walkInForm,
        customerName: "",
        customerPhone: "",
        selectedSlotHour: "",
      });
      loadDailySlots();
    } catch (err) {
      alert(err.message || "Gagal mencatat walk-in.");
    } finally {
      setIsSubmittingWalkIn(false);
    }
  };

  const activeField = fieldList.find((field) => String(field.id) === String(selectedField));
  const walkInStartIndex = slots.findIndex(
    (slot) => String(slot.jam_mulai).slice(0, 5) === walkInForm.selectedSlotHour.slice(0, 5)
  );
  const selectedWalkInSlots = walkInStartIndex < 0
    ? []
    : slots.slice(walkInStartIndex, walkInStartIndex + walkInForm.durationHours);
  const walkInEstimate = selectedWalkInSlots.reduce(
    (total, slot) => total + Number(slot.harga_per_jam || 0),
    0
  );

  return (
    <BackofficeLayout roleRequired="frontdesk">
      {/* Top Header & Field / Date Selector */}
      <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
            OPERASIONAL JADWAL / LIVE GRID MANAGEMENT
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Matriks Kontrol Slot Lapangan</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Field Dropdown Dinamis dari Database */}
          <select
            value={selectedField}
            onChange={(e) => setSelectedField(e.target.value)}
            className="bg-white border border-slate-200 text-xs font-bold text-slate-800 px-3.5 py-2 rounded-xl focus:outline-none cursor-pointer"
          >
            {fieldList.map((f) => (
              <option key={f.id} value={String(f.id)}>
                {f.nama}
              </option>
            ))}
          </select>

          {/* Date Picker */}
          <div className="flex items-center gap-1 bg-white border border-slate-200 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-800">
            <CalendarDays className="w-4 h-4 text-slate-400" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent focus:outline-none cursor-pointer"
            />
          </div>

          <button
            onClick={loadDailySlots}
            disabled={isLoading}
            className="p-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-600 disabled:opacity-50 transition-all flex items-center gap-1.5"
            title="Refresh Matriks Slot Lapangan"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin text-[#22C55E]" : ""}`} />
            <span className="text-xs font-semibold hidden sm:inline">Segarkan Data</span>
          </button>
        </div>
      </div>

      {requestError && (
        <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {requestError}
        </div>
      )}

      {/* Status Legends bar */}
      <div className="mb-6 bg-white p-3 rounded-2xl border border-slate-200 text-xs">
        <div className="flex flex-wrap items-center gap-4 text-slate-600">
          <span className="font-bold text-slate-400 uppercase text-[10px]">STATUS SLOT:</span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#22C55E]" />
            Tersedia (Siang / Malam)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-800" />
            Terisi / Tidak tersedia
          </span>
        </div>
      </div>

      {/* Main Grid & Quick Walk-in Right Side Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Slot Control Grid */}
        <div className="lg:col-span-2 space-y-3">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-slate-900 text-[#22C55E] flex items-center justify-center font-extrabold text-sm">
                  ⚽
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900">
                    {activeField?.nama || "Lapangan Terpilih"}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {activeField?.fasilitas || "Fasilitas tidak tersedia"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="success" dot={true}>
                  {slots.filter((slot) => slot.status === "kosong").length} Slot Tersedia
                </Badge>
                <Badge variant="neutral">
                  {slots.filter((slot) => slot.status === "terisi").length} Terisi
                </Badge>
              </div>
            </div>

            {/* Slot list rows */}
            <div className="space-y-2">
              {isLoading && <p className="p-4 text-sm text-slate-500">Memuat jadwal lapangan...</p>}
              {!isLoading && !requestError && slots.length === 0 && (
                <EmptyState
                  title={fieldList.length === 0 ? "Belum ada lapangan aktif" : "Jadwal kosong"}
                  description={fieldList.length === 0
                    ? "Belum ada lapangan aktif yang dapat dijadwalkan."
                    : "Tidak ada slot jadwal yang tersedia untuk tanggal ini."}
                />
              )}
              {!isLoading && !requestError && slots.map((slot, idx) => {
                const isNightDivider =
                  Number(slot.pakai_lampu) === 1 &&
                  Number(slots[idx - 1]?.pakai_lampu) !== 1;
                const isAvailable = slot.status === "kosong";
                const slotTime = `${String(slot.jam_mulai).slice(0, 5)} - ${String(slot.jam_selesai).slice(0, 5)}`;
                const price = Number(slot.harga_per_jam) || 0;

                return (
                  <React.Fragment key={`${slot.jam_mulai}-${slot.jam_selesai}`}>
                    {isNightDivider && (
                      <div className="my-3 py-2 px-4 rounded-xl bg-[#0F172A] text-white flex items-center gap-2 text-xs font-bold">
                        <Moon className="w-4 h-4 text-[#4ADE80]" />
                        MULAI TARIF LAMPU MALAM
                      </div>
                    )}
                    <div className={`p-3 rounded-xl border flex items-center justify-between gap-4 ${isAvailable ? "bg-white border-slate-200" : "bg-slate-900 text-white border-slate-800"}`}>
                      <div className="flex items-center gap-4 min-w-[200px]">
                        <div className="flex items-center gap-2 font-mono text-xs font-bold">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          <span>{slotTime}</span>
                        </div>
                        <span className="text-[11px] font-semibold">
                          {formatRupiah(price)}
                          {Number(slot.pakai_lampu) === 1 && <Moon className="ml-1 inline h-3.5 w-3.5 text-emerald-400" />}
                        </span>
                      </div>
                      <div className="flex-1 text-xs">
                        {isAvailable ? (
                          <span className="font-bold text-emerald-600">KOSONG / TERSEDIA</span>
                        ) : (
                          <span className="font-bold">TERISI / TIDAK TERSEDIA</span>
                        )}
                      </div>
                      {isAvailable && (
                        <Button
                          size="sm"
                          className="bg-[#22C55E] hover:bg-[#16A34A] text-slate-950 font-bold text-xs py-1.5 px-3"
                          onClick={() => setWalkInForm({
                            ...walkInForm,
                            selectedSlotHour: slot.jam_mulai,
                          })}
                        >
                          + Booking Tamu
                        </Button>
                      )}
                    </div>
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Col: Modal/Panel Form Booking Walk-in Cepat */}
        <div>
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm sticky top-24">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
                  <User className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900">Form Booking Tamu Walk-in</h3>
                  <p className="text-[10px] text-slate-400">Kasir & Loket Lapangan Langsung</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setWalkInForm({
                    customerName: "",
                    customerPhone: "",
                    selectedSlotHour: "",
                    durationHours: 1,
                  })
                }
                className="text-slate-400 hover:text-slate-600"
                title="Reset Form"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>

            <form onSubmit={handleWalkInSubmit} className="space-y-4">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                <span className="text-[10px] text-slate-400 uppercase font-bold block">LAPANGAN & SLOT AWAL</span>
                <div className="font-bold text-slate-900 mt-0.5">
                  {activeField?.nama || "Pilih lapangan"}
                </div>
                <div className="text-emerald-700 font-mono text-[11px] mt-0.5">
                  {walkInForm.selectedSlotHour
                    ? `${walkInForm.selectedSlotHour.slice(0, 5)} - ${String(selectedWalkInSlots[selectedWalkInSlots.length - 1]?.jam_selesai || "").slice(0, 5)}`
                    : "Pilih slot kosong pada jadwal"}
                </div>
              </div>

              <InputField
                id="walkinName"
                label="Nama Tamu / Pemesan *"
                placeholder="Contoh: Rian Prakoso"
                type="text"
                value={walkInForm.customerName}
                onChange={(e) => setWalkInForm({ ...walkInForm, customerName: e.target.value })}
                required
              />

              <InputField
                id="walkinPhone"
                label="Nomor WhatsApp / HP *"
                placeholder="08xxxxxxxxxx"
                type="tel"
                value={walkInForm.customerPhone}
                onChange={(e) => setWalkInForm({ ...walkInForm, customerPhone: e.target.value })}
                required
              />

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Durasi Main
                  </label>
                  <select
                    value={walkInForm.durationHours}
                    onChange={(e) => setWalkInForm({ ...walkInForm, durationHours: Number(e.target.value) })}
                    className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-slate-50"
                  >
                    <option value={1}>1 Jam</option>
                    <option value={2}>2 Jam</option>
                    <option value={3}>3 Jam</option>
                  </select>
                </div>

                <div className="flex items-center text-xs text-slate-500">
                  Tarif tiap jam mengikuti jadwal lapangan.
                </div>
              </div>

              {/* Price Calculation */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1.5">
                <div className="flex justify-between text-slate-500">
                  <span>Estimasi tarif dari jadwal:</span>
                  <span className="text-slate-800 font-semibold">{formatRupiah(walkInEstimate)}</span>
                </div>
                <div className="border-t border-slate-200 pt-2 flex justify-between items-center">
                  <span className="font-bold text-slate-900">Total estimasi:</span>
                  <span className="font-extrabold text-base text-slate-900">
                    {formatRupiah(walkInEstimate)}
                  </span>
                </div>
                <p className="text-[10px] text-slate-500">Total akhir dihitung dan divalidasi oleh backend saat booking dibuat.</p>
              </div>

              <Button
                type="submit"
                className="w-full bg-[#22C55E] hover:bg-[#16A34A] text-slate-950 font-bold"
                size="md"
                isLoading={isSubmittingWalkIn}
                icon={Printer}
              >
                Simpan & Cetak Struk
              </Button>
            </form>
          </div>
        </div>
      </div>
    </BackofficeLayout>
  );
}
