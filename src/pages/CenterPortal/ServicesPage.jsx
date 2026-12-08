import { useEffect, useRef, useState } from "react";
import {
  createBranch as createBranchRequest,
  getBranches,
  updateBranch as updateBranchRequest,
} from "./serviceCenterApi";
import AddBranchModal from "./components/center/services/AddBranchModal";
import BranchEditor from "./components/center/services/BranchEditor";
import BranchList from "./components/center/services/BranchList";
import CenterAuthState from "./components/CenterAuthState";
import OperationsSummary from "./components/center/services/OperationsSummary";
import useServiceCenterSession from "./useServiceCenterSession";

const branchFields = [
  "name",
  "address",
  "manager",
  "phone",
  "bays",
  "limit",
  "open",
  "close",
  "days",
  "active",
];

function mapBranch(branch) {
  return { ...branch, id: branch._id };
}

function toBranchPayload(branch) {
  return Object.fromEntries(
    branchFields.map((field) => [field, branch[field]]),
  );
}

const ServicesPage = () => {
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
  const [branches, setBranches] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [branchName, setBranchName] = useState("");
  const [saved, setSaved] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [loadedFor, setLoadedFor] = useState(null);
  const isLoading = Boolean(
    session &&
      (loadedFor?.session !== session || loadedFor?.reloadKey !== reloadKey),
  );
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    logoutRef.current = logout;
  }, [logout]);

  useEffect(() => {
    if (!session) return undefined;

    let ignore = false;

    getBranches(session.token, session.centerId)
      .then((result) => {
        if (ignore) return;
        setError("");
        const loadedBranches = result.branches.map(mapBranch);
        setBranches(loadedBranches);
        setSelectedId((current) =>
          loadedBranches.some((branch) => branch.id === current)
            ? current
            : (loadedBranches[0]?.id ?? null),
        );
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

  const selected =
    branches.find((branch) => branch.id === selectedId) ?? branches[0] ?? null;

  const updateBranch = (key, value) => {
    if (!selected) return;
    setBranches((current) =>
      current.map((branch) =>
        branch.id === selected.id ? { ...branch, [key]: value } : branch,
      ),
    );
    setSaved(false);
  };

  const handleAddBranch = async (event) => {
    event.preventDefault();
    const name = branchName.trim();
    if (!name) return;

    setIsSaving(true);
    setError("");
    try {
      const result = await createBranchRequest(session.token, session.centerId, {
        name,
        address: "Add branch address",
        manager: "Branch manager",
        phone: "+20",
        bays: 4,
        limit: 12,
        open: "09:00",
        close: "21:00",
        days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
        active: true,
      });
      const branch = mapBranch(result.branch);
      setBranches((current) => [...current, branch]);
      setSelectedId(branch.id);
      setBranchName("");
      setShowAdd(false);
      setSaved(true);
    } catch (requestError) {
      if (requestError.status === 401) logoutRef.current();
      setError(requestError.message);
    } finally {
      setIsSaving(false);
    }
  };

  const resetChanges = async () => {
    setError("");
    setSaved(false);
    setReloadKey((key) => key + 1);
  };

  const saveChanges = async () => {
    if (!branches.length) return;
    setIsSaving(true);
    setError("");
    try {
      const updatedBranches = [];
      for (const branch of branches) {
        const result = await updateBranchRequest(
          session.token,
          session.centerId,
          branch.id,
          toBranchPayload(branch),
        );
        updatedBranches.push(mapBranch(result.branch));
      }
      setBranches(updatedBranches);
      setSaved(true);
    } catch (requestError) {
      if (requestError.status === 401) logoutRef.current();
      setError(`Could not save all branch changes: ${requestError.message}`);
      setSaved(false);
    } finally {
      setIsSaving(false);
    }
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
        Loading service center branches...
      </p>
    );
  }
  if (error && branches.length === 0) {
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
      <header className="mb-1">
        <p className="mb-2 text-sm font-bold text-(--cp-accent)">
          Service Center / Services
        </p>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-extrabold sm:text-3xl">
              Service Center Operations
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-7 text-(--cp-muted)">
              Manage branches, capacity, and working hours across your service
              network.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="cursor-pointer self-start rounded-xl bg-linear-to-br from-(--cp-accent) to-(--cp-blue) px-5 py-3 text-sm font-bold text-white shadow-lg transition hover:brightness-110 sm:self-auto"
          >
            + Add Branch
          </button>
        </div>
      </header>

      <nav
        aria-label="Service center sections"
        className="flex gap-2 overflow-x-auto rounded-2xl border border-(--cp-line) bg-(--cp-surface) p-1.5 sm:gap-3"
      >
        {[
          ["operations", "Branches & Operations"],
          ["capacity", "Capacity"],
          ["hours", "Working Hours"],
          ["center-settings", "Center Settings"],
        ].map(([target, label], index) => (
          <a
            key={target}
            href={`#${target}`}
            className={`whitespace-nowrap rounded-xl px-4 py-3 text-sm font-bold transition sm:px-5 ${
              index === 0
                ? "bg-(--cp-accent) text-white"
                : "text-(--cp-muted) hover:bg-(--cp-surface-2) hover:text-(--cp-text)"
            }`}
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

      <OperationsSummary branches={branches} />

      {selected ? (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(280px,340px)_minmax(0,1fr)]">
          <BranchList
            branches={branches}
            selectedId={selected.id}
            search={search}
            onSearchChange={setSearch}
            onSelect={(id) => {
              setSelectedId(id);
              setSaved(false);
            }}
            onAdd={() => setShowAdd(true)}
          />
          <div className="space-y-6">
            <BranchEditor branch={selected} onChange={updateBranch} />
            <div className="flex flex-col-reverse justify-between gap-3 pb-8 sm:flex-row sm:items-center">
              <p className="text-xs text-(--cp-muted)">
                Changes are saved to the service center database.
              </p>
              <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end sm:gap-3">
                <button
                  type="button"
                  onClick={resetChanges}
                  disabled={isSaving}
                  className="cursor-pointer rounded-xl px-3 py-3 text-xs font-bold text-(--cp-muted) hover:bg-(--cp-surface-2) disabled:opacity-60 sm:w-auto sm:px-4 sm:text-sm"
                >
                  Reset Changes
                </button>
                <button
                  type="button"
                  onClick={saveChanges}
                  disabled={isSaving}
                  className="cursor-pointer rounded-xl bg-linear-to-br from-(--cp-accent) to-(--cp-blue) px-3 py-3 text-xs font-bold text-white transition hover:brightness-110 disabled:opacity-60 sm:px-5 sm:text-sm"
                >
                  {isSaving ? "Saving..." : saved ? "Changes Saved" : "Save Changes"}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <p className="rounded-2xl border border-(--cp-line) bg-(--cp-surface) p-10 text-center text-(--cp-muted)">
          No branches are available.
        </p>
      )}

      {showAdd && (
        <AddBranchModal
          branchName={branchName}
          onNameChange={setBranchName}
          onClose={() => setShowAdd(false)}
          onSubmit={handleAddBranch}
        />
      )}
    </div>
  );
};

export default ServicesPage;
