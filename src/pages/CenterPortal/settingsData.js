export const INITIAL_SETTINGS = {
  centerName: "",
  email: "",
  phone: "",
  address: "",
  automaticConfirmation: true,
  allowCancellation: true,
  advanceBookingHours: 24,
  cancellationDeadlineHours: 12,
  emailNotifications: true,
  newBookingNotifications: true,
  bookingStatusUpdates: true,
  newCustomerNotifications: false,
  showPhone: true,
  showAddress: true,
};

export function mapCenterSettings(center, settings) {
  return {
    ...INITIAL_SETTINGS,
    centerName: center.name || "",
    email: center.email || "",
    phone: center.phone || "",
    address: center.address || "",
    ...settings,
  };
}

export function toCenterProfilePayload(settings) {
  return {
    name: settings.centerName,
    email: settings.email,
    phone: settings.phone,
    address: settings.address,
  };
}

export function toCenterSettingsPayload(settings) {
  const profileFields = new Set(["centerName", "email", "phone", "address"]);
  return Object.fromEntries(
    Object.entries(settings).filter(([field]) => !profileFields.has(field)),
  );
}
