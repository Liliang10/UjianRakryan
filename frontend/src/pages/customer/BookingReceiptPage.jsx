import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Printer, ArrowLeft } from "lucide-react";
import { bookingService } from "../../services/api";
import { formatRupiah, formatDateIndo } from "../../utils/formatters";
import { TopNav, Footer } from "../../components/layout/PortalLayout";

export default function BookingReceiptPage() {
  const { kode } = useParams();
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    bookingService.getBookingDetail(kode)
      .then(setBooking)
      .catch((err) => setError(err.message));
  }, [kode]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <div className="no-print"><TopNav /></div>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <Link to="/riwayat-booking" className="no-print mb-4 inline-flex items-center gap-2 text-sm font-bold text-slate-600">
          <ArrowLeft className="h-4 w-4" /> Kembali
        </Link>
        {error && <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-700">{error}</div>}
        {booking && (
          <article id="printable-receipt" className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
            <div className="border-b pb-5 text-center">
              <h1 className="text-2xl font-extrabold text-slate-900">Arena<span className="text-emerald-500">Fit</span></h1>
              <p className="mt-1 text-xs text-slate-500">Bukti / E-Tiket Booking Lapangan</p>
            </div>
            <div className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
              <div><p className="text-xs text-slate-400">Kode Booking</p><p className="font-mono font-bold">{booking.kode_booking}</p></div>
              <div><p className="text-xs text-slate-400">Status</p><p className="font-bold capitalize">{booking.status?.replaceAll("_", " ")}</p></div>
              <div><p className="text-xs text-slate-400">Penyewa</p><p className="font-bold">{booking.penyewa_nama}</p></div>
              <div><p className="text-xs text-slate-400">Lapangan</p><p className="font-bold">{booking.lapangan_nama}</p></div>
              <div><p className="text-xs text-slate-400">Tanggal Main</p><p className="font-bold">{formatDateIndo(booking.tanggal)}</p></div>
              <div><p className="text-xs text-slate-400">Jam Main</p><p className="font-bold">{String(booking.jam_mulai).slice(0,5)}–{String(booking.jam_selesai).slice(0,5)}</p></div>
              <div><p className="text-xs text-slate-400">Durasi</p><p className="font-bold">{booking.durasi_jam} jam</p></div>
              <div><p className="text-xs text-slate-400">Total Biaya</p><p className="text-lg font-extrabold text-emerald-600">{formatRupiah(booking.total_biaya)}</p></div>
            </div>
            <button onClick={() => window.print()} className="no-print mt-8 w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-bold text-white">
              <Printer className="mr-2 inline h-4 w-4" /> Cetak Bukti
            </button>
          </article>
        )}
      </main>
      <div className="no-print"><Footer /></div>
    </div>
  );
}
