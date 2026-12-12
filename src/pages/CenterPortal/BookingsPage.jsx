import { useEffect, useRef, useState } from "react";

import BookingCard from "./components/center/BookingCard";
import RejectModal from "./components/center/RejectModel";
import CenterAuthState from "./components/CenterAuthState";
import { BOOKING_STATUSES } from "./dummyData";
import useServiceCenterSession from "./useServiceCenterSession";
import {
  createBookingInvoice,
  getCenterBookings,
  updateCenterBookingStatus,
} from "./serviceCenterApi";

const FILTERS = ["All", ...BOOKING_STATUSES, "Cancelled"];
const STATUS_LABELS = {
  pending: "Pending",
  confirmed: "Confirmed",
  completed: "Completed",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

function mapBooking(booking) {
  if (!booking || typeof booking !== "object") {
    throw new Error("The server returned an invalid booking.");
  }

  const id = booking._id ?? booking.id;
  if (id === undefined || id === null) {
    throw new Error("A booking returned by the server has no ID.");
  }

  const serviceNames = Array.isArray(booking.services)
    ? booking.services.map((service) =>
        typeof service === "string" ? service : service?.name,
      )
    : [];
  const date = new Date(booking.appointmentDate);
  const status = String(booking.status || "").toLowerCase();

  return {
    ...booking,
    id,
    customer: booking.user?.name || "Unknown customer",
    car:
      [booking.vehicle?.name, booking.vehicle?.year]
        .filter(Boolean)
        .join(" ") || "Vehicle",
    service: serviceNames.filter(Boolean).join(", ") || "Service",
    date: Number.isNaN(date.getTime())
      ? "Date not provided"
      : date.toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
    time: booking.timeSlot || "Time not provided",
    status: STATUS_LABELS[status] || booking.status || "Pending",
    rejectReason: booking.rejectionReason || "",
    invoice: booking.finalAmountPaid,
  };
}

const BookingsPage = () => {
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
  const [bookings, setBookings] = useState([]);
  const [loadedFor, setLoadedFor] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState("");
  const [busyBookingId, setBusyBookingId] = useState(null);
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [rejectingId, setRejectingId] = useState(null);
  const isLoading = Boolean(
    session &&
      (loadedFor?.session !== session || loadedFor?.reloadKey !== reloadKey),
  );

  useEffect(() => {
    logoutRef.current = logout;
  }, [logout]);

  useEffect(() => {
    if (!session) return undefined;
    let ignore = false;

    getCenterBookings(session.token)
      .then((result) => {
        if (ignore) return;
        if (!Array.isArray(result?.bookings)) {
          throw new Error("The server returned an invalid bookings response.");
        }
        setBookings(result.bookings.map(mapBooking));
        setError("");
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

  const bookingToReject = bookings.find((booking) => booking.id === rejectingId) || null;
  const query = search.trim().toLowerCase();
  const visibleBookings = bookings
    .filter((booking) => filter === "All" || booking.status === filter)
    .filter(
      (booking) =>
        query === "" ||
        booking.customer.toLowerCase().includes(query) ||
        booking.car.toLowerCase().includes(query) ||
        booking.service.toLowerCase().includes(query),
    );

  const countFor = (name) =>
    name === "All"
      ? bookings.length
      : bookings.filter((booking) => booking.status === name).length;

  const updateBookingStatus = async (id, changes) => {
    setError("");
    setBusyBookingId(id);
    try {
      const result = await updateCenterBookingStatus(
        session.token,
        id,
        changes,
      );
      if (!result?.booking) {
        throw new Error("The server did not return the updated booking.");
      }
      const updatedBooking = mapBooking(result.booking);
      setBookings((current) =>
        current.map((booking) => (booking.id === id ? updatedBooking : booking)),
      );
      return true;
    } catch (requestError) {
      if (requestError.status === 401) logoutRef.current();
      setError(requestError.message);
      return false;
    } finally {
      setBusyBookingId(null);
    }
  };

  const confirmBooking = (id) =>
    updateBookingStatus(id, { status: "confirmed" });
  const rejectBooking = (id, reason) =>
    updateBookingStatus(id, {
      status: "rejected",
      rejectionReason: reason,
    });

  const completeBooking = async (id, amount) => {
    const booking = bookings.find((item) => item.id === id);
    if (!booking) return false;

    setError("");
    setBusyBookingId(id);
    try {
      const result = await createBookingInvoice(
        session.token,
        id,
        amount,
        booking.service,
      );
      if (!result?.invoice) {
        throw new Error("The server did not return the created invoice.");
      }
      const invoiceAmount = Number(result.invoice.totalAmount);
      if (!Number.isFinite(invoiceAmount) || invoiceAmount < 1) {
        throw new Error("The server returned an invalid invoice amount.");
      }
      setBookings((current) =>
        current.map((item) =>
          item.id === id
            ? {
                ...item,
                status: "Completed",
                invoice: invoiceAmount,
                finalAmountPaid: invoiceAmount,
              }
            : item,
        ),
      );
      return true;
    } catch (requestError) {
      if (requestError.status === 401) logoutRef.current();
      setError(requestError.message);
      return false;
    } finally {
      setBusyBookingId(null);
    }
  };

  const handleRejectConfirm = async (reason) => {
    if (rejectingId === null) return;
    const updated = await rejectBooking(rejectingId, reason);
    if (updated) setRejectingId(null);
  };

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
        Loading bookings...
      </p>
    );
  }

  if (error && bookings.length === 0) {
    return (
      <div className="rounded-2xl border border-red-500/30 bg-(--cp-surface) p-10 text-center">
        <p role="alert" className="font-bold text-red-400">{error}</p>
        <button
          type="button"
          onClick={() => {
            setError("");
            setReloadKey((key) => key + 1);
          }}
          className="mt-4 cursor-pointer rounded-lg bg-linear-to-br from-(--cp-accent) to-(--cp-blue) px-4 py-2 text-sm font-extrabold text-white transition hover:brightness-110"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-xl font-extrabold sm:text-2xl">
          📥 Incoming Bookings
        </h2>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-bold text-red-400"
        >
          {error}
        </p>
      )}

      <input
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search by customer, car or service..."
        aria-label="Search bookings"
        className="w-full rounded-xl border border-(--cp-line) bg-(--cp-surface) px-4 py-3 text-sm text-(--cp-text) outline-none placeholder:text-(--cp-muted) focus:border-(--cp-accent) focus:ring-2 focus:ring-(--cp-accent)/25 sm:max-w-md"
      />

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => setFilter(name)}
            className={`cursor-pointer rounded-lg border px-4 py-2 text-sm font-bold transition ${
              filter === name
                ? "border-transparent bg-linear-to-br from-(--cp-accent) to-(--cp-blue) text-white shadow-lg shadow-sky-500/30"
                : "border-(--cp-line) bg-(--cp-surface) text-(--cp-muted) hover:border-(--cp-accent) hover:text-(--cp-text)"
            }`}
          >
            {name} ({countFor(name)})
          </button>
        ))}
      </div>

      {visibleBookings.length === 0 ? (
        <p className="rounded-2xl border border-(--cp-line) bg-(--cp-surface) p-10 text-center text-(--cp-muted)">
          {query
            ? "No bookings match your search."
            : "No bookings in this category."}
        </p>
      ) : (
        <div className="grid gap-4">
          {visibleBookings.map((booking) => (
            <BookingCard
              key={booking.id}
              booking={booking}
              isBusy={busyBookingId === booking.id}
              onConfirm={confirmBooking}
              onReject={(item) => {
                setError("");
                setRejectingId(item.id);
              }}
              onComplete={completeBooking}
            />
          ))}
        </div>
      )}

      {bookingToReject && (
        <RejectModal
          booking={bookingToReject}
          error={error}
          isBusy={busyBookingId === rejectingId}
          onCancel={() => setRejectingId(null)}
          onConfirm={handleRejectConfirm}
        />
      )}
    </div>
  );
};

export default BookingsPage;
