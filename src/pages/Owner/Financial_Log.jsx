import { useState, useEffect, useCallback } from "react";
import { useAuth } from "../../context/Authentication/useAuth";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const inferBookingCategory = (services = []) => {
  const text = Array.isArray(services)
    ? services.map((s) => s.name || s).join(" ")
    : "";
  return /detail|wash|polish/i.test(text) ? "detailing" : "mechanical";
};

const formatBookingExpense = (booking) => {
  const centerName = booking.center?.name || "Service Center";
  const servicesText =
    Array.isArray(booking.services) && booking.services.length > 0
      ? booking.services.map((s) => s.name || s).join(", ")
      : "Service";
  const refText = booking.referenceNumber
    ? ` (Ref ${booking.referenceNumber})`
    : "";

  return {
    _id: `booking-${booking._id}`,
    bookingId: booking._id,
    referenceNumber: booking.referenceNumber || "",
    vehicle: booking.vehicle?._id || booking.vehicle || "",
    vehicleLabel: booking.vehicle?.name || "Vehicle",
    category: inferBookingCategory(booking.services),
    description: `${centerName}: ${servicesText}${refText}`,
    amount: Number(booking.finalAmountPaid ?? booking.estimatedTotal ?? 0),
    date: booking.completedAt || booking.appointmentDate,
  };
};

const Financial_Log = () => {
  const { token } = useAuth();
  const [vehicles, setVehicles] = useState([]);
  const [vehicleFilter, setVehicleFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [page, setPage] = useState(1);
  const limit = 5;

  const [expenses, setExpenses] = useState([]);
  const [summary, setSummary] = useState({ count: 0, totalAmount: 0 });
  const [totalPages, setTotalPages] = useState(1);
  const [monthlyStats, setMonthlyStats] = useState([]);
  const [categoryStats, setCategoryStats] = useState([]);

  const [loading, setLoading] = useState(true);
  const [isAddOpen, setIsAddOpen] = useState(false);

  const [vehicleId, setVehicleId] = useState("");
  const [category, setCategory] = useState("fuel");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const categoryBadgeStyles = {
    fuel: "bg-sky-400/15 text-[#38BDF8] border border-sky-400/35",
    mechanical: "bg-blue-500/15 text-blue-400 border border-blue-500/35",
    detailing: "bg-cyan-400/15 text-[#22D3EE] border border-cyan-400/35",
    insurance: "bg-indigo-500/15 text-indigo-400 border border-indigo-500/35",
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

  useEffect(() => {
    const fetchVehicles = async () => {
      try {
        const res = await fetch(`${API_BASE}/vehicles`, {
          headers: getAuthHeaders(),
        });
        if (res.ok) {
          const data = await res.json();
          const list = data.vehicles || data || [];
          setVehicles(list);
          if (list.length > 0) {
            setVehicleId(list[0]._id);
          }
        }
      } catch (err) {
        console.error(err);
      }
    };
    void fetchVehicles();
  }, [getAuthHeaders]);

  const buildQueryParams = useCallback(
    (includeCategory = true, pagination = null) => {
      const params = new URLSearchParams();
      if (vehicleFilter !== "All") params.append("vehicleId", vehicleFilter);
      if (includeCategory && categoryFilter !== "All") {
        params.append("category", categoryFilter.toLowerCase());
      }
      if (fromDate) params.append("from", fromDate);
      if (toDate) params.append("to", toDate);
      if (pagination) {
        params.append("page", pagination.page);
        params.append("limit", pagination.limit);
      }
      return params.toString();
    },
    [vehicleFilter, categoryFilter, fromDate, toDate],
  );

  const matchesActiveFilters = useCallback(
    (item, includeCategory = true) => {
      if (vehicleFilter !== "All" && String(item.vehicle) !== vehicleFilter) {
        return false;
      }
      if (
        includeCategory &&
        categoryFilter !== "All" &&
        item.category !== categoryFilter.toLowerCase()
      ) {
        return false;
      }
      const itemDate = new Date(item.date);
      if (fromDate && itemDate < new Date(fromDate)) {
        return false;
      }
      if (toDate && itemDate > new Date(`${toDate}T23:59:59.999Z`)) {
        return false;
      }
      return true;
    },
    [vehicleFilter, categoryFilter, fromDate, toDate],
  );

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      const headers = getAuthHeaders();
      const listQuery = buildQueryParams(true, { page: 1, limit: 100 });
      const statsQuery = buildQueryParams(true);
      const catQuery = buildQueryParams(false);

      const [expensesRes, statsRes, categoriesRes, bookingsRes] =
        await Promise.all([
          fetch(`${API_BASE}/expenses${listQuery ? `?${listQuery}` : ""}`, {
            headers,
          }),
          fetch(
            `${API_BASE}/expenses/statistics${statsQuery ? `?${statsQuery}` : ""}`,
            { headers },
          ),
          fetch(
            `${API_BASE}/expenses/categories-breakdown${catQuery ? `?${catQuery}` : ""}`,
            { headers },
          ),
          fetch(`${API_BASE}/bookings/my`, { headers }),
        ]);

      const expData = expensesRes.ok
        ? await expensesRes.json()
        : { expenses: [], summary: { count: 0, totalAmount: 0 } };
      const statsData = statsRes.ok ? await statsRes.json() : { monthly: [] };
      const catData = categoriesRes.ok
        ? await categoriesRes.json()
        : { categories: [] };
      const bookingsData = bookingsRes.ok
        ? await bookingsRes.json()
        : { bookings: [] };

      const savedExpenses = expData.expenses || [];
      const completedBookings = (bookingsData.bookings || [])
        .filter((b) => b.status === "completed")
        .map(formatBookingExpense)
        .filter((bExp) => {
          if (bExp.amount < 1) return false;
          if (
            bExp.referenceNumber &&
            savedExpenses.some((exp) =>
              exp.description?.includes(bExp.referenceNumber),
            )
          ) {
            return false;
          }
          return true;
        });

      const filteredBookingExpenses = completedBookings.filter((item) =>
        matchesActiveFilters(item, true),
      );

      const combinedExpenses = [
        ...savedExpenses,
        ...filteredBookingExpenses,
      ].sort((a, b) => new Date(b.date) - new Date(a.date));

      const extraAmount = filteredBookingExpenses.reduce(
        (sum, item) => sum + item.amount,
        0,
      );
      const totalCount =
        (expData.summary?.count || savedExpenses.length) +
        filteredBookingExpenses.length;
      const totalSpent = (expData.summary?.totalAmount || 0) + extraAmount;

      setSummary({ count: totalCount, totalAmount: totalSpent });
      setTotalPages(Math.max(1, Math.ceil(totalCount / limit)));
      setExpenses(combinedExpenses.slice((page - 1) * limit, page * limit));

      // Merge unlogged completed bookings into monthly stats
      const monthlyMap = new Map();
      for (const m of statsData.monthly || []) {
        monthlyMap.set(m.month, { ...m });
      }
      for (const item of filteredBookingExpenses) {
        const d = new Date(item.date);
        if (!Number.isNaN(d.getTime())) {
          const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
          const existing = monthlyMap.get(monthKey) || {
            month: monthKey,
            total: 0,
            count: 0,
          };
          existing.total += item.amount;
          existing.count += 1;
          monthlyMap.set(monthKey, existing);
        }
      }
      const mergedMonthly = Array.from(monthlyMap.values())
        .sort((a, b) => a.month.localeCompare(b.month))
        .slice(-6);
      setMonthlyStats(mergedMonthly);

      // Merge unlogged completed bookings into category stats (ignoring category tab filter)
      const catBookingExpenses = completedBookings.filter((item) =>
        matchesActiveFilters(item, false),
      );
      const catMap = new Map();
      for (const c of catData.categories || []) {
        catMap.set(c.category, { ...c });
      }
      for (const item of catBookingExpenses) {
        const existing = catMap.get(item.category) || {
          category: item.category,
          total: 0,
          count: 0,
          percentage: 0,
        };
        existing.total += item.amount;
        existing.count += 1;
        catMap.set(item.category, existing);
      }
      const allCatRows = Array.from(catMap.values());
      const grandCatTotal = allCatRows.reduce((sum, c) => sum + c.total, 0);
      setCategoryStats(
        allCatRows.map((c) => ({
          ...c,
          percentage:
            grandCatTotal > 0 ? Math.round((c.total / grandCatTotal) * 100) : 0,
        })),
      );
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [buildQueryParams, getAuthHeaders, matchesActiveFilters, page, limit]);

  useEffect(() => {
    void fetchDashboardData();
  }, [fetchDashboardData]);

  const openAddModal = () => {
    setErrors({});
    setApiError("");
    setAmount("");
    setDescription("");
    setIsAddOpen(true);
  };

  const validateForm = () => {
    const newErrors = {};

    if (!vehicleId) {
      newErrors.vehicleId = "Please select a vehicle.";
    }
    if (!date) {
      newErrors.date = "A valid date is required.";
    }
    if (amount === "" || Number.isNaN(Number(amount)) || Number(amount) < 1) {
      newErrors.amount = "Value must be greater than or equal to 1 EGP.";
    }
    if (!description.trim()) {
      newErrors.description = "Description is required.";
    } else if (description.trim().length > 200) {
      newErrors.description = "Description cannot exceed 200 characters.";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    setApiError("");

    if (!validateForm()) return;

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/expenses`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          vehicleId,
          category,
          amount: Number(amount),
          date,
          description: description.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Could not record the expense.");
      }

      setIsAddOpen(false);
      setPage(1);
      await fetchDashboardData();
    } catch (err) {
      setApiError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const formatShortDate = (isoString) => {
    const d = new Date(isoString);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  const formatMonthLabel = (yyyyMm) => {
    const [year, month] = yyyyMm.split("-");
    const d = new Date(Number(year), Number(month) - 1, 1);
    return d.toLocaleDateString("en-US", { month: "short" });
  };

  const capitalize = (str) => str.charAt(0).toUpperCase() + str.slice(1);

  const maxMonthlyTotal = Math.max(...monthlyStats.map((m) => m.total), 1);

  const normalizedCategoryStats = [
    "mechanical",
    "fuel",
    "detailing",
    "insurance",
  ]
    .map((catKey) => {
      const found = categoryStats.find((c) => c.category === catKey);
      return {
        category: catKey,
        total: found ? found.total : 0,
        percentage: found ? found.percentage : 0,
      };
    })
    .sort((a, b) => b.total - a.total);

  const startEntry = summary.count === 0 ? 0 : (page - 1) * limit + 1;
  const endEntry = Math.min(page * limit, summary.count);

  const renderExpenseRows = () => {
    if (loading) {
      return (
        <tr>
          <td colSpan={5} className="py-10 text-center text-[#94A3B8]">
            Loading expense ledger...
          </td>
        </tr>
      );
    }

    if (expenses.length === 0) {
      return (
        <tr>
          <td colSpan={5} className="py-10 text-center text-[#94A3B8]">
            No expenses found matching your filters.
          </td>
        </tr>
      );
    }

    return expenses.map((expense) => (
      <tr key={expense._id} className="hover:bg-[#1e2f4d]/50 transition-colors">
        <td className="py-4 px-6 text-[#94A3B8] font-semibold whitespace-nowrap">
          {formatShortDate(expense.date)}
        </td>
        <td className="py-4 px-6 text-[#F0F9FF] font-bold">
          {expense.description}
        </td>
        <td className="py-4 px-6 text-[#94A3B8] font-semibold whitespace-nowrap">
          {expense.vehicleLabel}
        </td>
        <td className="py-4 px-6 whitespace-nowrap">
          <span
            className={`inline-flex items-center px-3 py-0.5 rounded-full text-xs font-extrabold ${
              categoryBadgeStyles[expense.category] ||
              "bg-[#1e2f4d] text-[#94A3B8] border border-[#243c63]"
            }`}
          >
            {capitalize(expense.category)}
          </span>
        </td>
        <td className="py-4 px-6 text-right font-extrabold text-[#F0F9FF] whitespace-nowrap">
          {Number(expense.amount).toLocaleString()} EGP
        </td>
      </tr>
    ));
  };

  return (
    <div className="min-h-screen bg-[#0F172A] text-[#F0F9FF] py-10 px-4 md:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl md:text-3xl font-black tracking-tight text-[#F0F9FF]">
              Financial log
            </h2>
            <p className="text-sm font-medium text-[#94A3B8] mt-1">
              Total spent:{" "}
              <strong className="text-[#22D3EE]">
                {Number(summary.totalAmount || 0).toLocaleString()} EGP
              </strong>
              . Saved entries and completed appointments are locked and cannot
              be edited.
            </p>
          </div>

          <button
            type="button"
            onClick={openAddModal}
            className="self-start sm:self-auto inline-flex items-center justify-center bg-gradient-to-r from-[#38BDF8] to-[#1D4ED8] text-white font-extrabold px-5 py-2.5 rounded-xl text-sm shadow-lg shadow-blue-700/30 hover:brightness-110 transition-all cursor-pointer"
          >
            Add expense
          </button>
        </div>

        <div className="bg-[#142037] border border-[#243c63] rounded-2xl p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by vehicle"
              value={vehicleFilter}
              onChange={(e) => {
                setVehicleFilter(e.target.value);
                setPage(1);
              }}
              className="bg-[#0F172A] text-[#F0F9FF] border border-[#243c63] rounded-xl px-4 py-2 text-xs md:text-sm font-semibold focus:outline-none focus:border-[#38BDF8]"
            >
              <option value="All">All vehicles</option>
              {vehicles.map((v) => (
                <option key={v._id} value={v._id}>
                  {v.name} {v.plate ? `(${v.plate})` : ""}
                </option>
              ))}
            </select>

            {["All", "Fuel", "Mechanical", "Detailing", "Insurance"].map(
              (tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setCategoryFilter(tab);
                    setPage(1);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs md:text-sm font-extrabold transition-all whitespace-nowrap border cursor-pointer ${
                    categoryFilter === tab
                      ? "bg-gradient-to-r from-[#2879f5] to-[#29b6f6] text-white border-[#7dd3fc] shadow-md shadow-sky-500/25"
                      : "bg-[#0F172A]/60 text-[#94A3B8] border-[#243c63] hover:text-[#F0F9FF] hover:border-[#38BDF8]"
                  }`}
                >
                  {tab}
                </button>
              ),
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label
                htmlFor="filter-from-date"
                className="text-xs font-bold text-[#94A3B8]"
              >
                From
              </label>
              <input
                id="filter-from-date"
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setPage(1);
                }}
                className="bg-[#0F172A] border border-[#243c63] focus:outline-none focus:border-[#38BDF8] text-[#F0F9FF] rounded-xl px-3 py-1.5 text-xs md:text-sm font-semibold [color-scheme:dark]"
              />
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="filter-to-date"
                className="text-xs font-bold text-[#94A3B8]"
              >
                To
              </label>
              <input
                id="filter-to-date"
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setPage(1);
                }}
                className="bg-[#0F172A] border border-[#243c63] focus:outline-none focus:border-[#38BDF8] text-[#F0F9FF] rounded-xl px-3 py-1.5 text-xs md:text-sm font-semibold [color-scheme:dark]"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-[#142037] border border-[#243c63] rounded-2xl p-6 flex flex-col justify-between">
            <h3 className="text-base font-extrabold text-[#F0F9FF] mb-6">
              Spending by month
            </h3>

            {monthlyStats.length === 0 ? (
              <div className="h-44 flex items-center justify-center text-sm text-[#94A3B8]">
                No monthly spending data for the selected filters.
              </div>
            ) : (
              <div className="h-44 flex items-end justify-between gap-3 pt-6">
                {monthlyStats.map((item, idx) => {
                  const isLatest = idx === monthlyStats.length - 1;
                  const heightPercent = Math.max(
                    15,
                    Math.round((item.total / maxMonthlyTotal) * 100),
                  );
                  return (
                    <div
                      key={item.month}
                      className="flex-1 flex flex-col items-center h-full justify-end"
                    >
                      <span
                        className={`text-xs mb-2 font-bold ${
                          isLatest ? "text-[#38BDF8]" : "text-[#94A3B8]"
                        }`}
                      >
                        {item.total.toLocaleString()}
                      </span>
                      <div
                        style={{ height: `${heightPercent}%` }}
                        className={`w-full max-w-[54px] rounded-t-lg transition-all duration-300 ${
                          isLatest
                            ? "bg-gradient-to-t from-[#1D4ED8] to-[#38BDF8] shadow-lg shadow-sky-500/25"
                            : "bg-[#1e2f4d] border-t border-x border-[#243c63]"
                        }`}
                      />
                      <span
                        className={`text-xs mt-2.5 font-bold ${
                          isLatest ? "text-[#F0F9FF]" : "text-[#94A3B8]"
                        }`}
                      >
                        {formatMonthLabel(item.month)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-[#142037] border border-[#243c63] rounded-2xl p-6">
            <h3 className="text-base font-extrabold text-[#F0F9FF] mb-5">
              Spending by category
            </h3>

            <div className="space-y-4">
              {normalizedCategoryStats.map((cat) => (
                <div key={cat.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-[#94A3B8]">
                      {capitalize(cat.category)}
                    </span>
                    <span className="text-[#F0F9FF]">
                      {Number(cat.total).toLocaleString()} EGP, {cat.percentage}
                      %
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[#0F172A] border border-[#243c63] rounded-full overflow-hidden">
                    <div
                      style={{ width: `${cat.percentage}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-[#2879f5] to-[#38BDF8] transition-all duration-500"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-[#142037] border border-[#243c63] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#243c63] text-xs font-bold text-[#94A3B8]">
                  <th className="py-4 px-6">Date</th>
                  <th className="py-4 px-6">Description</th>
                  <th className="py-4 px-6">Vehicle</th>
                  <th className="py-4 px-6">Category</th>
                  <th className="py-4 px-6 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#243c63]/60 text-sm">
                {renderExpenseRows()}
              </tbody>
            </table>
          </div>

          <div className="px-6 py-4 border-t border-[#243c63] flex items-center justify-between">
            <span className="text-xs font-semibold text-[#94A3B8]">
              Showing {startEntry} to {endEntry} of {summary.count} entries
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="px-4 py-2 rounded-xl bg-[#1e2f4d] hover:border-[#38BDF8] border border-[#243c63] text-[#F0F9FF] text-xs font-bold transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="px-4 py-2 rounded-xl bg-[#1e2f4d] hover:border-[#38BDF8] border border-[#243c63] text-[#F0F9FF] text-xs font-bold transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </div>

        {isAddOpen && (
          <div className="fixed inset-0 z-50 bg-[#080d1a]/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-[#142037] border border-[#243c63] text-[#F0F9FF] rounded-3xl max-w-lg w-full p-6 md:p-7 shadow-2xl space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-2xl font-black">Add expense</h3>
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="px-3.5 py-1.5 rounded-xl bg-[#1e2f4d] border border-[#243c63] text-[#F0F9FF] hover:border-[#38BDF8] text-xs font-bold cursor-pointer"
                >
                  Close
                </button>
              </div>

              <form onSubmit={handleAddSubmit} noValidate className="space-y-4">
                <div>
                  <label
                    htmlFor="expense-vehicle"
                    className="block text-xs font-bold text-[#94A3B8] mb-1.5"
                  >
                    Vehicle
                  </label>
                  <select
                    id="expense-vehicle"
                    value={vehicleId}
                    onChange={(e) => {
                      setVehicleId(e.target.value);
                      if (errors.vehicleId) {
                        setErrors((prev) => ({ ...prev, vehicleId: "" }));
                      }
                    }}
                    className={`w-full bg-[#0F172A] border ${
                      errors.vehicleId ? "border-red-500" : "border-[#243c63]"
                    } focus:outline-none focus:border-[#38BDF8] text-[#F0F9FF] rounded-xl px-3.5 py-2.5 text-sm font-semibold`}
                  >
                    <option value="" disabled>
                      Select a vehicle
                    </option>
                    {vehicles
                      .filter((v) => v.isActive !== false)
                      .map((v) => (
                        <option key={v._id} value={v._id}>
                          {v.name} {v.plate ? `(${v.plate})` : ""}
                        </option>
                      ))}
                  </select>
                  {errors.vehicleId && (
                    <p className="text-xs font-semibold text-red-400 mt-1.5">
                      {errors.vehicleId}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="expense-category"
                      className="block text-xs font-bold text-[#94A3B8] mb-1.5"
                    >
                      Category
                    </label>
                    <select
                      id="expense-category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full bg-[#0F172A] border border-[#243c63] focus:outline-none focus:border-[#38BDF8] text-[#F0F9FF] rounded-xl px-3.5 py-2.5 text-sm font-semibold"
                    >
                      <option value="fuel">Fuel</option>
                      <option value="mechanical">Mechanical</option>
                      <option value="detailing">Detailing</option>
                      <option value="insurance">Insurance</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="expense-date"
                      className="block text-xs font-bold text-[#94A3B8] mb-1.5"
                    >
                      Date
                    </label>
                    <input
                      id="expense-date"
                      type="date"
                      value={date}
                      onChange={(e) => {
                        setDate(e.target.value);
                        if (errors.date) {
                          setErrors((prev) => ({ ...prev, date: "" }));
                        }
                      }}
                      className={`w-full bg-[#0F172A] border ${
                        errors.date ? "border-red-500" : "border-[#243c63]"
                      } focus:outline-none focus:border-[#38BDF8] text-[#F0F9FF] rounded-xl px-3.5 py-2.5 text-sm font-semibold [color-scheme:dark]`}
                    />
                    {errors.date && (
                      <p className="text-xs font-semibold text-red-400 mt-1.5">
                        {errors.date}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="expense-amount"
                    className="block text-xs font-bold text-[#94A3B8] mb-1.5"
                  >
                    Amount (EGP)
                  </label>
                  <input
                    id="expense-amount"
                    type="number"
                    placeholder="e.g. 420"
                    value={amount}
                    onChange={(e) => {
                      setAmount(e.target.value);
                      if (errors.amount) {
                        setErrors((prev) => ({ ...prev, amount: "" }));
                      }
                    }}
                    className={`w-full bg-[#0F172A] border ${
                      errors.amount ? "border-red-500" : "border-[#243c63]"
                    } focus:outline-none focus:border-[#38BDF8] text-[#F0F9FF] rounded-xl px-3.5 py-2.5 text-sm font-semibold`}
                  />
                  {errors.amount && (
                    <p className="text-xs font-semibold text-red-400 mt-1.5">
                      {errors.amount}
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex justify-between text-xs font-bold text-[#94A3B8] mb-1.5">
                    <label htmlFor="expense-description">Description</label>
                    <span>{description.length}/200</span>
                  </div>
                  <textarea
                    id="expense-description"
                    rows={3}
                    placeholder="e.g. Fuel, 40 L or Oil and filter change"
                    value={description}
                    onChange={(e) => {
                      setDescription(e.target.value);
                      if (errors.description) {
                        setErrors((prev) => ({ ...prev, description: "" }));
                      }
                    }}
                    className={`w-full bg-[#0F172A] border ${
                      errors.description ? "border-red-500" : "border-[#243c63]"
                    } focus:outline-none focus:border-[#38BDF8] text-[#F0F9FF] rounded-xl p-3.5 text-sm resize-none`}
                  />
                  {errors.description && (
                    <p className="text-xs font-semibold text-red-400 mt-1.5">
                      {errors.description}
                    </p>
                  )}
                </div>

                {apiError && (
                  <p className="text-xs font-semibold text-red-400">
                    {apiError}
                  </p>
                )}

                <p className="text-xs text-[#94A3B8]">
                  Once saved, this entry is permanently locked in your ledger
                  and cannot be edited or deleted.
                </p>

                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsAddOpen(false)}
                    className="px-4 py-2.5 rounded-xl bg-[#1e2f4d] border border-[#243c63] text-[#94A3B8] hover:text-white text-sm font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#38BDF8] to-[#1D4ED8] text-white text-sm font-extrabold shadow-lg shadow-blue-700/30 hover:brightness-110 disabled:opacity-50 cursor-pointer"
                  >
                    {submitting ? "Saving..." : "Save expense"}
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

export default Financial_Log;
