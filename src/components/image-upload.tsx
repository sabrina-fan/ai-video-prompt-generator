"use client";

import { useRef, useState, type ChangeEvent } from "react";

export function ImageUpload({
  image,
  onImageChange,
}: {
  image: string | null;
  onImageChange: (image: string | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFile = (file: File) => {
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      onImageChange(event.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) handleFile(file);
  };

  return image ? (
    <div className="relative group">
      <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.02]">
        <img
          src={image}
          alt="产品图片"
          className="h-48 w-full object-contain"
        />
      </div>
      <div className="mt-3 flex gap-2">
        <button
          onClick={() => inputRef.current?.click()}
          className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-400 transition-all hover:border-white/20 hover:text-white"
        >
          更换图片
        </button>
        <button
          onClick={() => onImageChange(null)}
          className="rounded-lg border border-red-500/20 px-3 py-1.5 text-xs text-red-400/70 transition-all hover:border-red-500/30 hover:bg-red-500/5 hover:text-red-400"
        >
          移除图片
        </button>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleInputChange}
        className="hidden"
      />
    </div>
  ) : (
    <div
      onDrop={(event) => {
        event.preventDefault();
        setIsDragging(false);
        const file = event.dataTransfer.files[0];
        if (file) handleFile(file);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => {
        setIsDragging(false);
      }}
      onClick={() => inputRef.current?.click()}
      className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed py-10 transition-all ${
        isDragging
          ? "border-amber-500/40 bg-amber-500/5"
          : "border-white/[0.08] bg-white/[0.01] hover:border-white/15 hover:bg-white/[0.03]"
      }`}
    >
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white/[0.05]">
        <svg
          className="h-6 w-6 text-slate-400"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
          />
        </svg>
      </div>
      <p className="text-sm text-slate-400">点击或拖拽上传产品图片</p>
      <p className="mt-1 text-xs text-slate-600">
        支持 JPG、PNG、WebP 格式
      </p>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleInputChange}
        className="hidden"
      />
    </div>
  );
}
