import { useState } from "react";
import { Button } from "@heroui/react";
import { ArrowUpFromSquare, Xmark } from "@gravity-ui/icons";

const fieldClass =
  "w-full rounded-lg border border-[#D7E2F0] dark:border-[#223457] bg-white dark:bg-[#0b1426] px-3 py-2 text-sm text-[#0F2744] dark:text-slate-100 outline-none placeholder:text-slate-500 focus:border-[#0B6BCB] dark:focus:border-sky-400";

// Add / edit a service. No API calls here: the parent (ServicesPanel) saves.
// Props: initial (service or null), saving, error, onClose, onSubmit(values).
function ServiceFormModal({ initial, saving, error, onClose, onSubmit }) {
  const [values, setValues] = useState(() => ({
    name: initial?.name || "",
    description: initial?.description || "",
    category: initial?.category || "",
    price: initial ? String(initial.price) : "",
    isActive: initial ? initial.isActive : true,
  }));
  const [imageFile, setImageFile] = useState(null);
  const [preview, setPreview] = useState(initial?.image || "");
  const [removeImage, setRemoveImage] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  const setField = (key, value) => setValues((current) => ({ ...current, [key]: value }));

  const handleFile = (event) => {
    const file = event.target.files?.[0] || null;
    setImageFile(file);
    if (file) {
      setRemoveImage(false);
      setPreview(URL.createObjectURL(file));
    }
  };

  const handleRemoveImage = () => {
    setImageFile(null);
    setPreview("");
    setRemoveImage(true);
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    const nextErrors = {};
    if (!values.name.trim()) nextErrors.name = "Service name is required.";
    if (!values.description.trim()) nextErrors.description = "Description is required.";
    if (!values.category.trim()) nextErrors.category = "Category is required.";
    const price = Number(values.price);
    if (String(values.price).trim() === "" || !Number.isFinite(price)) {
      nextErrors.price = "Price must be a number.";
    } else if (price < 0) {
      nextErrors.price = "Price cannot be negative.";
    }
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    onSubmit({ ...values, price, imageFile, removeImage, image: preview });
  };

  let fileLabel = "No file chosen";
  if (imageFile) {
    fileLabel = imageFile.name;
  } else if (preview) {
    fileLabel = "Current image";
  }

  let submitLabel = "Add service";
  if (initial) submitLabel = "Save changes";
  if (saving) submitLabel = "Saving…";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close dialog"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default bg-[#0F2744]/50 dark:bg-black/70"
      />
      <form
        onSubmit={handleSubmit}
        aria-labelledby="service-form-title"
        className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#D7E2F0] dark:border-[#223457] bg-white dark:bg-[#10203d] p-5 text-[#0F2744] dark:text-slate-100 shadow-2xl sm:p-6"
      >
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h2 id="service-form-title" className="text-lg font-bold">
              {initial ? "Edit service" : "Add a service"}
            </h2>
            <p className="mt-1 text-sm text-[#5C748E] dark:text-slate-400">
              {initial ? "Change what you need and save." : "This appears in the public service list."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="cursor-pointer text-[#5C748E] dark:text-slate-400 transition hover:text-[#0F2744] dark:hover:text-slate-100"
          >
            <Xmark width={18} height={18} />
          </button>
        </div>

        {error && (
          <p className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300" role="alert">
            {error}
          </p>
        )}

        <div className="grid gap-4">
          <div>
            <label htmlFor="service-name" className="mb-1.5 block text-sm font-semibold">
              Name
            </label>
            <input
              id="service-name"
              value={values.name}
              onChange={(event) => setField("name", event.target.value)}
              className={fieldClass}
              placeholder="Oil and filter change"
              dir="auto"
            />
            {fieldErrors.name && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{fieldErrors.name}</p>}
          </div>

          <div>
            <label htmlFor="service-description" className="mb-1.5 block text-sm font-semibold">
              Description
            </label>
            <textarea
              id="service-description"
              rows={3}
              value={values.description}
              onChange={(event) => setField("description", event.target.value)}
              className={`${fieldClass} resize-none`}
              placeholder="What the service includes"
              dir="auto"
            />
            {fieldErrors.description && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{fieldErrors.description}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="service-category" className="mb-1.5 block text-sm font-semibold">
                Category
              </label>
              <input
                id="service-category"
                value={values.category}
                onChange={(event) => setField("category", event.target.value)}
                className={fieldClass}
                placeholder="maintenance"
                dir="ltr"
              />
              {fieldErrors.category && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">{fieldErrors.category}</p>
              )}
            </div>

            <div>
              <label htmlFor="service-price" className="mb-1.5 block text-sm font-semibold">
                Price (EGP)
              </label>
              <input
                id="service-price"
                type="number"
                min="0"
                step="1"
                value={values.price}
                onChange={(event) => setField("price", event.target.value)}
                className={fieldClass}
                placeholder="450"
              />
              {fieldErrors.price && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{fieldErrors.price}</p>}
            </div>
          </div>

          <div>
            <label htmlFor="service-image" className="mb-1.5 block text-sm font-semibold">
              Image
            </label>
            <div className="flex flex-wrap items-center gap-3">
              {preview ? (
                <img
                  src={preview}
                  alt="Service preview"
                  className="size-16 rounded-lg border border-[#D7E2F0] dark:border-[#223457] object-cover"
                />
              ) : (
                <span className="grid size-16 place-items-center rounded-lg border border-dashed border-[#D7E2F0] dark:border-[#223457] text-xs text-[#7C93AC] dark:text-slate-500">
                  No image
                </span>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <label
                    htmlFor="service-image"
                    className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#D7E2F0] dark:border-[#223457] bg-[#E8F0FA] dark:bg-[#1b3358] px-3 py-2 text-xs font-semibold text-[#0F2744] dark:text-slate-100 transition hover:border-[#0B6BCB]/40 dark:hover:border-sky-400/50 hover:bg-[#DCE9F8] dark:hover:bg-[#22385f] has-[:focus-visible]:border-sky-400"
                  >
                    <ArrowUpFromSquare width={14} height={14} aria-hidden="true" />
                    {preview ? "Change image" : "Choose image"}
                    <input
                      id="service-image"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFile}
                      className="sr-only"
                    />
                  </label>
                  <span className="min-w-0 truncate text-xs text-[#7C93AC] dark:text-slate-500" dir="ltr">
                    {fileLabel}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#7C93AC] dark:text-slate-500">JPG, PNG or WebP, up to 5MB.</p>
                {preview && (
                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    className="mt-1 cursor-pointer text-xs text-red-600 dark:text-red-400 hover:text-red-300"
                  >
                    Remove image
                  </button>
                )}
              </div>
            </div>
          </div>

          <label className="flex w-fit cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={values.isActive}
              onChange={(event) => setField("isActive", event.target.checked)}
              className="size-4 cursor-pointer accent-sky-500"
            />
            <span>Active (visible to customers)</span>
          </label>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <Button size="sm" variant="tertiary" isDisabled={saving} onPress={onClose}>
            Cancel
          </Button>
          <Button size="sm" variant="primary" type="submit" isDisabled={saving}>
            {submitLabel}
          </Button>
        </div>
      </form>
    </div>
  );
}

export default ServiceFormModal;
