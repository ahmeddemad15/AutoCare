import { useState, useEffect, useCallback } from "react";
import { useAuth } from "../../context/Authentication/useAuth";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const RATED_CACHE_KEY = "autocare_booking_ratings";

const getStoredRatings = () => {
  try {
    return JSON.parse(localStorage.getItem(RATED_CACHE_KEY) || "{}");
  } catch {
    return {};
  }
};

const saveStoredRating = (bookingId, reviewData) => {
  try {
    const existing = getStoredRatings();
    existing[bookingId] = reviewData;
    localStorage.setItem(RATED_CACHE_KEY, JSON.stringify(existing));
  } catch {
    // Ignore storage quota errors
  }
};

const Appointment = () => {
  const { token, user } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState("All");
  const [vehicleFilter, setVehicleFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOrder, setSortOrder] = useState("newest");

  const [isRateOpen, setIsRateOpen] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [ratingValue, setRatingValue] = useState(0);
  const [reviewText, setReviewText] = useState("");
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const [viewRatingBooking, setViewRatingBooking] = useState(null);
  const [viewedReview, setViewedReview] = useState(null);
  const [loadingViewedReview, setLoadingViewedReview] = useState(false);

  const [invoiceBooking, setInvoiceBooking] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const ratingLabels = {
    1: "Poor",
    2: "Fair",
    3: "Good",
    4: "Very good",
    5: "Excellent",
  };

  const statusStyles = {
    pending: "bg-amber-500/15 text-amber-400 border border-amber-500/35",
    confirmed: "bg-sky-400/15 text-[#38BDF8] border border-sky-400/35",
    completed:
      "bg-emerald-500/15 text-emerald-400 border border-emerald-500/35",
    rejected: "bg-red-500/15 text-red-400 border border-red-500/35",
    cancelled: "bg-slate-500/15 text-slate-400 border border-slate-500/35",
  };

  const getAuthHeaders = useCallback(() => {
    const activeToken =
      token ||
      localStorage.getItem("autocare_token") ||
      sessionStorage.getItem("autocare_token");

    return {
      "Content-Type": "application/json",
      ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {}),
    };
  }, [token]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const headers = getAuthHeaders();
      const [bookingsRes, vehiclesRes] = await Promise.all([
        fetch(`${API_BASE}/bookings/my`, { headers }),
        fetch(`${API_BASE}/vehicles`, { headers }),
      ]);

      if (bookingsRes.ok) {
        const data = await bookingsRes.json();
        setBookings(data.bookings || []);
      }

      if (vehiclesRes.ok) {
        const data = await vehiclesRes.json();
        setVehicles(data.vehicles || data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const capitalize = (str = "") =>
    str ? str.charAt(0).toUpperCase() + str.slice(1).toLowerCase() : "";

  const formatBookingDateTime = (appointmentDate, timeSlot) => {
    if (!appointmentDate) return timeSlot || "";
    const d = new Date(appointmentDate);
    if (Number.isNaN(d.getTime()))
      return `${appointmentDate} ${timeSlot || ""}`;
    const datePart = d.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
    return timeSlot ? `${datePart} at ${timeSlot}` : datePart;
  };

  const formatFullDate = (isoString) => {
    if (!isoString) return "N/A";
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return String(isoString);
    return d.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const formatServicesText = (services = []) => {
    if (!Array.isArray(services) || services.length === 0) return "Service";
    return services.map((s) => s.name || s).join(", ");
  };

  const openRateModal = (booking) => {
    setSelectedBooking(booking);
    setRatingValue(0);
    setReviewText("");
    setErrors({});
    setApiError("");
    setIsRateOpen(true);
  };

  const openViewRatingModal = async (booking) => {
    setViewRatingBooking(booking);
    setViewedReview(null);

    if (booking.review && typeof booking.review === "object") {
      setViewedReview({
        rating: booking.review.rating,
        comment: booking.review.comment || "",
      });
      return;
    }

    const cached = getStoredRatings()[booking._id];
    if (cached) {
      setViewedReview(cached);
      return;
    }

    const centerId = booking.center?._id || booking.center;
    if (!centerId) return;

    setLoadingViewedReview(true);
    try {
      const res = await fetch(`${API_BASE}/reviews?center=${centerId}`, {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const reviewsList = await res.json();
        const currentUserId = String(
          user?._id || user?.id || booking.user?._id || booking.user || "",
        );
        const matchedReview = Array.isArray(reviewsList)
          ? reviewsList.find(
              (r) =>
                String(r.booking?._id || r.booking || "") ===
                  String(booking._id) ||
                (currentUserId &&
                  String(r.user?._id || r.user || "") === currentUserId),
            )
          : null;

        if (matchedReview) {
          const formatted = {
            rating: matchedReview.rating,
            comment: matchedReview.comment || "",
          };
          saveStoredRating(booking._id, formatted);
          setViewedReview(formatted);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingViewedReview(false);
    }
  };

  const validateRateForm = () => {
    const newErrors = {};

    if (ratingValue === 0) {
      newErrors.rating = "Choose a rating from 1 to 5 stars.";
    }
    if (reviewText.length > 1000) {
      newErrors.review = "Review cannot exceed 1000 characters.";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleRateSubmit = async (e) => {
    e.preventDefault();
    setApiError("");

    if (!validateRateForm()) return;

    setSubmittingReview(true);
    try {
      const trimmedComment = reviewText.trim();
      const res = await fetch(`${API_BASE}/reviews`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          booking: selectedBooking._id,
          rating: ratingValue,
          comment: trimmedComment,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Could not submit review.");
      }

      saveStoredRating(selectedBooking._id, {
        rating: data.rating ?? ratingValue,
        comment: data.comment ?? trimmedComment,
      });

      setIsRateOpen(false);
      await fetchData();
    } catch (err) {
      setApiError(err.message);
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleCancelBooking = async (bookingId) => {
    setActionLoading(true);
    try {
      const res = await fetch(`${API_BASE}/bookings/${bookingId}/cancel`, {
        method: "PATCH",
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        await fetchData();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(false);
    }
  };

  const handleDismissLocal = (bookingId) => {
    setBookings((prev) => prev.filter((b) => b._id !== bookingId));
  };

  const vehicleFiltered =
    vehicleFilter === "All"
      ? bookings
      : bookings.filter((b) => (b.vehicle?._id || b.vehicle) === vehicleFilter);

  const upcomingList = vehicleFiltered
    .filter((b) => ["pending", "confirmed"].includes(b.status))
    .sort((a, b) => new Date(a.appointmentDate) - new Date(b.appointmentDate));

  const pendingCount = vehicleFiltered.filter(
    (b) => b.status === "pending",
  ).length;
  const confirmedCount = vehicleFiltered.filter(
    (b) => b.status === "confirmed",
  ).length;
  const completedList = vehicleFiltered.filter((b) => b.status === "completed");
  const rejectedCount = vehicleFiltered.filter(
    (b) => b.status === "rejected",
  ).length;

  const unratedCount = completedList.filter((b) => !b.isRated).length;

  const totalSpent = completedList.reduce(
    (sum, b) => sum + Number(b.finalAmountPaid ?? b.estimatedTotal ?? 0),
    0,
  );

  const nextUpcoming = upcomingList[0] || null;

  const filteredBookings = vehicleFiltered
    .filter((b) =>
      statusFilter === "All" ? true : b.status === statusFilter.toLowerCase(),
    )
    .filter((b) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      const refMatch = b.referenceNumber?.toLowerCase().includes(q);
      const centerMatch = b.center?.name?.toLowerCase().includes(q);
      const serviceMatch = b.services?.some((s) =>
        s.name?.toLowerCase().includes(q),
      );
      return refMatch || centerMatch || serviceMatch;
    })
    .sort((a, b) => {
      const diff = new Date(b.appointmentDate) - new Date(a.appointmentDate);
      return sortOrder === "newest" ? diff : -diff;
    });

  const tabs = [
    { key: "All", label: `All ${vehicleFiltered.length}` },
    { key: "Pending", label: `Pending ${pendingCount}` },
    { key: "Confirmed", label: `Confirmed ${confirmedCount}` },
    { key: "Completed", label: `Completed ${completedList.length}` },
    { key: "Rejected", label: `Rejected ${rejectedCount}` },
  ];

  const renderBookingsList = () => {
    if (loading) {
      return (
        <div className="bg-[#142037] border border-[#243c63] rounded-2xl p-10 text-center text-sm font-semibold text-[#94A3B8]">
          Loading appointments...
        </div>
      );
    }

    if (filteredBookings.length === 0) {
      return (
        <div className="bg-[#142037] border border-[#243c63] rounded-2xl p-10 text-center text-sm font-semibold text-[#94A3B8]">
          No appointments found.
        </div>
      );
    }

    return filteredBookings.map((booking) => {
      const centerName = booking.center?.name || "Service Center";
      const branchName = booking.branch?.name || "";
      const servicesText = formatServicesText(booking.services);
      const vehicleName = booking.vehicle?.name || "Vehicle";
      const plate = booking.vehicle?.plate || "";
      const refNumber = booking.referenceNumber || "";
      const paidOrEstimated =
        booking.finalAmountPaid ?? booking.estimatedTotal ?? 0;

      return (
        <div
          key={booking._id}
          className="bg-[#142037] border border-[#243c63] hover:border-[#38BDF8] transition-all rounded-2xl p-5 md:p-6"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h3 className="text-lg font-extrabold text-[#F0F9FF]">
                  {centerName}
                </h3>
                <span
                  className={`inline-flex items-center px-3 py-0.5 text-[11px] font-extrabold rounded-full ${
                    statusStyles[booking.status] ||
                    "bg-[#1e2f4d] text-[#94A3B8] border border-[#243c63]"
                  }`}
                >
                  {capitalize(booking.status)}
                </span>
              </div>

              <p className="text-sm text-[#94A3B8]">
                {servicesText}
                {branchName ? `, ${branchName}` : ""}. Vehicle:{" "}
                <span className="font-bold text-[#F0F9FF]">{vehicleName}</span>
                {plate ? ` (${plate})` : ""}
                {refNumber ? `. Ref ${refNumber}` : ""}
              </p>

              {booking.status === "completed" && (
                <p className="text-xs text-[#94A3B8]">
                  Paid {Number(paidOrEstimated).toLocaleString()} EGP.
                </p>
              )}

              {booking.status === "confirmed" && (
                <p className="text-xs text-[#94A3B8]">
                  Estimated{" "}
                  {Number(booking.estimatedTotal || 0).toLocaleString()} EGP.
                </p>
              )}

              {booking.status === "pending" && (
                <p className="text-xs text-[#94A3B8]">
                  Estimated{" "}
                  {Number(booking.estimatedTotal || 0).toLocaleString()} EGP.
                  The center will confirm or suggest another time.
                </p>
              )}
            </div>

            <div className="flex flex-col items-start lg:items-end gap-3 shrink-0">
              <span className="text-xs font-bold text-[#22D3EE] bg-[#1e2f4d] border border-[#243c63] px-3.5 py-1.5 rounded-full">
                {formatBookingDateTime(
                  booking.appointmentDate,
                  booking.timeSlot,
                )}
              </span>

              <div className="flex flex-wrap items-center gap-2">
                {booking.status === "pending" && (
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => handleCancelBooking(booking._id)}
                    className="px-3.5 py-2 rounded-xl bg-[#1e2f4d]/60 hover:bg-red-500/15 border border-[#243c63] hover:border-red-500/50 text-red-400 text-xs font-bold transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                )}

                {booking.status === "confirmed" && (
                  <>
                    {booking.branch?.locationUrl && (
                      <a
                        href={booking.branch.locationUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3.5 py-2 rounded-xl bg-[#1e2f4d] hover:border-[#38BDF8] border border-[#243c63] text-[#F0F9FF] text-xs font-bold transition-all cursor-pointer"
                      >
                        Directions
                      </a>
                    )}
                    {(booking.branch?.phone || booking.center?.phone) && (
                      <a
                        href={`tel:${
                          booking.branch?.phone || booking.center?.phone
                        }`}
                        className="px-3.5 py-2 rounded-xl bg-[#1e2f4d] hover:border-[#38BDF8] border border-[#243c63] text-[#F0F9FF] text-xs font-bold transition-all cursor-pointer"
                      >
                        Call center
                      </a>
                    )}
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => handleCancelBooking(booking._id)}
                      className="px-3.5 py-2 rounded-xl bg-[#1e2f4d]/60 hover:bg-red-500/15 border border-[#243c63] hover:border-red-500/50 text-red-400 text-xs font-bold transition-all cursor-pointer"
                    >
                      Cancel
                    </button>
                  </>
                )}

                {booking.status === "rejected" && (
                  <button
                    type="button"
                    onClick={() => handleDismissLocal(booking._id)}
                    className="px-3.5 py-2 rounded-xl bg-[#1e2f4d]/60 hover:bg-[#1e2f4d] border border-[#243c63] hover:border-[#38BDF8] text-[#94A3B8] hover:text-[#F0F9FF] text-xs font-bold transition-all cursor-pointer"
                  >
                    Dismiss
                  </button>
                )}

                {booking.status === "completed" && (
                  <>
                    <button
                      type="button"
                      onClick={() => setInvoiceBooking(booking)}
                      className="px-3.5 py-2 rounded-xl bg-[#1e2f4d] hover:border-[#38BDF8] border border-[#243c63] text-[#F0F9FF] text-xs font-bold transition-all cursor-pointer"
                    >
                      Invoice
                    </button>
                    {booking.isRated ? (
                      <button
                        type="button"
                        onClick={() => {
                          void openViewRatingModal(booking);
                        }}
                        className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-yellow-400/10 hover:bg-yellow-400/20 border border-yellow-400/30 hover:border-yellow-400/60 text-yellow-300 text-xs font-extrabold transition-all cursor-pointer"
                      >
                        ★ Rated
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openRateModal(booking)}
                        className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#38BDF8] to-[#1D4ED8] text-white text-xs font-extrabold shadow-md shadow-blue-700/30 hover:brightness-110 transition-all cursor-pointer"
                      >
                        Rate visit
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          {booking.status === "rejected" && booking.rejectionReason && (
            <div className="mt-4 p-3.5 rounded-xl bg-red-500/10 border border-red-500/35 text-xs md:text-sm text-red-100">
              <strong className="text-red-400 font-extrabold">
                Reason from the center:
              </strong>{" "}
              {booking.rejectionReason}
            </div>
          )}
        </div>
      );
    });
  };

  const renderViewedRatingContent = () => {
    if (loadingViewedReview) {
      return (
        <div className="py-6 text-center text-sm font-semibold text-[#94A3B8]">
          Loading your rating...
        </div>
      );
    }

    if (!viewedReview) {
      return (
        <div className="p-4 rounded-2xl bg-[#0F172A] border border-[#243c63] text-xs text-[#94A3B8]">
          You have already rated this visit. Full review details can also be
          viewed or edited from My reviews.
        </div>
      );
    }

    const starsGiven = Number(viewedReview.rating || 0);

    return (
      <div className="space-y-4">
        <div className="p-4 rounded-2xl bg-[#0F172A] border border-[#243c63] space-y-2">
          <span className="block text-xs font-bold text-[#94A3B8]">
            Rating given
          </span>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 text-2xl">
              {[1, 2, 3, 4, 5].map((star) => (
                <span
                  key={star}
                  className={
                    star <= starsGiven ? "text-yellow-400" : "text-[#94A3B8]/40"
                  }
                >
                  {star <= starsGiven ? "★" : "☆"}
                </span>
              ))}
            </div>
            {starsGiven > 0 && (
              <span className="text-sm font-extrabold text-[#F0F9FF] ml-1">
                {starsGiven}/5 — {ratingLabels[starsGiven]}
              </span>
            )}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#0F172A] border border-[#243c63] space-y-1.5">
          <span className="block text-xs font-bold text-[#94A3B8]">
            Your comment
          </span>
          <p className="text-sm text-[#F0F9FF] whitespace-pre-line">
            {viewedReview.comment
              ? viewedReview.comment
              : "No written comment provided."}
          </p>
        </div>
      </div>
    );
  };

  const renderViewRatingModal = () => {
    if (!viewRatingBooking) return null;

    return (
      <div className="fixed inset-0 z-50 bg-[#080d1a]/80 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="bg-[#142037] border border-[#243c63] text-[#F0F9FF] rounded-3xl max-w-lg w-full p-6 md:p-7 shadow-2xl space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-2xl font-black">Your visit rating</h3>
            <button
              type="button"
              onClick={() => setViewRatingBooking(null)}
              className="px-3.5 py-1.5 rounded-xl bg-[#1e2f4d] border border-[#243c63] text-[#F0F9FF] hover:border-[#38BDF8] text-xs font-bold cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="p-4 rounded-2xl bg-[#0F172A] border border-[#243c63] space-y-1">
            <h4 className="text-sm font-extrabold text-[#F0F9FF]">
              {viewRatingBooking.center?.name || "Service Center"}
            </h4>
            <p className="text-xs text-[#94A3B8]">
              {viewRatingBooking.branch?.name
                ? `${viewRatingBooking.branch.name}. `
                : ""}
              {formatServicesText(viewRatingBooking.services)} for{" "}
              {viewRatingBooking.vehicle?.name || "Vehicle"}
              {viewRatingBooking.vehicle?.plate
                ? ` (${viewRatingBooking.vehicle.plate})`
                : ""}
              .
            </p>
            <p className="text-xs text-[#94A3B8]">
              {formatBookingDateTime(
                viewRatingBooking.appointmentDate,
                viewRatingBooking.timeSlot,
              )}
              {viewRatingBooking.referenceNumber
                ? `, ref ${viewRatingBooking.referenceNumber}`
                : ""}
            </p>
          </div>

          {renderViewedRatingContent()}

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => setViewRatingBooking(null)}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#38BDF8] to-[#1D4ED8] text-white text-sm font-extrabold shadow-lg shadow-blue-700/30 hover:brightness-110 transition-all cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderInvoiceModal = () => {
    if (!invoiceBooking) return null;

    const servicesList = Array.isArray(invoiceBooking.services)
      ? invoiceBooking.services
      : [];
    const estimatedTotal = Number(invoiceBooking.estimatedTotal || 0);
    const finalTotal = Number(
      invoiceBooking.finalAmountPaid ?? invoiceBooking.estimatedTotal ?? 0,
    );
    const invoiceNumber =
      invoiceBooking.referenceNumber ||
      `INV-${String(invoiceBooking._id || "")
        .slice(-6)
        .toUpperCase()}`;

    return (
      <div className="fixed inset-0 z-50 bg-[#080d1a]/80 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="bg-[#142037] border border-[#243c63] text-[#F0F9FF] rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 md:p-8 shadow-2xl space-y-6">
          <div className="flex items-start justify-between gap-4 border-b border-[#243c63] pb-5">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h3 className="text-2xl font-black tracking-tight">
                  Service Invoice
                </h3>
                <span className="inline-flex items-center px-3 py-0.5 text-[11px] font-extrabold rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/35">
                  Paid
                </span>
              </div>
              <p className="text-xs font-semibold text-[#94A3B8] mt-1">
                Invoice #{invoiceNumber}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setInvoiceBooking(null)}
              className="px-3.5 py-1.5 rounded-xl bg-[#1e2f4d] border border-[#243c63] text-[#F0F9FF] hover:border-[#38BDF8] text-xs font-bold cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-[#0F172A] border border-[#243c63] space-y-1.5">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#38BDF8]">
                Service Center
              </span>
              <h4 className="text-sm font-extrabold text-[#F0F9FF]">
                {invoiceBooking.center?.name || "Service Center"}
              </h4>
              {invoiceBooking.branch?.name && (
                <p className="text-xs text-[#94A3B8]">
                  Branch: {invoiceBooking.branch.name}
                </p>
              )}
              {(invoiceBooking.branch?.address ||
                invoiceBooking.center?.address) && (
                <p className="text-xs text-[#94A3B8]">
                  {invoiceBooking.branch?.address ||
                    invoiceBooking.center?.address}
                </p>
              )}
              {(invoiceBooking.branch?.phone ||
                invoiceBooking.center?.phone) && (
                <p className="text-xs text-[#94A3B8]">
                  Phone:{" "}
                  {invoiceBooking.branch?.phone || invoiceBooking.center?.phone}
                </p>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-[#0F172A] border border-[#243c63] space-y-1.5">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#22D3EE]">
                Vehicle & Visit Details
              </span>
              <h4 className="text-sm font-extrabold text-[#F0F9FF]">
                {invoiceBooking.vehicle?.name || "Vehicle"}
                {invoiceBooking.vehicle?.plate
                  ? ` (${invoiceBooking.vehicle.plate})`
                  : ""}
              </h4>
              {(invoiceBooking.vehicle?.make ||
                invoiceBooking.vehicle?.model ||
                invoiceBooking.vehicle?.year) && (
                <p className="text-xs text-[#94A3B8]">
                  {[
                    invoiceBooking.vehicle?.make,
                    invoiceBooking.vehicle?.model,
                    invoiceBooking.vehicle?.year,
                  ]
                    .filter(Boolean)
                    .join(" ")}
                </p>
              )}
              <p className="text-xs text-[#94A3B8]">
                Appointment:{" "}
                {formatBookingDateTime(
                  invoiceBooking.appointmentDate,
                  invoiceBooking.timeSlot,
                )}
              </p>
              {invoiceBooking.completedAt && (
                <p className="text-xs text-[#94A3B8]">
                  Completed on: {formatFullDate(invoiceBooking.completedAt)}
                </p>
              )}
              {invoiceBooking.contactPhone && (
                <p className="text-xs text-[#94A3B8]">
                  Customer phone: {invoiceBooking.contactPhone}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#94A3B8]">
              Purchased Services ({servicesList.length})
            </h4>

            <div className="rounded-2xl bg-[#0F172A] border border-[#243c63] overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#243c63] text-xs font-bold text-[#94A3B8]">
                    <th className="py-3 px-4">#</th>
                    <th className="py-3 px-4">Service</th>
                    <th className="py-3 px-4 text-right">Price</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#243c63]/60 text-sm">
                  {servicesList.length === 0 ? (
                    <tr>
                      <td
                        colSpan={3}
                        className="py-4 px-4 text-center text-xs text-[#94A3B8]"
                      >
                        General service package
                      </td>
                    </tr>
                  ) : (
                    servicesList.map((service, index) => {
                      const serviceName =
                        typeof service === "string"
                          ? service
                          : service.name || "Service";
                      const serviceDesc =
                        typeof service === "object" && service.description
                          ? service.description
                          : "";
                      const rawPrice =
                        typeof service === "object"
                          ? (service.price ?? service.cost ?? service.fee)
                          : null;
                      const hasPrice =
                        rawPrice !== null &&
                        rawPrice !== undefined &&
                        !Number.isNaN(Number(rawPrice));

                      return (
                        <tr key={service._id || `${serviceName}-${index}`}>
                          <td className="py-3.5 px-4 text-xs font-bold text-[#94A3B8] align-top">
                            {index + 1}
                          </td>
                          <td className="py-3.5 px-4 align-top">
                            <div className="font-bold text-[#F0F9FF]">
                              {serviceName}
                            </div>
                            {serviceDesc && (
                              <p className="text-xs text-[#94A3B8] mt-0.5">
                                {serviceDesc}
                              </p>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right font-extrabold text-[#F0F9FF] whitespace-nowrap align-top">
                            {hasPrice
                              ? `${Number(rawPrice).toLocaleString()} EGP`
                              : "Included"}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {invoiceBooking.problemDescription && (
            <div className="p-4 rounded-2xl bg-[#0F172A] border border-[#243c63] space-y-1">
              <span className="text-xs font-extrabold text-[#94A3B8]">
                Service Notes
              </span>
              <p className="text-xs text-[#F0F9FF]">
                {invoiceBooking.problemDescription}
              </p>
            </div>
          )}

          <div className="p-4 rounded-2xl bg-[#0F172A] border border-[#243c63] space-y-2">
            {estimatedTotal > 0 && estimatedTotal !== finalTotal && (
              <div className="flex items-center justify-between text-xs font-semibold text-[#94A3B8]">
                <span>Initial estimate</span>
                <span>{estimatedTotal.toLocaleString()} EGP</span>
              </div>
            )}
            <div className="flex items-center justify-between text-base font-black text-[#F0F9FF]">
              <span>Total Paid</span>
              <span className="text-[#22D3EE]">
                {finalTotal.toLocaleString()} EGP
              </span>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setInvoiceBooking(null)}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#38BDF8] to-[#1D4ED8] text-white text-sm font-extrabold shadow-lg shadow-blue-700/30 hover:brightness-110 transition-all cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#0F172A] text-[#F0F9FF] py-10 px-4 md:px-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl md:text-3xl font-black tracking-tight text-[#F0F9FF]">
              My appointments
            </h2>
            <p className="text-sm font-medium text-[#94A3B8] mt-1">
              {vehicleFiltered.length} records, {upcomingList.length} upcoming.
              Rate a visit within 14 days of completion.
            </p>
          </div>

          <select
            aria-label="Filter appointments by vehicle"
            value={vehicleFilter}
            onChange={(e) => setVehicleFilter(e.target.value)}
            className="self-start sm:self-auto bg-[#142037] text-[#F0F9FF] border border-[#243c63] rounded-xl px-4 py-2.5 text-sm font-semibold focus:outline-none focus:border-[#38BDF8]"
          >
            <option value="All">All vehicles</option>
            {vehicles.map((v) => (
              <option key={v._id} value={v._id}>
                {v.name} {v.plate ? `(${v.plate})` : ""}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="bg-[#142037] border border-[#243c63] rounded-2xl p-5">
            <span className="text-xs font-bold text-[#94A3B8]">Upcoming</span>
            <div className="text-2xl font-black text-[#38BDF8] mt-1">
              {upcomingList.length}
            </div>
            <p className="text-xs text-[#94A3B8] mt-1">
              {nextUpcoming
                ? `Next: ${formatBookingDateTime(
                    nextUpcoming.appointmentDate,
                    nextUpcoming.timeSlot,
                  )}`
                : "No upcoming visits"}
            </p>
          </div>

          <div className="bg-[#142037] border border-[#243c63] rounded-2xl p-5">
            <span className="text-xs font-bold text-[#94A3B8]">
              Waiting for a reply
            </span>
            <div className="text-2xl font-black text-amber-400 mt-1">
              {pendingCount}
            </div>
            <p className="text-xs text-[#94A3B8] mt-1">
              Waiting for the center to confirm
            </p>
          </div>

          <div className="bg-[#142037] border border-[#243c63] rounded-2xl p-5">
            <span className="text-xs font-bold text-[#94A3B8]">
              Completed visits
            </span>
            <div className="text-2xl font-black text-emerald-400 mt-1">
              {completedList.length}
            </div>
            <p className="text-xs text-[#94A3B8] mt-1">
              {unratedCount} visit{unratedCount === 1 ? "" : "s"} waiting for
              your rating
            </p>
          </div>

          <div className="bg-[#142037] border border-[#243c63] rounded-2xl p-5">
            <span className="text-xs font-bold text-[#94A3B8]">
              Total spent
            </span>
            <div className="text-2xl font-black text-[#22D3EE] mt-1">
              {totalSpent.toLocaleString()} EGP
            </div>
            <p className="text-xs text-[#94A3B8] mt-1">
              {vehicleFilter === "All"
                ? "Across all vehicles"
                : "Selected vehicle"}
            </p>
          </div>
        </div>

        <div className="bg-[#142037] border border-[#243c63] rounded-2xl p-3.5 mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all whitespace-nowrap border cursor-pointer ${
                  statusFilter === tab.key
                    ? "bg-gradient-to-r from-[#2879f5] to-[#29b6f6] text-white border-[#7dd3fc] shadow-md shadow-sky-500/25"
                    : "bg-[#0F172A]/60 text-[#94A3B8] border-[#243c63] hover:text-[#F0F9FF] hover:border-[#38BDF8]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search center, service or reference"
              className="bg-[#0F172A] border border-[#243c63] focus:outline-none focus:border-[#38BDF8] text-[#F0F9FF] placeholder-[#94A3B8] rounded-xl px-3.5 py-2 text-xs font-semibold sm:w-64"
            />
            <select
              aria-label="Sort appointments"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className="bg-[#0F172A] border border-[#243c63] focus:outline-none focus:border-[#38BDF8] text-[#F0F9FF] rounded-xl px-3.5 py-2 text-xs font-bold"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </div>
        </div>

        <div className="space-y-4">{renderBookingsList()}</div>

        {renderInvoiceModal()}
        {renderViewRatingModal()}

        {isRateOpen && selectedBooking && (
          <div className="fixed inset-0 z-50 bg-[#080d1a]/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-[#142037] border border-[#243c63] text-[#F0F9FF] rounded-3xl max-w-lg w-full p-6 md:p-7 shadow-2xl space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-2xl font-black">Rate your visit</h3>
                <button
                  type="button"
                  onClick={() => setIsRateOpen(false)}
                  className="px-3.5 py-1.5 rounded-xl bg-[#1e2f4d] border border-[#243c63] text-[#F0F9FF] hover:border-[#38BDF8] text-xs font-bold cursor-pointer"
                >
                  Close
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-[#0F172A] border border-[#243c63] space-y-1">
                <h4 className="text-sm font-extrabold text-[#F0F9FF]">
                  {selectedBooking.center?.name}
                </h4>
                <p className="text-xs text-[#94A3B8]">
                  {selectedBooking.branch?.name
                    ? `${selectedBooking.branch.name}. `
                    : ""}
                  {formatServicesText(selectedBooking.services)} for{" "}
                  {selectedBooking.vehicle?.name}
                  {selectedBooking.vehicle?.plate
                    ? ` (${selectedBooking.vehicle.plate})`
                    : ""}
                  .
                </p>
                <p className="text-xs text-[#94A3B8]">
                  {formatBookingDateTime(
                    selectedBooking.appointmentDate,
                    selectedBooking.timeSlot,
                  )}
                  {selectedBooking.referenceNumber
                    ? `, ref ${selectedBooking.referenceNumber}`
                    : ""}
                </p>
              </div>

              <form
                onSubmit={handleRateSubmit}
                noValidate
                className="space-y-4"
              >
                <div>
                  <span
                    id="rating-group-label"
                    className="block text-xs font-bold text-[#94A3B8] mb-2"
                  >
                    How was the service?
                  </span>
                  <div
                    role="group"
                    aria-labelledby="rating-group-label"
                    className="flex items-center gap-2.5"
                  >
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        aria-label={`Rate ${star} star${star === 1 ? "" : "s"}`}
                        onClick={() => {
                          setRatingValue(star);
                          if (errors.rating) {
                            setErrors((prev) => ({ ...prev, rating: "" }));
                          }
                        }}
                        className={`w-11 h-11 rounded-xl bg-[#0F172A] border ${
                          errors.rating ? "border-red-500" : "border-[#243c63]"
                        } hover:border-[#38BDF8] flex items-center justify-center text-2xl transition-transform hover:scale-105 cursor-pointer`}
                      >
                        <span
                          className={
                            star <= ratingValue
                              ? "text-yellow-400"
                              : "text-[#94A3B8]/50"
                          }
                        >
                          {star <= ratingValue ? "★" : "☆"}
                        </span>
                      </button>
                    ))}
                    {ratingValue > 0 && (
                      <span className="text-sm font-extrabold text-[#F0F9FF] ml-2">
                        {ratingLabels[ratingValue]}
                      </span>
                    )}
                  </div>
                  {errors.rating && (
                    <p className="text-xs font-semibold text-red-400 mt-1.5">
                      {errors.rating}
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex justify-between text-xs font-bold text-[#94A3B8] mb-1.5">
                    <label htmlFor="review-text">Your review (optional)</label>
                    <span>{reviewText.length}/1000</span>
                  </div>
                  <textarea
                    id="review-text"
                    value={reviewText}
                    onChange={(e) => {
                      setReviewText(e.target.value);
                      if (errors.review) {
                        setErrors((prev) => ({ ...prev, review: "" }));
                      }
                    }}
                    placeholder="Share how the service went..."
                    className={`w-full bg-[#0F172A] border ${
                      errors.review ? "border-red-500" : "border-[#243c63]"
                    } focus:outline-none focus:border-[#38BDF8] text-[#F0F9FF] rounded-xl p-3.5 text-sm h-28 resize-none`}
                  />
                  {errors.review && (
                    <p className="text-xs font-semibold text-red-400 mt-1.5">
                      {errors.review}
                    </p>
                  )}
                </div>

                {apiError && (
                  <p className="text-xs font-semibold text-red-400">
                    {apiError}
                  </p>
                )}

                <p className="text-xs text-[#94A3B8]">
                  Your name and review are shown on the center page. One review
                  per visit. You can edit or delete it later from My reviews.
                </p>

                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsRateOpen(false)}
                    className="px-4 py-2.5 rounded-xl bg-[#1e2f4d] border border-[#243c63] text-[#94A3B8] hover:text-white text-sm font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#38BDF8] to-[#1D4ED8] text-white text-sm font-extrabold shadow-lg shadow-blue-700/30 hover:brightness-110 disabled:opacity-50 cursor-pointer"
                  >
                    {submittingReview ? "Submitting..." : "Submit review"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Appointment;
