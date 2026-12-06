import { useRef } from "react";

export default function ProfilePictureInput({ previewUrl, error, onSelect, onRemove }) {
  const inputRef = useRef(null);

  const openPicker = () => inputRef.current.click();

  const handleChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) onSelect(file);
  };

  let borderClass = "border-dashed border-slate-600";
  if (error) borderClass = "border-red-400";
  else if (previewUrl) borderClass = "border-[#22D3EE]";

  return (
    <div className="flex flex-col items-center gap-3">
      <button
        type="button"
        onClick={openPicker}
        aria-label={previewUrl ? "تغيير الصورة الشخصية" : "إضافة صورة شخصية"}
        className={`w-24 h-24 rounded-full overflow-hidden flex items-center justify-center bg-[#0F172A] border-2 transition hover:border-[#22D3EE] ${borderClass}`}
      >
        {previewUrl ? (
          <img src={previewUrl} alt="الصورة الشخصية" className="w-full h-full object-cover" />
        ) : (
          <span className="text-3xl" aria-hidden="true">
            📷
          </span>
        )}
      </button>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleChange}
        className="hidden"
      />

      <div className="flex items-center gap-4 text-sm">
        <button
          type="button"
          onClick={openPicker}
          className="text-[#22D3EE] font-bold hover:text-cyan-300 transition"
        >
          {previewUrl ? "تغيير الصورة" : "إضافة صورة شخصية"}
        </button>
        {(previewUrl || error) && (
          <button
            type="button"
            onClick={onRemove}
            className="text-slate-400 hover:text-red-400 transition"
          >
            إزالة
          </button>
        )}
      </div>

      <p className="text-xs text-slate-500">اختياري · JPG أو PNG أو WEBP بحد أقصى 2 ميجابايت</p>

      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
