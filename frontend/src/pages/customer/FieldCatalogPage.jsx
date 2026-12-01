import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Calendar, Clock, Search } from "lucide-react";
import { fieldService } from "../../services/api";
import { formatRupiah } from "../../utils/formatters";
import { TopNav, Footer } from "../../components/layout/PortalLayout";
import FieldImage from "../../components/FieldImage";

export default function FieldCatalogPage() {
  const [fields, setFields] = useState([]);
  const [categories, setCategories] = useState([]);
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    Promise.all([
      fieldService.getFields({ ...(category ? { jenis_id: category } : {}), status: "aktif" }),
      fieldService.getJenisLapangan(),
    ])
      .then(([fieldData, categoryData]) => {
        if (!active) return;
        setFields(Array.isArray(fieldData) ? fieldData : []);
        setCategories(Array.isArray(categoryData) ? categoryData : []);
      })
      .catch((err) => {
        if (active) setError(err.message || "Gagal memuat katalog lapangan.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [category]);

  const tariff = (field, tipeHari, pakaiLampu) =>
    field.tarif?.find((item) => item.tipe_hari === tipeHari && item.pakai_lampu === pakaiLampu)?.harga_per_jam;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <TopNav />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-600">ArenaFit</p>
            <h1 className="mt-1 text-3xl font-extrabold text-slate-900">Katalog Lapangan</h1>
          </div>
          <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
            <Search className="h-4 w-4 text-slate-400" />
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="bg-transparent outline-none">
              <option value="">Semua Jenis Lapangan</option>
              {categories.map((item) => <option key={item.id} value={item.id}>{item.nama}</option>)}
            </select>
          </label>
        </div>

        {error && <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}
        {loading ? (
          <p className="text-sm text-slate-500">Memuat lapangan...</p>
        ) : error ? null : fields.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-500">Belum ada lapangan tersedia.</div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {fields.map((field) => (
              <article key={field.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <FieldImage src={field.gambar} name={field.nama} category={field.jenis_nama} className="h-56 w-full object-cover" />
                <div className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase text-slate-400">{field.jenis_nama}</p>
                      <h2 className="mt-1 text-xl font-extrabold text-slate-900">{field.nama}</h2>
                    </div>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${field.status === "aktif" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                      {field.status}
                    </span>
                  </div>
                  {field.fasilitas && <p className="mt-2 text-sm text-slate-500">{field.fasilitas}</p>}
                  <div className="mt-4 flex items-center gap-4 text-xs text-slate-600">
                    <span className="flex items-center gap-1"><Clock className="h-4 w-4" /> {String(field.jam_buka).slice(0,5)}–{String(field.jam_tutup).slice(0,5)}</span>
                    <span className="flex items-center gap-1"><Calendar className="h-4 w-4" /> Lampu dari {String(field.jam_mulai_lampu).slice(0,5)}</span>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-xs">
                    <div>
                      <p className="mb-1 font-bold text-slate-700">Weekday</p>
                      <p>Siang: <b>{formatRupiah(tariff(field, "weekday", 0) || 0)}</b></p>
                      <p>Malam: <b>{formatRupiah(tariff(field, "weekday", 1) || 0)}</b></p>
                    </div>
                    <div>
                      <p className="mb-1 font-bold text-slate-700">Weekend</p>
                      <p>Siang: <b>{formatRupiah(tariff(field, "weekend", 0) || 0)}</b></p>
                      <p>Malam: <b>{formatRupiah(tariff(field, "weekend", 1) || 0)}</b></p>
                    </div>
                  </div>
                  <Link to={`/lapangan/${field.id}/booking`} className="mt-5 block rounded-xl bg-emerald-500 px-4 py-3 text-center text-sm font-bold text-slate-950 hover:bg-emerald-400">
                    Lihat Jadwal & Pesan
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
