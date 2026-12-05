const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^01[0125]\d{8}$/;
const PICTURE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PICTURE_SIZE = 2 * 1024 * 1024;

export function validateEmail(email) {
  if (!email.trim()) return "البريد الإلكتروني مطلوب";
  if (!EMAIL_PATTERN.test(email)) return "أدخل بريد إلكتروني صحيح";
  return "";
}

export function validatePassword(password) {
  if (!password) return "كلمة المرور مطلوبة";
  if (password.length < 8) return "كلمة المرور يجب أن تكون 8 أحرف على الأقل";
  return "";
}

export function validateFullName(fullName) {
  if (!fullName.trim()) return "الاسم بالكامل مطلوب";
  if (fullName.trim().length < 3) return "الاسم يجب أن يكون 3 أحرف على الأقل";
  return "";
}

export function validatePhone(phone) {
  if (!phone.trim()) return "رقم الموبايل مطلوب";
  if (!PHONE_PATTERN.test(phone.trim())) return "أدخل رقم موبايل مصري صحيح";
  return "";
}

export function validateConfirmPassword(password, confirmPassword) {
  if (!confirmPassword) return "تأكيد كلمة المرور مطلوب";
  if (password !== confirmPassword) return "كلمتا المرور غير متطابقتين";
  return "";
}

export function validateTerms(accepted) {
  return accepted ? "" : "يجب الموافقة على شروط الاستخدام وسياسة الخصوصية";
}

export function validateProfilePicture(file) {
  if (!file) return "";
  if (!PICTURE_TYPES.includes(file.type)) return "الصورة يجب أن تكون JPG أو PNG أو WEBP";
  if (file.size > MAX_PICTURE_SIZE) return "حجم الصورة يجب ألا يزيد عن 2 ميجابايت";
  return "";
}
