import { useEffect, useRef, useState } from "react";
import {
  getCenterProfile,
  getCenterSettings,
  updateCenterProfile,
  updateCenterSettings,
} from "./serviceCenterApi";
import CenterAuthState from "./components/CenterAuthState";
import SettingsSection from "./components/center/settings/SettingsSection";
import SettingsToggle from "./components/center/settings/SettingsToggle";
import useServiceCenterSession from "./useServiceCenterSession";
import {
  INITIAL_SETTINGS,
  mapCenterSettings,
  toCenterProfilePayload,
  toCenterSettingsPayload,
} from "./settingsData";

const sections = [
  ["general", "General Information"],
  ["bookings", "Booking Preferences"],
  ["notifications", "Notification Preferences"],
  ["privacy", "Privacy & Visibility"],
];

const Field = ({ label, value, onChange, type = "text", ...props }) => (
  <label className="block space-y-2 text-sm font-bold">
    <span>{label}</span>
    <input
      type={type}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      {...props}
      className="w-full rounded-xl border border-(--cp-line) bg-(--cp-bg) px-4 py-3 font-normal text-(--cp-text) outline-none focus:border-(--cp-accent)"
    />
  </label>
);

const SettingsPage = () => {
  const {
    token,
    user,
    authLoading,
    session,
    centerLoading,
    centerError,
    retryCenter,
    logout,
  } = useServiceCenterSession();
  const logoutRef = useRef(logout);
  const [settings, setSettings] = useState({ ...INITIAL_SETTINGS });
  const [savedSettings, setSavedSettings] = useState({ ...INITIAL_SETTINGS });
  const [reloadKey, setReloadKey] = useState(0);
  const [loadedFor, setLoadedFor] = useState(null);
  const isLoading = Boolean(
    session &&
      (loadedFor?.session !== session || loadedFor?.reloadKey !== reloadKey),
  );
  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    logoutRef.current = logout;
  }, [logout]);

  useEffect(() => {
    if (!session) return undefined;

    let ignore = false;

    Promise.all([
      getCenterProfile(session.token, session.centerId),
      getCenterSettings(session.token, session.centerId),
    ])
      .then(([profileResult, settingsResult]) => {
        if (ignore) return;
        setError("");
        const next = mapCenterSettings(
          profileResult.center,
          settingsResult.settings,
        );
        setSettings(next);
        setSavedSettings(next);
        setLoadedFor({ session, reloadKey });
      })
      .catch((requestError) => {
        if (ignore) return;
        if (requestError.status === 401) logoutRef.current();
        setError(requestError.message);
        setLoadedFor({ session, reloadKey });
      });

    return () => {
      ignore = true;
    };
  }, [session, reloadKey]);

  const update = (key, value) => {
    setSettings((current) => ({ ...current, [key]: value }));
    setSaved(false);
  };

  const save = async () => {
    setIsSaving(true);
    setError("");
    let profileSaved = false;
    try {
      const profileResult = await updateCenterProfile(
        session.token,
        session.centerId,
        toCenterProfilePayload(settings),
      );
      profileSaved = true;
      const settingsResult = await updateCenterSettings(
        session.token,
        session.centerId,
        toCenterSettingsPayload(settings),
      );
      const next = mapCenterSettings(
        profileResult.center,
        settingsResult.settings,
      );
      setSettings(next);
      setSavedSettings(next);
      setSaved(true);
    } catch (saveError) {
      if (saveError.status === 401) logoutRef.current();
      setError(
        profileSaved
          ? `Profile saved, but settings could not be saved: ${saveError.message}`
          : `Could not save settings: ${saveError.message}`,
      );
      setSaved(false);
    } finally {
      setIsSaving(false);
    }
  };

  const reset = () => {
    setSettings({ ...savedSettings });
    setSaved(false);
  };

  const toggle = (key, label) => (
    <SettingsToggle
      label={label}
      checked={settings[key]}
      onChange={(value) => update(key, value)}
    />
  );

  if (!session) {
    return (
      <CenterAuthState
        loading={authLoading || centerLoading}
        token={token}
        user={user}
        error={centerError}
        onRetry={retryCenter}
      />
    );
  }
  if (isLoading) {
    return (
      <p className="animate-pulse py-20 text-center font-bold text-(--cp-muted)">
        Loading settings...
      </p>
    );
  }
  if (error && !settings.centerName && !settings.email) {
    return (
      <div className="rounded-2xl border border-red-500/30 bg-(--cp-surface) p-10 text-center">
        <p role="alert" className="font-bold text-red-400">{error}</p>
        <button
          type="button"
          onClick={() => {
            setError("");
            setReloadKey((key) => key + 1);
          }}
          className="mt-4 cursor-pointer rounded-lg bg-linear-to-br from-(--cp-accent) to-(--cp-blue) px-4 py-2 text-sm font-extrabold text-white"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="mb-2 text-sm font-bold text-(--cp-accent)">
          Service Center / Settings
        </p>
        <h2 className="text-2xl font-extrabold sm:text-3xl">Center Settings</h2>
        <p className="mt-2 max-w-3xl text-sm leading-7 text-(--cp-muted)">
          Manage your center information, booking rules, notifications, and
          visibility.
        </p>
      </header>
      <nav
        aria-label="Settings sections"
        className="flex gap-2 overflow-x-auto rounded-2xl border border-(--cp-line) bg-(--cp-surface) p-1.5 sm:gap-3"
      >
        {sections.map(([id, label], index) => (
          <a
            key={id}
            href={`#${id}`}
            className={`whitespace-nowrap rounded-xl px-4 py-3 text-sm font-bold transition sm:px-5 ${index === 0 ? "bg-(--cp-accent) text-white" : "text-(--cp-muted) hover:bg-(--cp-surface-2) hover:text-(--cp-text)"}`}
          >
            {label}
          </a>
        ))}
      </nav>
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm font-bold text-amber-300"
        >
          {error}
        </p>
      )}
      <SettingsSection
        id="general"
        title="General Information"
        description="Contact details shown to your team and customers."
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label="Service Center Name"
            value={settings.centerName}
            onChange={(value) => update("centerName", value)}
          />
          <Field
            label="Email Address"
            type="email"
            value={settings.email}
            onChange={(value) => update("email", value)}
          />
          <Field
            label="Phone Number"
            type="tel"
            value={settings.phone}
            onChange={(value) => update("phone", value)}
          />
          <Field
            label="Center Address"
            value={settings.address}
            onChange={(value) => update("address", value)}
          />
        </div>
      </SettingsSection>
      <SettingsSection
        id="bookings"
        title="Booking Preferences"
        description="Choose how incoming and cancelled bookings are handled."
      >
        {toggle("automaticConfirmation", "Automatic Booking Confirmation")}
        {toggle("allowCancellation", "Allow Booking Cancellation")}
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label="Minimum Advance Booking Time (hours)"
            type="number"
            min="0"
            value={settings.advanceBookingHours}
            onChange={(value) => update("advanceBookingHours", Number(value))}
          />
          <Field
            label="Cancellation Deadline (hours)"
            type="number"
            min="0"
            value={settings.cancellationDeadlineHours}
            onChange={(value) =>
              update("cancellationDeadlineHours", Number(value))
            }
          />
        </div>
      </SettingsSection>
      <SettingsSection
        id="notifications"
        title="Notification Preferences"
        description="Control which updates you receive."
      >
        {toggle("emailNotifications", "Email Notifications")}
        {toggle("newBookingNotifications", "New Booking Notifications")}
        {toggle("bookingStatusUpdates", "Booking Status Updates")}
        {toggle("newCustomerNotifications", "New Customer Notifications")}
      </SettingsSection>
      <SettingsSection
        id="privacy"
        title="Privacy & Visibility"
        description="Choose which contact details customers can see."
      >
        {toggle("showPhone", "Show Phone Number")}
        {toggle("showAddress", "Show Center Address")}
      </SettingsSection>
      <footer className="flex flex-col-reverse justify-between gap-3 pb-8 sm:flex-row sm:items-center">
        <p className="text-xs text-(--cp-muted)">
          Changes are saved to the service center database.
        </p>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end sm:gap-3">
          <button
            type="button"
            onClick={reset}
            disabled={isSaving}
            className="cursor-pointer rounded-xl px-3 py-3 text-xs font-bold text-(--cp-muted) hover:bg-(--cp-surface-2) sm:px-4 sm:text-sm"
          >
            Reset Changes
          </button>
          <button
            type="button"
            onClick={save}
            disabled={isSaving}
            className="cursor-pointer rounded-xl bg-linear-to-br from-(--cp-accent) to-(--cp-blue) px-3 py-3 text-xs font-bold text-white transition hover:brightness-110 disabled:opacity-60 sm:px-5 sm:text-sm"
          >
            {isSaving ? "Saving..." : saved ? "Changes Saved" : "Save Changes"}
          </button>
        </div>
      </footer>
    </div>
  );
};

export default SettingsPage;
