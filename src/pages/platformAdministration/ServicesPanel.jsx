import { useEffect, useState } from "react";
import { Button, Spinner } from "@heroui/react";
import { Magnifier, Plus, Wrench } from "@gravity-ui/icons";
import AdminPanel from "./AdminPanel";
import ServiceItem from "./ServiceItem";
import ServiceFormModal from "./ServiceFormModal";
import { useAuth } from "../../context/Authentication/useAuth";
import {
  createService,
  deleteService,
  fetchServices,
  setServiceStatus,
  updateService,
} from "./adminApi";

// Service catalog section of the admin dashboard.
// Owns its own data (GET /api/services) and talks to the API through adminApi.js.
function ServicesPanel() {
  const { token } = useAuth();
  const [services, setServices] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [confirmingId, setConfirmingId] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (!token) return;
    let ignore = false;
    fetchServices(token, { search: query })
      .then((data) => {
        if (ignore) return;
        setServices(data.services);
        setTotal(data.total);
        setError("");
      })
      .catch((requestError) => {
        if (ignore) return;
        setError(requestError.message || "Could not load services.");
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [token, query, reloadKey]);

  const reload = () => {
    setLoading(true);
    setReloadKey((key) => key + 1);
  };

  const handleSearch = (event) => {
    event.preventDefault();
    setNotice("");
    setLoading(true);
    setQuery(search.trim());
  };

  const openCreate = () => {
    setEditing(null);
    setFormError("");
    setFormOpen(true);
  };

  const openEdit = (serviceId) => {
    const service = services.find((item) => item.id === serviceId);
    if (!service) return;
    setEditing(service);
    setFormError("");
    setFormOpen(true);
  };

  const closeForm = () => {
    if (saving) return;
    setFormOpen(false);
    setEditing(null);
    setFormError("");
  };

  const handleSubmit = async (values) => {
    setSaving(true);
    setFormError("");
    try {
      if (editing) {
        await updateService(token, editing.id, values);
        setNotice(`“${values.name.trim()}” updated.`);
      } else {
        await createService(token, values);
        setNotice(`“${values.name.trim()}” added to the catalog.`);
      }
      setFormOpen(false);
      setEditing(null);
      reload();
    } catch (requestError) {
      setFormError(requestError.message || "Could not save the service.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (service) => {
    setBusyId(service.id);
    setNotice("");
    try {
      const updated = await setServiceStatus(token, service.id, !service.isActive);
      setServices((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      setNotice(`“${updated.name}” is now ${updated.isActive ? "active" : "inactive"}.`);
    } catch (requestError) {
      setNotice(requestError.message || "Could not update the service status.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (serviceId, confirmed = false) => {
    if (!confirmed) {
      setConfirmingId(serviceId);
      return;
    }

    setBusyId(serviceId);
    setNotice("");
    try {
      const result = await deleteService(token, serviceId);
      setConfirmingId(null);
      setNotice(
        result.deletedReports
          ? `Service deleted with ${result.deletedReports} incident report(s).`
          : "Service deleted.",
      );
      reload();
    } catch (requestError) {
      setNotice(requestError.message || "Could not delete the service.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminPanel title="Service Catalog" icon={<Wrench width={16} height={16} />}>
      <div className="mb-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
        <form onSubmit={handleSearch} className="flex min-w-0 items-center gap-2">
          <label htmlFor="service-search" className="sr-only">
            Search services
          </label>
          <input
            id="service-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name, description or category"
            className="min-w-0 flex-1 rounded-lg border border-[#D7E2F0] dark:border-[#223457] bg-white dark:bg-[#0b1426] px-3 py-2 text-sm text-[#0F2744] dark:text-slate-100 outline-none placeholder:text-slate-500 focus:border-[#0B6BCB] dark:focus:border-sky-400"
          />
          <Button size="sm" variant="tertiary" type="submit" className="shrink-0">
            <Magnifier width={14} height={14} aria-hidden="true" /> Search
          </Button>
        </form>
        <Button size="sm" variant="primary" onPress={openCreate} className="w-full justify-center sm:w-auto">
          <Plus width={14} height={14} aria-hidden="true" /> Add service
        </Button>
      </div>

      {notice && (
        <output className="mb-3 block text-sm text-[#5C748E] dark:text-slate-400">
          {notice}
        </output>
      )}

      {loading && (
        <output className="flex items-center gap-2 text-sm text-[#5C748E] dark:text-slate-400">
          <Spinner size="sm" /> Loading services…
        </output>
      )}

      {!loading && error && (
        <div className="flex flex-wrap items-center gap-3 text-sm text-red-600 dark:text-red-400" role="alert">
          {error}
          <Button size="sm" variant="tertiary" onPress={reload}>
            Retry
          </Button>
        </div>
      )}

      {!loading && !error && services.length === 0 && (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-[#D7E2F0] dark:border-[#223457] px-4 py-8 text-center">
          <p className="text-sm font-semibold text-[#1F3A5F] dark:text-slate-300">
            {query ? `No services match “${query}”` : "No services yet"}
          </p>
          <p className="max-w-[320px] text-xs text-[#5C748E] dark:text-slate-400">
            {query
              ? "Try a shorter word, or clear the search to see the whole catalog."
              : "Services you add here appear in the public catalog for customers to book."}
          </p>
          {!query && (
            <Button size="sm" variant="primary" onPress={openCreate} className="mt-1">
              <Plus width={14} height={14} aria-hidden="true" /> Add the first service
            </Button>
          )}
        </div>
      )}

      {!loading && !error && services.length > 0 && (
        <>
          <ul className="grid gap-2.5">
            {services.map((service) => (
              <ServiceItem
                key={service.id}
                service={service}
                busy={busyId === service.id}
                confirming={confirmingId === service.id}
                onEdit={openEdit}
                onToggle={handleToggle}
                onDelete={handleDelete}
                onCancelDelete={() => setConfirmingId(null)}
              />
            ))}
          </ul>
          <p className="mt-3 text-xs text-[#7C93AC] dark:text-slate-500 tabular-nums">
            Showing {services.length} of {total} services.
          </p>
        </>
      )}

      {formOpen && (
        <ServiceFormModal
          initial={editing}
          saving={saving}
          error={formError}
          onClose={closeForm}
          onSubmit={handleSubmit}
        />
      )}
    </AdminPanel>
  );
}

export default ServicesPanel;
