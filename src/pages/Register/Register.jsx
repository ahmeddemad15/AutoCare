import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/Authentication/useAuth";
import {
  validateConfirmPassword,
  validateEmail,
  validateFullName,
  validatePassword,
  validatePhone,
  validateProfilePicture,
  validateTerms,
} from "../../context/Authentication/authValidation";
import ProfilePictureInput from "./components/ProfilePictureInput";

const FIELD_VALIDATORS = {
  fullName: (data) => validateFullName(data.fullName),
  email: (data) => validateEmail(data.email),
  phone: (data) => validatePhone(data.phone),
  password: (data) => validatePassword(data.password),
  confirmPassword: (data) => validateConfirmPassword(data.password, data.confirmPassword),
  acceptedTerms: (data) => validateTerms(data.acceptedTerms),
};

function inputClass(hasError, extra = "") {
  return `w-full bg-[#0F172A] border rounded-xl px-4 py-3 ${extra} text-white placeholder:text-slate-500 outline-none transition ${
    hasError ? "border-red-400" : "border-slate-700 focus:border-[#22D3EE]"
  }`;
}

function FieldError({ message }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-2 text-sm text-red-400">
      {message}
    </p>
  );
}

export default function Register() {
  const { register } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    acceptedTerms: false,
  });
  const [errors, setErrors] = useState({});
  const [profilePicture, setProfilePicture] = useState(null);
  const [profilePreview, setProfilePreview] = useState("");
  const [pictureError, setPictureError] = useState("");
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (profilePreview) URL.revokeObjectURL(profilePreview);
    };
  }, [profilePreview]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    const nextData = { ...formData, [name]: type === "checkbox" ? checked : value };
    setFormData(nextData);

    setErrors((prev) => {
      const next = { ...prev };
      for (const field of Object.keys(prev)) {
        if (prev[field]) next[field] = FIELD_VALIDATORS[field](nextData);
      }
      return next;
    });
  };

  const handlePictureSelect = (file) => {
    const message = validateProfilePicture(file);
    setPictureError(message);
    if (message) return;
    setProfilePicture(file);
    setProfilePreview(URL.createObjectURL(file));
  };

  const handlePictureRemove = () => {
    setProfilePicture(null);
    setProfilePreview("");
    setPictureError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const newErrors = {};
    for (const [field, validate] of Object.entries(FIELD_VALIDATORS)) {
      newErrors[field] = validate(formData);
    }
    setErrors(newErrors);
    if (pictureError || Object.values(newErrors).some(Boolean)) return;

    setServerError("");
    setSubmitting(true);
    try {
      // The picture stays local until the team adds file storage to the backend.
      await register({ ...formData, profilePicture });
    } catch (error) {
      setServerError(
        error.status === 409 ? "يوجد حساب مسجل بهذا البريد الإلكتروني بالفعل" : error.message,
      );
      setSubmitting(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#0F172A] flex items-center justify-center px-4 py-12"
    >
      <div className="w-full max-w-lg">
        <Link to="/" className="block text-center mb-8">
          <h1 className="text-3xl font-extrabold text-white">
            AUTO<span className="text-[#22D3EE]">CARE</span>
          </h1>
          <p className="text-slate-400 text-sm mt-2">رعايتك لسيارتك تبدأ من هنا</p>
        </Link>

        <div className="bg-[#172337] border border-slate-700/70 rounded-2xl p-6 sm:p-8 shadow-2xl">
          <div className="text-center mb-7">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-blue-600/15 flex items-center justify-center text-3xl mb-4">
              👤
            </div>
            <h2 className="text-2xl font-bold text-white">إنشاء حساب جديد</h2>
            <p className="text-slate-400 text-sm mt-2">انضم إلى AutoCare وابدأ الاهتمام بسيارتك</p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <ProfilePictureInput
              previewUrl={profilePreview}
              error={pictureError}
              onSelect={handlePictureSelect}
              onRemove={handlePictureRemove}
            />

            <div>
              <label className="block text-sm font-semibold text-slate-200 mb-2">الاسم بالكامل</label>
              <input
                type="text"
                name="fullName"
                value={formData.fullName}
                onChange={handleChange}
                placeholder="أدخل اسمك بالكامل"
                aria-invalid={Boolean(errors.fullName)}
                className={inputClass(errors.fullName)}
              />
              <FieldError message={errors.fullName} />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-200 mb-2">البريد الإلكتروني</label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="example@email.com"
                aria-invalid={Boolean(errors.email)}
                className={inputClass(errors.email)}
              />
              <FieldError message={errors.email} />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-200 mb-2">رقم الموبايل</label>
              <input
                type="tel"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                placeholder="01xxxxxxxxx"
                aria-invalid={Boolean(errors.phone)}
                className={inputClass(errors.phone)}
              />
              <FieldError message={errors.phone} />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-200 mb-2">كلمة المرور</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="8 أحرف على الأقل"
                  aria-invalid={Boolean(errors.password)}
                  className={inputClass(errors.password, "pl-16")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-[#22D3EE]"
                >
                  {showPassword ? "إخفاء" : "إظهار"}
                </button>
              </div>
              <FieldError message={errors.password} />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-200 mb-2">تأكيد كلمة المرور</label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  name="confirmPassword"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  placeholder="أعد كتابة كلمة المرور"
                  aria-invalid={Boolean(errors.confirmPassword)}
                  className={inputClass(errors.confirmPassword, "pl-16")}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-[#22D3EE]"
                >
                  {showConfirmPassword ? "إخفاء" : "إظهار"}
                </button>
              </div>
              <FieldError message={errors.confirmPassword} />
            </div>

            <div>
              <label className="flex items-start gap-2 text-sm text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  name="acceptedTerms"
                  checked={formData.acceptedTerms}
                  onChange={handleChange}
                  className="mt-1 accent-blue-600"
                />
                <span>أوافق على شروط الاستخدام وسياسة الخصوصية</span>
              </label>
              <FieldError message={errors.acceptedTerms} />
            </div>

            {serverError && (
              <p role="alert" className="text-red-400 text-sm bg-red-400/10 p-3 rounded-lg">
                {serverError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold py-3 rounded-xl transition duration-300 shadow-lg shadow-blue-600/20"
            >
              {submitting ? "جاري إنشاء الحساب..." : "إنشاء الحساب"}
            </button>
          </form>

          <div className="text-center mt-6 pt-6 border-t border-slate-700">
            <p className="text-slate-400 text-sm">
              لديك حساب بالفعل؟
              <Link to="/login" className="text-[#22D3EE] font-bold mr-2 hover:text-cyan-300 transition">
                تسجيل الدخول
              </Link>
            </p>
          </div>
        </div>

        <Link to="/" className="block text-center text-slate-500 text-sm mt-6 hover:text-[#22D3EE] transition">
          ← العودة إلى الصفحة الرئيسية
        </Link>
      </div>
    </div>
  );
}
