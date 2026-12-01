import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { User, Phone, Mail, Lock, Eye, EyeOff, ShieldCheck, ArrowLeft, AlertCircle, CheckCircle } from "lucide-react";
import { Button, InputField } from "../../components/common/UIComponents";

export default function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuth();

  const [formData, setFormData] = useState({
    nama: "",
    username: "",
    no_hp: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");

    if (!formData.nama || !formData.username || !formData.no_hp || !formData.email || !formData.password) {
      setErrorMessage("Silakan lengkapi seluruh formulir pendaftaran.");
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setErrorMessage("Konfirmasi kata sandi tidak cocok.");
      return;
    }

    if (formData.password.length < 8) {
      setErrorMessage("Kata sandi minimal 8 karakter.");
      return;
    }

    setLoading(true);
    try {
      await register({
        nama: formData.nama,
        username: formData.username,
        no_hp: formData.no_hp,
        email: formData.email,
        password: formData.password,
      });

      // Redirect directly to home or booking catalog without OTP
      navigate("/lapangan", { replace: true });
    } catch (err) {
      setErrorMessage(
        err.message || "Gagal mendaftar. Silakan periksa kembali data Anda atau hubungi bantuan."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-between p-4 sm:p-6 lg:p-8">
      {/* Top Bar with Return Link */}
      <div className="max-w-7xl w-full mx-auto flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-slate-950 flex items-center justify-center text-[#22C55E]">
            <span className="font-extrabold text-base">⬡</span>
          </div>
          <span className="font-extrabold text-xl tracking-tight text-slate-900">
            Arena<span className="text-[#22C55E]">Fit</span>
          </span>
        </Link>
        <Link
          to="/"
          className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Kembali ke Beranda</span>
        </Link>
      </div>

      {/* Center Form Card */}
      <div className="w-full max-w-lg mx-auto my-6">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-8">
          <div className="flex items-center justify-between mb-4">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E]" />
              REGISTRASI BARU
            </span>
            <span className="text-xs text-slate-400 font-medium">Langkah 1/1</span>
          </div>

          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Daftar Akun Penyewa</h2>
          <p className="text-xs text-slate-500 mt-1 mb-6">
            Buat akun untuk memesan lapangan dengan cepat dan instan tanpa verifikasi kode OTP.
          </p>

          {errorMessage && (
            <div className="mb-5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <InputField
                id="nama"
                label="Nama Lengkap"
                placeholder="mis. Budi Pratama"
                type="text"
                icon={User}
                helperText="Sesuai KTP / ID"
                value={formData.nama}
                onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                required
              />
            </div>

            <div>
              <InputField
                id="username"
                label="Username"
                placeholder="nama_pengguna"
                type="text"
                icon={User}
                value={formData.username}
                onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                required
              />
            </div>

            <div>
              <InputField
                id="no_hp"
                label="Nomor WhatsApp Aktif"
                placeholder="812-3456-7890"
                type="tel"
                icon={Phone}
                value={formData.no_hp}
                onChange={(e) => setFormData({ ...formData, no_hp: e.target.value })}
                required
              />
            </div>

            <div>
              <InputField
                id="email"
                label="Alamat Email"
                placeholder="budi@example.com"
                type="email"
                icon={Mail}
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <InputField
                  id="regPassword"
                  label="Kata Sandi"
                  placeholder="Minimal 8 karakter"
                  type={showPassword ? "text" : "password"}
                  icon={Lock}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  required
                  rightElement={
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="text-slate-400 hover:text-slate-600 focus:outline-none"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  }
                />
              </div>
              <div>
                <InputField
                  id="confirmPassword"
                  label="Ulangi Sandi"
                  placeholder="Konfirmasi sandi"
                  type={showConfirmPassword ? "text" : "password"}
                  icon={Lock}
                  value={formData.confirmPassword}
                  onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                  required
                  rightElement={
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="text-slate-400 hover:text-slate-600 focus:outline-none"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  }
                />
              </div>
            </div>

            <Button
              type="submit"
              className="w-full text-slate-900 font-bold bg-[#22C55E] hover:bg-[#16A34A] mt-2"
              size="lg"
              isLoading={loading}
            >
              Daftar Akun →
            </Button>
          </form>

          {/* Info note */}
          <div className="mt-5 p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-500">
            <span className="font-bold text-slate-700">Perhatian:</span> Akun Petugas & Admin diterbitkan langsung oleh pihak manajemen venue resmi.
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 text-center text-xs text-slate-600">
            Sudah punya akun?{" "}
            <Link to="/auth/login" className="font-bold text-slate-900 underline hover:text-[#22C55E]">
              Masuk di Sini
            </Link>
          </div>
        </div>
      </div>

      <div className="text-center text-xs text-slate-400 py-3">
        © {new Date().getFullYear()} ArenaFit Platform. Keamanan & Integritas Data Terproteksi.
      </div>
    </div>
  );
}
