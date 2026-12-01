import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Clock, Moon, Sun } from "lucide-react";
import { fieldService, bookingService } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { formatRupiah } from "../../utils/formatters";
import { TopNav, Footer } from "../../components/layout/PortalLayout";
import FieldImage from "../../components/FieldImage";

export default function FieldBookingPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const today = new Date();
  const todayString = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const [field, setField] = useState(null);
  const [schedule, setSchedule] = useState(null);
  const [selectedDate, setSelectedDate] = useState(todayString);
  const [selectedStart, setSelectedStart] = useState("");
  const [selectedEnd, setSelectedEnd] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const dates = useMemo(() => Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() + index);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }), []);

  useEffect(() => {
    setLoading(true);
    Promise.all([fieldService.getFieldById(id), fieldService.getDailySchedule(id, selectedDate)])
      .then(([fieldData, scheduleData]) => {
        setField(fieldData);
        setSchedule(scheduleData);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id, selectedDate]);

  const slots = schedule?.slots || [];

  const chooseSlot = (slot) => {
    if (slot.status !== "kosong") return;
    if (!selectedStart || selectedEnd) {
      setSelectedStart(slot.jam_mulai);
      setSelectedEnd("");
      return;
    }
    const startIndex = slots.findIndex((item) => item.jam_mulai === selectedStart);
    const endIndex = slots.findIndex((item) => item.jam_mulai === slot.jam_mulai);
    if (endIndex >= startIndex) {
      setSelectedEnd(slot.jam_selesai);
    } else {
      setSelectedStart(slot.jam_mulai);
      setSelectedEnd("");
    }
  };

  useEffect(() => setSelectedStart(""), [selectedDate]);

  const selectedSlots = useMemo(() => {
    if (!selectedStart) return [];
    const startIndex = slots.findIndex((slot) => slot.jam_mulai === selectedStart);
    if (startIndex < 0) return [];
    const endIndex = selectedEnd ? slots.findIndex((slot) => slot.jam_selesai === selectedEnd) : startIndex;
    const range = slots.slice(startIndex, endIndex >= startIndex ? endIndex + 1 : startIndex + 1);
    return range.every((slot) => slot.status === "kosong") ? range : [];
  }, [slots, selectedStart, selectedEnd]);

  const total = selectedSlots.reduce((sum, slot) => sum + Number(slot.harga_per_jam || 0), 0);

  const handleBooking = async () => {
    if (!selectedSlots.length) return setError("Pilih minimal satu slot kosong.");
    if (!isAuthenticated) {
      navigate("/auth/login", { state: { from: { pathname: `/lapangan/${id}/booking` } } });
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const result = await bookingService.createBooking({
        lapangan_id: Number(id),
        tanggal: selectedDate,
        jam_mulai: selectedSlots[0].jam_mulai,
        jam_selesai: selectedSlots[selectedSlots.length - 1].jam_selesai,
      });
      navigate("/riwayat-booking");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <TopNav />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
        {error && <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
        {loading ? <p className="text-slate-500">Memuat jadwal...</p> : field && (
          <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
            <section>
              <div className="mb-6 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <FieldImage src={field.gambar} name={field.nama} category={field.jenis_nama} className="h-64 w-full object-cover" />
                <div className="p-5">
                  <p className="text-xs font-bold uppercase text-emerald-600">{field.jenis_nama}</p>
                  <h1 className="mt-1 text-2xl font-extrabold text-slate-900">{field.nama}</h1>
                  <p className="mt-2 text-sm text-slate-500">{field.fasilitas || "Fasilitas lapangan ArenaFit"}</p>
                  <div className="mt-3 flex gap-4 text-xs text-slate-600">
                    <span className="flex items-center gap-1"><Clock className="h-4 w-4" /> {String(field.jam_buka).slice(0,5)}–{String(field.jam_tutup).slice(0,5)}</span>
                    <span className="flex items-center gap-1"><Moon className="h-4 w-4" /> Lampu mulai {String(field.jam_mulai_lampu).slice(0,5)}</span>
                  </div>
                </div>
              </div>

              <div className="mb-4 flex gap-2 overflow-x-auto">
                {dates.map((date) => (
                  <button key={date} onClick={() => { setSelectedDate(date); setSelectedStart(""); setSelectedEnd(""); }}
                    className={`min-w-28 rounded-xl border px-3 py-2 text-xs ${selectedDate === date ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-700"}`}>
                    {new Date(`${date}T00:00:00`).toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short" })}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {slots.map((slot) => {
                  const selected = selectedSlots.some((item) => item.jam_mulai === slot.jam_mulai);
                  const night = Number(slot.pakai_lampu) === 1;
                  return (
                    <button key={`${slot.jam_mulai}-${slot.jam_selesai}`} disabled={slot.status !== "kosong"}
                      onClick={() => chooseSlot(slot)}
                      className={`rounded-xl border p-3 text-left text-xs transition ${selected ? "border-emerald-500 bg-emerald-50" : slot.status === "kosong" ? "border-slate-200 bg-white hover:border-emerald-400" : "border-slate-200 bg-slate-100 text-slate-400"}`}>
                      <div className="flex items-center justify-between font-bold">
                        <span>{slot.jam_mulai?.slice(0,5)}–{slot.jam_selesai?.slice(0,5)}</span>
                        {night ? <Moon className="h-3.5 w-3.5 text-indigo-500" /> : <Sun className="h-3.5 w-3.5 text-amber-500" />}
                      </div>
                      <p className="mt-2 font-semibold">{slot.status === "kosong" ? "Kosong / Tersedia" : "Terisi / Dibooking"}</p>
                      <p className="mt-1">{formatRupiah(slot.harga_per_jam || 0)}</p>
                    </button>
                  );
                })}
              </div>
            </section>

            <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5 lg:sticky lg:top-20">
              <h2 className="font-extrabold text-slate-900">Ringkasan Booking</h2>
              <p className="mt-2 text-sm text-slate-500">{selectedDate}</p>
              {selectedSlots.length ? (
                <div className="mt-4 space-y-2 text-sm">
                  <p className="flex justify-between"><span>Durasi</span><b>{selectedSlots.length} jam</b></p>
                  <p className="flex justify-between"><span>Jam</span><b>{selectedSlots[0].jam_mulai?.slice(0,5)}–{selectedSlots[selectedSlots.length - 1].jam_selesai?.slice(0,5)}</b></p>
                  <p className="mt-4 flex justify-between border-t pt-4"><span>Total</span><b className="text-lg text-emerald-600">{formatRupiah(total)}</b></p>
                </div>
              ) : <p className="mt-4 text-sm text-slate-400">Belum ada slot dipilih.</p>}
              <button onClick={handleBooking} disabled={!selectedSlots.length || submitting}
                className="mt-5 w-full rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-slate-950 disabled:cursor-not-allowed disabled:opacity-50">
                {submitting ? "Memproses..." : isAuthenticated ? "Buat Booking" : "Masuk untuk Booking"}
              </button>
              {!isAuthenticated && <p className="mt-3 text-center text-xs text-slate-400">Anda tetap dapat melihat jadwal dan simulasi biaya.</p>}
            </aside>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
