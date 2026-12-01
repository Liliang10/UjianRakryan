export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:5002/api").replace(/\/+$/, "");
export const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, "");
const TOKEN_KEY = "arenafit_token";

async function request(endpoint, options = {}) {
  const token = localStorage.getItem(TOKEN_KEY);
  const isFormData = options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE_URL}${endpoint}`, { ...options, headers });
  const contentType = response.headers.get("content-type") || "";
  const payload = contentType.includes("application/json")
    ? await response.json().catch(() => null)
    : await response.text();

  if (!response.ok) {
    const message =
      typeof payload === "object" && payload?.message
        ? payload.message
        : `Permintaan gagal (${response.status})`;
    throw new Error(message);
  }

  if (typeof payload === "object" && payload && "data" in payload) return payload.data;
  return payload;
}

const queryString = (params = {}) =>
  Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .reduce((sp, [key, value]) => {
      sp.set(key, value);
      return sp;
    }, new URLSearchParams())
    .toString();

function toFieldFormData(data) {
  const form = new FormData();
  form.set("nama", data.nama || data.name || "");
  form.set("jenis_id", String(data.jenis_id || data.categoryId || data.category_id || data.category || ""));
  form.set("fasilitas", data.fasilitas || data.floorType || data.description || "");
  form.set("jam_buka", data.jam_buka || data.openHour || "07:00");
  form.set("jam_tutup", data.jam_tutup || data.closeHour || "23:00");
  form.set("jam_mulai_lampu", data.jam_mulai_lampu || data.lightStartHour || "17:00");
  form.set("status", data.status || "aktif");
  form.set("tarif_weekday_siang", String(data.tarif_weekday_siang ?? data.priceWeekdayDay ?? 0));
  form.set("tarif_weekday_malam", String(data.tarif_weekday_malam ?? data.priceWeekdayNight ?? 0));
  form.set("tarif_weekend_siang", String(data.tarif_weekend_siang ?? data.priceWeekendDay ?? 0));
  form.set("tarif_weekend_malam", String(data.tarif_weekend_malam ?? data.priceWeekendNight ?? 0));
  if (data.gambar instanceof File) form.set("gambar", data.gambar);
  return form;
}

export const authService = {
  login: (credentials) => request("/auth/login", { method: "POST", body: JSON.stringify(credentials) }),
  register: (userData) => request("/auth/register", { method: "POST", body: JSON.stringify(userData) }),
  getCurrentUser: () => request("/auth/me"),
};

export const fieldService = {
  getJenisLapangan: () => request("/jenis-lapangan"),
  getFields: (params = {}) => request(`/lapangan${queryString(params) ? `?${queryString(params)}` : ""}`),
  getFieldById: (id) => request(`/lapangan/${id}`),
  getDailySchedule: (id, tanggal) =>
    request(`/lapangan/${id}/jadwal${tanggal ? `?tanggal=${encodeURIComponent(tanggal)}` : ""}`),
  getWeeklySchedule: (id, startDate) =>
    request(`/lapangan/${id}/jadwal-mingguan${startDate ? `?start_date=${encodeURIComponent(startDate)}` : ""}`),
  createField: (data) => {
    const form = data instanceof FormData ? data : toFieldFormData(data);
    return request("/admin/lapangan", { method: "POST", body: form });
  },
  updateField: (id, data) => {
    const form = data instanceof FormData ? data : toFieldFormData(data);
    return request(`/admin/lapangan/${id}`, { method: "PUT", body: form });
  },
  deleteField: (id) => request(`/admin/lapangan/${id}`, { method: "DELETE" }),
};

export const bookingService = {
  createBooking: (data) =>
    request("/booking", { method: "POST", body: JSON.stringify(data) }),
  getMyBookings: (params = {}) =>
    request(`/booking/saya${queryString(params) ? `?${queryString(params)}` : ""}`),
  getBookingDetail: (kode) => request(`/booking/${encodeURIComponent(kode)}`),
  cancelBooking: (id) => request(`/booking/${id}/batal`, { method: "PATCH" }),
  getPetugasBookings: (params = {}) =>
    request(`/petugas/booking${queryString(params) ? `?${queryString(params)}` : ""}`),
  confirmPayment: (id, metode_bayar) =>
    request(`/petugas/booking/${id}/konfirmasi-bayar`, {
      method: "PATCH",
      body: JSON.stringify({ metode_bayar }),
    }),
  cancelPetugasBooking: (id) =>
    request(`/petugas/booking/${id}/batal`, { method: "PATCH" }),
  markComplete: (id) => request(`/petugas/booking/${id}/selesai`, { method: "PATCH" }),
  getFrontdeskBookings: (params = {}) =>
    request(`/petugas/booking${queryString(params) ? `?${queryString(params)}` : ""}`),
  createWalkInBooking: (data) => {
    const mapped = {
      user_id: data.user_id,
      nama_tamu: data.nama_tamu || data.customerName,
      no_hp: data.no_hp || data.customerPhone,
      lapangan_id: data.lapangan_id || data.fieldId,
      tanggal: data.tanggal || data.playDate,
      jam_mulai: data.jam_mulai || String(data.slotHour || data.slotTime || "18:00").slice(0, 5),
      jam_selesai: data.jam_selesai || String(data.slotEnd || "").slice(0, 5),
    };
    if (!mapped.jam_selesai && mapped.jam_mulai) {
      const [hour, minute] = mapped.jam_mulai.split(":").map(Number);
      const durationHours = Number.isInteger(Number(data.durationHours)) && Number(data.durationHours) > 0
        ? Number(data.durationHours)
        : 1;
      const endMinutes = hour * 60 + minute + durationHours * 60;
      mapped.jam_selesai = `${String(Math.floor(endMinutes / 60)).padStart(2, "0")}:${String(endMinutes % 60).padStart(2, "0")}`;
    }
    return request("/petugas/booking", { method: "POST", body: JSON.stringify(mapped) });
  },
  getDailySlotGrid: (fieldId, tanggal) =>
    request(`/lapangan/${fieldId}/jadwal?tanggal=${encodeURIComponent(tanggal)}`).then((data) => data?.slots || []),
};

export const adminService = {
  getJenisLapangan: () => request("/admin/jenis-lapangan"),
  createJenisLapangan: (data) =>
    request("/admin/jenis-lapangan", { method: "POST", body: JSON.stringify(data) }),
  updateJenisLapangan: (id, data) =>
    request(`/admin/jenis-lapangan/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteJenisLapangan: (id) =>
    request(`/admin/jenis-lapangan/${id}`, { method: "DELETE" }),
  getFields: () => request("/admin/lapangan"),
  createField: (formData) =>
    request("/admin/lapangan", { method: "POST", body: formData }),
  updateField: (id, formData) =>
    request(`/admin/lapangan/${id}`, { method: "PUT", body: formData }),
  deleteField: (id) => request(`/admin/lapangan/${id}`, { method: "DELETE" }),
  getUsers: (params = {}) =>
    request(`/admin/users${queryString(params) ? `?${queryString(params)}` : ""}`),
  createUser: (data) => request("/admin/users", { method: "POST", body: JSON.stringify(data) }),
  updateUser: (id, data) =>
    request(`/admin/users/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  updateUserStatus: (id, status) =>
    request(`/admin/users/${id}`, { method: "PUT", body: JSON.stringify({ status_aktif: status === "aktif" ? 1 : 0 }) }),
  deleteUser: (id) => request(`/admin/users/${id}`, { method: "DELETE" }),
  getRevenue: (params = {}) =>
    request(`/admin/rekap-pendapatan${queryString(params) ? `?${queryString(params)}` : ""}`),
  getRevenueSummary: (params = {}) =>
    request(`/admin/rekap-pendapatan${queryString({
      start_date: params.start_date || params.startDate,
      end_date: params.end_date || params.endDate,
      lapangan_id: params.lapangan_id || params.fieldId,
    }) ? `?${queryString({
      start_date: params.start_date || params.startDate,
      end_date: params.end_date || params.endDate,
      lapangan_id: params.lapangan_id || params.fieldId,
    })}` : ""}`),
  exportRevenue: (params = {}) =>
    `${API_BASE_URL}/admin/rekap-pendapatan/ekspor?${queryString({ ...params, format: "csv" })}`,
  getAuditLogs: (params = {}) =>
    request(`/admin/audit-log${queryString(params) ? `?${queryString(params)}` : ""}`),
  exportAuditLogs: (params = {}) =>
    `${API_BASE_URL}/admin/audit-log/ekspor${queryString(params) ? `?${queryString(params)}` : ""}`,
};
