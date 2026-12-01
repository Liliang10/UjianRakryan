import React, { useEffect, useState } from "react";
import { Dumbbell } from "lucide-react";
import { API_ORIGIN } from "../services/api";

const getCategoryFallback = (cat = "", fieldName = "") => {
  const text = `${cat} ${fieldName}`.toLowerCase();
  if (text.includes("futsal")) return "/uploads/lapangan/futsal.jpg";
  if (text.includes("soccer") || text.includes("mini")) return "/uploads/lapangan/mini-soccer.jpg";
  if (text.includes("badmin") || text.includes("tangkis")) return "/uploads/lapangan/badminton.jpg";
  if (text.includes("padel")) return "/uploads/lapangan/padel.jpg";
  if (text.includes("tenis") || text.includes("tennis")) return "/uploads/lapangan/tennis.jpg";
  if (text.includes("voli") || text.includes("volley")) return "/uploads/lapangan/voli.jpg";
  return "/uploads/lapangan/mini-soccer.jpg";
};

export default function FieldImage({ src, name = "Lapangan", category = "", className = "", alt }) {
  const [attempt, setAttempt] = useState(0);

  useEffect(() => setAttempt(0), [src, category, name]);

  const fallbackCategoryPath = getCategoryFallback(category, name);
  const cleanSrc = typeof src === "string" && src.trim() ? src.trim() : fallbackCategoryPath;

  const backendSrc = cleanSrc.startsWith("/uploads")
    ? `${API_ORIGIN}${cleanSrc}`
    : cleanSrc.startsWith("http")
      ? cleanSrc
      : `${API_ORIGIN}/uploads/${cleanSrc.replace(/^\/+/, "")}`;

  const localSrc = cleanSrc.startsWith("/uploads")
    ? cleanSrc
    : `/uploads/${cleanSrc.replace(/^\/+/, "")}`;

  const localCategoryFallback = fallbackCategoryPath;

  const candidates = [backendSrc, localSrc, localCategoryFallback];
  const currentSrc = candidates[attempt] || null;

  if (!currentSrc || attempt >= candidates.length) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-slate-700 to-emerald-700 text-white ${className}`}
        role="img"
        aria-label={alt || name}
      >
        <Dumbbell className="h-10 w-10 mb-2 text-[#22C55E]" />
        <span className="text-sm font-bold text-center px-4">{name}</span>
        {category && <span className="mt-1 text-xs text-emerald-100">{category}</span>}
      </div>
    );
  }

  return (
    <img
      src={currentSrc}
      alt={alt || name}
      className={`${className} object-cover`}
      loading="lazy"
      onError={() => setAttempt((prev) => prev + 1)}
    />
  );
}
