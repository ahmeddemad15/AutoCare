const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^01[0125]\d{8}$/;
const PICTURE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PICTURE_SIZE = 2 * 1024 * 1024;

export function validateEmail(email) {
  if (!email.trim()) return "Email address is required";
  if (!EMAIL_PATTERN.test(email)) return "Please enter a valid email address";
  return "";
}

export function validatePassword(password) {
  if (!password) return "Password is required";
  if (password.length < 8) return "Password must be at least 8 characters";
  return "";
}

export function validateFullName(fullName) {
  if (!fullName.trim()) return "Full name is required";
  if (fullName.trim().length < 3) return "Name must be at least 3 characters";
  return "";
}

export function validatePhone(phone) {
  if (!phone.trim()) return "Mobile number is required";
  if (!PHONE_PATTERN.test(phone.trim()))
    return "Please enter a valid Egyptian mobile number";
  return "";
}

export function validateConfirmPassword(password, confirmPassword) {
  if (!confirmPassword) return "Please confirm your password";
  if (password !== confirmPassword) return "Passwords do not match";
  return "";
}

export function validateTerms(accepted) {
  return accepted
    ? ""
    : "You must agree to the Terms of Use and Privacy Policy";
}

export function validateProfilePicture(file) {
  if (!file) return "";
  if (!PICTURE_TYPES.includes(file.type))
    return "Image must be JPG, PNG, or WEBP";
  if (file.size > MAX_PICTURE_SIZE) return "Image size must not exceed 2 MB";
  return "";
}
