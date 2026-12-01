import React, { useState, useEffect } from "react";
import { adminService, fieldService } from "../../services/api";
import { BackofficeLayout } from "../../components/layout/BackofficeLayout";
import FieldImage from "../../components/FieldImage";
import { formatRupiah } from "../../utils/formatters";
import {
  Layers,
  Plus,
  Edit2,
  Trash2,
  RefreshCw,
} from "lucide-react";
import { Button, Badge, Skeleton, EmptyState, Modal, InputField } from "../../components/common/UIComponents";

const normalizeField = (field) => {
  const tariff = (type, light) =>
    Number(field.tarif?.find((item) =>
      item.tipe_hari === type && Number(item.pakai_lampu) === light
    )?.harga_per_jam ?? 0);

  return {
    id: field.id,
    name: field.nama,
    categoryId: field.jenis_id,
    category: field.jenis_nama,
    floorType: field.fasilitas || "",
    imageUrl: field.gambar || "",
    openHour: String(field.jam_buka || "07:00").slice(0, 5),
    closeHour: String(field.jam_tutup || "23:00").slice(0, 5),
    lightStartHour: String(field.jam_mulai_lampu || "17:00").slice(0, 5),
    priceWeekdayDay: tariff("weekday", 0),
    priceWeekdayNight: tariff("weekday", 1),
    priceWeekendDay: tariff("weekend", 0),
    priceWeekendNight: tariff("weekend", 1),
    status: field.status,
  };
};

export default function AdminLapanganPage() {
  const [fields, setFields] = useState([]);
  const [fieldTypes, setFieldTypes] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [requestError, setRequestError] = useState("");
  const [selectedField, setSelectedField] = useState(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState("");

  // Kategori Modal State
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatDesc, setNewCatDesc] = useState("");
  const [isSubmittingCat, setIsSubmittingCat] = useState(false);

  // Form State for create/edit
  const [formData, setFormData] = useState({
    name: "",
    categoryId: "",
    category: "",
    floorType: "",
    imageUrl: "",
    gambar: null,
    openHour: "07:00",
    closeHour: "23:00",
    lightStartHour: "17:00",
    priceWeekdayDay: 0,
    priceWeekdayNight: 0,
    priceWeekendDay: 0,
    priceWeekendNight: 0,
    status: "aktif", // 'aktif' | 'perawatan'
  });

  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    loadFields();
  }, []);

  useEffect(() => {
    if (!formData.gambar) {
      setImagePreviewUrl("");
      return;
    }

    const previewUrl = URL.createObjectURL(formData.gambar);
    setImagePreviewUrl(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [formData.gambar]);

  const loadFields = async () => {
    setIsLoading(true);
    setRequestError("");
    try {
      const [fieldData, typeData] = await Promise.all([
        adminService.getFields(),
        adminService.getJenisLapangan(),
      ]);
      const list = Array.isArray(fieldData) ? fieldData.map(normalizeField) : [];
      const types = Array.isArray(typeData) ? typeData : [];
      setFields(list);
      setFieldTypes(types);
      const selected = list.find((field) => field.id === selectedField?.id) || list[0] || null;
      setSelectedField(selected);
      if (selected) fillFormWithField(selected);
    } catch (err) {
      setFields([]);
      setRequestError(err.message || "Gagal memuat data lapangan.");
    } finally {
      setIsLoading(false);
    }
  };

  const fillFormWithField = (field) => {
    setFormData({
      id: field.id,
      name: field.name || "",
      categoryId: String(field.categoryId || ""),
      category: field.category || "",
      floorType: field.floorType || "",
      imageUrl: field.imageUrl || "",
      gambar: null,
      openHour: field.openHour || "07:00",
      closeHour: field.closeHour || "23:00",
      lightStartHour: field.lightStartHour || "17:00",
      priceWeekdayDay: field.priceWeekdayDay ?? 0,
      priceWeekdayNight: field.priceWeekdayNight ?? 0,
      priceWeekendDay: field.priceWeekendDay ?? 0,
      priceWeekendNight: field.priceWeekendNight ?? 0,
      status: field.status || "aktif",
    });
  };

  const handleSelectField = (field) => {
    setSelectedField(field);
    fillFormWithField(field);
  };

  const handleAddNew = () => {
    setSelectedField(null);
    setFormData({
      name: "",
      categoryId: String(fieldTypes[0]?.id || ""),
      category: fieldTypes[0]?.nama || "",
      floorType: "",
      imageUrl: "",
      gambar: null,
      openHour: "07:00",
      closeHour: "23:00",
      lightStartHour: "17:00",
      priceWeekdayDay: 0,
      priceWeekdayNight: 0,
      priceWeekendDay: 0,
      priceWeekendNight: 0,
      status: "aktif",
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      if (formData.id) {
        await fieldService.updateField(formData.id, formData);
        alert("Konfigurasi lapangan berhasil diperbarui!");
      } else {
        await fieldService.createField(formData);
        alert("Lapangan baru berhasil ditambahkan!");
      }
      loadFields();
    } catch (err) {
      alert(err.message || "Gagal menyimpan data lapangan.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (confirm("Apakah Anda yakin ingin menghapus data lapangan ini?")) {
      try {
        await fieldService.deleteField(id);
        loadFields();
      } catch (err) {
        alert(err.message || "Gagal menghapus lapangan.");
      }
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setIsSubmittingCat(true);
    try {
      await adminService.createJenisLapangan({
        nama: newCatName.trim(),
        deskripsi: newCatDesc.trim() || undefined,
      });
      setNewCatName("");
      setNewCatDesc("");
      const typeData = await adminService.getJenisLapangan();
      setFieldTypes(Array.isArray(typeData) ? typeData : []);
      alert("Jenis lapangan berhasil ditambahkan.");
    } catch (err) {
      alert(err.message || "Gagal menambahkan kategori.");
    } finally {
      setIsSubmittingCat(false);
    }
  };

  const handleDeleteCategory = async (id, nama) => {
    if (confirm(`Apakah Anda yakin ingin menghapus jenis olahraga "${nama}"?`)) {
      try {
        await adminService.deleteJenisLapangan(id);
        const typeData = await adminService.getJenisLapangan();
        setFieldTypes(Array.isArray(typeData) ? typeData : []);
        alert(`Kategori "${nama}" berhasil dihapus.`);
      } catch (err) {
        alert(err.message || "Gagal menghapus kategori. Pastikan tidak ada lapangan yang menggunakan jenis ini.");
      }
    }
  };

  return (
    <BackofficeLayout roleRequired="admin">
      {/* Header Bar */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
            MASTER FASILITAS &gt; KONFIGURASI TARIF & OPERASIONAL
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Kelola Data Lapangan & Tarif</h1>
          <p className="text-xs text-slate-500 mt-1">
            Atur katalog lapangan, batas penyalaan lampu otomatis, dan diferensiasi harga siang/malam.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            onClick={() => setIsCategoryModalOpen(true)}
            variant="outline"
            className="bg-white text-slate-700 font-semibold"
            icon={Layers}
          >
            Kelola Kategori Olahraga
          </Button>

          <Button
            onClick={handleAddNew}
            className="bg-[#22C55E] hover:bg-[#16A34A] text-slate-950 font-bold"
            icon={Plus}
          >
            + Tambah Lapangan Baru
          </Button>
        </div>
      </div>

      {/* Metric summary top bar */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">TOTAL LAPANGAN</span>
          <div className="text-2xl font-extrabold text-slate-900">{fields.length} Unit</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">STATUS SIAP PAKAI</span>
          <div className="text-2xl font-extrabold text-emerald-600">
            {fields.filter((f) => f.status === "aktif").length} Aktif
          </div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">DALAM PERAWATAN</span>
          <div className="text-2xl font-extrabold text-rose-600">
            {fields.filter((f) => f.status === "perawatan").length} Lapangan
          </div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">THRESHOLD LAMPU MALAM</span>
          <div className="text-xl font-extrabold text-indigo-600">
            {fields.length ? "Per Lapangan" : "-"}
          </div>
        </div>
      </div>

      {/* Main Grid: Left Table list vs Right Edit panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Fields List Table (7 Cols) */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col justify-between">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-400 font-bold uppercase">
                <tr>
                  <th className="py-3 px-4">FOTO</th>
                  <th className="py-3 px-4">NAMA & JENIS</th>
                  <th className="py-3 px-4">OPERASIONAL & LAMPU</th>
                  <th className="py-3 px-4">SKEMA TARIF (JAM)</th>
                  <th className="py-3 px-4">STATUS</th>
                  <th className="py-3 px-4 text-right">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading && (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400">
                      Memuat data lapangan...
                    </td>
                  </tr>
                )}

                {!isLoading && requestError && (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-rose-600" role="alert">
                      {requestError}
                    </td>
                  </tr>
                )}

                {!isLoading && !requestError && fields.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-8">
                      <EmptyState
                        title="Belum ada lapangan terdaftar"
                        description="Mulai tambahkan lapangan dan konfigurasi tarifnya melalui tombol Tambah Lapangan."
                      />
                    </td>
                  </tr>
                )}

                {!isLoading && !requestError &&
                  fields.map((f) => {
                    const isSelected = selectedField?.id === f.id;
                    return (
                      <tr
                        key={f.id}
                        onClick={() => handleSelectField(f)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? "bg-slate-50 font-medium" : "hover:bg-slate-50/50"
                        }`}
                      >
                        <td className="py-3 px-4">
                          <div className="w-10 h-10 rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                            <FieldImage
                              src={f.imageUrl}
                              name={f.name}
                              category={f.category}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{f.name}</div>
                          <div className="text-[11px] text-slate-400">{f.category} • {f.floorType}</div>
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          <div className="font-mono">{f.openHour || "06.00"} – {f.closeHour || "23.00"}</div>
                          <div className="text-[10px] text-amber-600">Lampu: Mulai {f.lightStartHour || "17.00"}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex gap-1.5 text-[10px]">
                            <span className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded font-mono">
                              WD: {Math.round(f.priceWeekdayDay / 1000)}k/{Math.round(f.priceWeekdayNight / 1000)}k
                            </span>
                            <span className="bg-slate-900 text-white px-1.5 py-0.5 rounded font-mono">
                              WE: {Math.round(f.priceWeekendDay / 1000)}k/{Math.round(f.priceWeekendNight / 1000)}k
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          {f.status === "aktif" ? (
                            <Badge variant="success" dot={true}>Aktif</Badge>
                          ) : f.status === "perawatan" ? (
                            <Badge variant="danger" dot={true}>Perawatan</Badge>
                          ) : (
                            <Badge variant="neutral" dot={true}>Nonaktif</Badge>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                            <button
                              onClick={() => handleSelectField(f)}
                              className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-500"
                              title="Edit"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDelete(f.id)}
                              className="p-1.5 hover:bg-rose-50 rounded-lg text-rose-500"
                              title="Hapus"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>

          {/* Bottom info banner on auto lighting rules */}
          <div className="p-4 bg-slate-50 border-t border-slate-100 text-[11px] text-slate-500 flex items-start gap-2">
            <span className="text-emerald-600 font-bold">💡</span>
            <span>
              <strong>Ketentuan Lampu Otomatis & Tarif Malam:</strong>               Tarif malam mengikuti jam mulai lampu yang dikonfigurasi untuk setiap lapangan.
            </span>
          </div>
        </div>

        {/* Right: Form Edit / Create Lapangan (5 Cols) */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
            <div>
              <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded uppercase">
                {formData.id ? `EDIT LAPANGAN #${formData.id}` : "TAMBAH LAPANGAN"}
              </span>
              <h2 className="text-base font-extrabold text-slate-900 mt-1">Konfigurasi Lapangan</h2>
            </div>
            <button
              type="button"
              onClick={handleAddNew}
              className="text-xs text-slate-400 hover:text-slate-600 flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" /> Reset
            </button>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <InputField
              id="name"
              label="Nama Lapangan"
              placeholder="Contoh: Mini Soccer Gelora 1"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
            />

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Jenis Olahraga
                </label>
                <select
                  value={formData.categoryId}
                  onChange={(e) => {
                    const selectedType = fieldTypes.find((type) => String(type.id) === e.target.value);
                    setFormData({
                      ...formData,
                      categoryId: e.target.value,
                      category: selectedType?.nama || "",
                    });
                  }}
                  required
                  className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white"
                >
                  <option value="">Pilih jenis olahraga</option>
                  {fieldTypes.map((type) => (
                    <option key={type.id} value={type.id}>{type.nama}</option>
                  ))}
                </select>
              </div>

              <InputField
                id="floorType"
                label="Tipe Lantai"
                placeholder="mis. Vinyl Taraflex"
                value={formData.floorType}
                onChange={(e) => setFormData({ ...formData, floorType: e.target.value })}
              />
            </div>

            {/* Field image upload */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                Upload Foto Lapangan (Preview Thumbnail)
              </label>
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                  <FieldImage
                    src={imagePreviewUrl || formData.imageUrl}
                    name={formData.name || "Lapangan"}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setFormData({ ...formData, gambar: e.target.files?.[0] || null })}
                    className="w-full text-xs p-2 rounded-xl border border-slate-200 bg-slate-50"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Pilih file gambar. Kosongkan untuk mempertahankan foto saat ini.</span>
                </div>
              </div>
            </div>

            {/* Jam Operasional & Jam Lampu */}
            <div className="grid grid-cols-3 gap-2 p-3 bg-slate-50 rounded-xl border border-slate-200">
              <div>
                <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Buka</label>
                <input
                  type="text"
                  value={formData.openHour}
                  onChange={(e) => setFormData({ ...formData, openHour: e.target.value })}
                  className="w-full text-xs p-1.5 rounded-lg border border-slate-200 bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Tutup</label>
                <input
                  type="text"
                  value={formData.closeHour}
                  onChange={(e) => setFormData({ ...formData, closeHour: e.target.value })}
                  className="w-full text-xs p-1.5 rounded-lg border border-slate-200 bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-emerald-700 uppercase mb-1">💡 Mulai Lampu</label>
                <input
                  type="text"
                  value={formData.lightStartHour}
                  onChange={(e) => setFormData({ ...formData, lightStartHour: e.target.value })}
                  className="w-full text-xs p-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-900 font-bold"
                />
              </div>
            </div>

            {/* Skema Tarif Bertingkat (Weekday vs Weekend, Siang vs Malam) */}
            <div className="space-y-3 pt-1">
              <label className="block text-xs font-bold text-slate-800 uppercase flex items-center justify-between">
                <span>Skema Tarif Per Jam</span>
                <span className="text-[10px] text-slate-400 font-normal">IDR (Rupiah)</span>
              </label>

              {/* Weekday */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <span className="text-[11px] font-bold text-slate-700 block">Senin – Jumat (Weekday)</span>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] text-slate-500 block">Siang (sebelum {formData.lightStartHour})</span>
                    <input
                      type="number"
                      value={formData.priceWeekdayDay}
                      onChange={(e) => setFormData({ ...formData, priceWeekdayDay: Number(e.target.value) })}
                      className="w-full text-xs p-1.5 rounded-lg border border-slate-200 bg-white font-mono"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Malam (mulai {formData.lightStartHour})</span>
                    <input
                      type="number"
                      value={formData.priceWeekdayNight}
                      onChange={(e) => setFormData({ ...formData, priceWeekdayNight: Number(e.target.value) })}
                      className="w-full text-xs p-1.5 rounded-lg border border-slate-200 bg-slate-900 text-white font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Weekend */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <span className="text-[11px] font-bold text-slate-700 block">Sabtu – Minggu & Libur (Weekend)</span>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] text-slate-500 block">Siang (sebelum {formData.lightStartHour})</span>
                    <input
                      type="number"
                      value={formData.priceWeekendDay}
                      onChange={(e) => setFormData({ ...formData, priceWeekendDay: Number(e.target.value) })}
                      className="w-full text-xs p-1.5 rounded-lg border border-slate-200 bg-white font-mono"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Malam (mulai {formData.lightStartHour})</span>
                    <input
                      type="number"
                      value={formData.priceWeekendNight}
                      onChange={(e) => setFormData({ ...formData, priceWeekendNight: Number(e.target.value) })}
                      className="w-full text-xs p-1.5 rounded-lg border border-slate-200 bg-slate-900 text-white font-mono"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Switch Toggle Status Lapangan */}
            <div className="pt-2 flex items-center justify-between border-t border-slate-100">
              <div>
                <span className="text-xs font-bold text-slate-800 block">Status Lapangan</span>
                <span className="text-[11px] text-slate-500">
                  {formData.status === "aktif" ? "Tersedia untuk disewa pelanggan" : "Dalam Perawatan (Nonaktif)"}
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setFormData({
                    ...formData,
                    status: formData.status === "aktif" ? "perawatan" : "aktif",
                  })
                }
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                  formData.status === "aktif" ? "bg-[#22C55E]" : "bg-slate-300"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                    formData.status === "aktif" ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            <Button
              type="submit"
              className="w-full bg-[#22C55E] hover:bg-[#16A34A] text-slate-950 font-bold"
              size="md"
              isLoading={isSaving}
            >
              Simpan Perubahan
            </Button>
          </form>
        </div>
      </div>

      {/* Modal Kelola Kategori Jenis Olahraga */}
      <Modal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        title="Kelola Jenis Olahraga & Kategori Lapangan"
        maxWidth="max-w-lg"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-500">
            Daftar jenis olahraga yang aktif di sistem ArenaFit. Anda dapat menambahkan kategori baru atau menghapus kategori yang tidak lagi digunakan.
          </p>

          <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 rounded-xl border border-slate-200">
            {fieldTypes.map((cat) => (
              <div key={cat.id} className="p-3 flex items-center justify-between hover:bg-slate-50">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">{cat.nama}</h4>
                  <p className="text-xs text-slate-400">{cat.deskripsi || "Tanpa deskripsi"}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteCategory(cat.id, cat.nama)}
                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                  title="Hapus Kategori"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleCreateCategory} className="pt-2 border-t border-slate-100 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">Tambah Kategori Baru</h4>
            <InputField
              label="Nama Jenis Olahraga *"
              placeholder="Contoh: Basket, Tenis Meja"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              required
            />
            <InputField
              label="Deskripsi Ringkas"
              placeholder="Contoh: Lapangan basket indoor lantai kayu"
              value={newCatDesc}
              onChange={(e) => setNewCatDesc(e.target.value)}
            />
            <Button
              type="submit"
              className="w-full bg-slate-900 text-white font-bold"
              size="sm"
              isLoading={isSubmittingCat}
            >
              Simpan Kategori Baru
            </Button>
          </form>
        </div>
      </Modal>
    </BackofficeLayout>
  );
}
