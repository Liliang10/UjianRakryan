import React, { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { Lock, Mail, Eye, EyeOff, ShieldCheck, ArrowLeft, AlertCircle } from "lucide-react";
import { Button, InputField } from "../../components/common/UIComponents";

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [emailOrPhone, setEmailOrPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // Get return URL from location state if user was redirected here by guard
  const from = location.state?.from?.pathname || null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");

    if (!emailOrPhone || !password) {
      setErrorMessage("Silakan lengkapi Username / Email dan Kata Sandi.");
      return;
    }

    setLoading(true);
    try {
      const loggedUser = await login({
        username: emailOrPhone,
        password,
      });

      // Role-based auto redirect with role-matching validation for `from`
      const role = (loggedUser?.role || "").toLowerCase();
      const isAdmin = role === "admin" || role === "superadmin";
      const isPetugas = role === "petugas" || role === "frontdesk" || role === "kasir";
      const isPenyewa = !isAdmin && !isPetugas;

      let targetPath = null;
      if (from) {
        if (from.startsWith("/admin") && isAdmin) {
          targetPath = from;
        } else if (from.startsWith("/petugas") && isPetugas) {
          targetPath = from;
        } else if (!from.startsWith("/admin") && !from.startsWith("/petugas") && isPenyewa) {
          targetPath = from;
        }
      }

      if (!targetPath) {
        if (isAdmin) {
          targetPath = "/admin/lapangan";
        } else if (isPetugas) {
          targetPath = "/petugas/dashboard";
        } else {
          targetPath = "/lapangan";
        }
      }

      navigate(targetPath, { replace: true });
    } catch (err) {
      // In development or if backend is offline, provide clear error message
      setErrorMessage(
        err.message || "Gagal masuk. Periksa kembali kredensial Anda atau coba lagi nanti."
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

      {/* Center Auth Card */}
      <div className="w-full max-w-md mx-auto my-auto">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-8">
          {/* Header Icon & Title */}
          <div className="text-center mb-6">
            <div className="w-12 h-12 bg-slate-900 rounded-2xl flex items-center justify-center mx-auto mb-3 text-[#22C55E]">
              <Lock className="w-6 h-6" />
            </div>
            <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Masuk ke ArenaFit</h2>
            <p className="text-xs text-slate-500 mt-1">Akses sistem penyewaan lapangan olahraga</p>
          </div>

          {/* Error notification */}
          {errorMessage && (
            <div className="mb-5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <InputField
                id="emailOrPhone"
                label="Username atau Email"
                placeholder="username atau nama@email.com"
                type="text"
                icon={Mail}
                value={emailOrPhone}
                onChange={(e) => setEmailOrPhone(e.target.value)}
                required
              />
            </div>

            <div>
              <InputField
                id="password"
                label="Kata Sandi"
                placeholder="Masukkan kata sandi"
                type={showPassword ? "text" : "password"}
                icon={Lock}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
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

            <div className="flex items-center justify-between text-xs pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-slate-600">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-slate-300 text-[#22C55E] focus:ring-[#22C55E]"
                />
                <span>Ingat Saya</span>
              </label>
              <span className="text-slate-400">Hubungi administrator jika perlu bantuan akun.</span>
            </div>

            <Button
              type="submit"
              className="w-full text-slate-900 font-bold bg-[#22C55E] hover:bg-[#16A34A]"
              size="lg"
              isLoading={loading}
            >
              Masuk →
            </Button>
          </form>

          {/* Footer Register Link */}
          <div className="mt-6 pt-5 border-t border-slate-100 text-center text-xs text-slate-600">
            Belum punya akun?{" "}
            <Link to="/auth/register" className="font-bold text-slate-900 underline hover:text-[#22C55E]">
              Daftar Sekarang
            </Link>
          </div>
        </div>

        {/* Security badge */}
        <div className="flex items-center justify-center gap-1.5 mt-4 text-[11px] text-slate-400">
          <ShieldCheck className="w-4 h-4 text-emerald-500" />
          <span>Koneksi terenkripsi SSL 256-bit standar industri</span>
        </div>
      </div>

      {/* Copyright */}
      <div className="text-center text-xs text-slate-400 py-3">
        © {new Date().getFullYear()} ArenaFit Platform. Keamanan & Integritas Data Terproteksi.
      </div>
    </div>
  );
}
