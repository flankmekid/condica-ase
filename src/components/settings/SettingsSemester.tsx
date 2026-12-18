"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CalendarRange, Pencil, Plus, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { DateInput } from "@/components/DateInput";
import { useGroup } from "@/components/GroupProvider";
import { useI18n } from "@/components/LanguageProvider";
import { Modal } from "@/components/Modal";
import { OverlayCancelButton } from "@/components/OverlayContext";
import { useOnline } from "@/components/OfflineProvider";
import { SettingsSection } from "@/components/settings/SettingsSection";
import { useToast } from "@/components/ToastProvider";
import { buttonClass, cn, FormError, Spinner } from "@/components/ui";
import { getErrorMessage } from "@/lib/errors";
import { loadAllSemesters, loadSemesterBreaks } from "@/lib/queries";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { formatDateShort } from "@/lib/time";
import type { SemesterBreakRow, SemesterRow } from "@/types/db";
import { semesterActiveSchema, semesterBreakFormSchema, semesterFormSchema } from "@/lib/validation";

function SemesterFormModal({
  groupId,
  semester,
  hasActive,
  onClose,
  onSaved
}: {
  groupId: string;
  semester: SemesterRow | null;
  hasActive: boolean;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}) {
  const [name, setName] = useState(semester?.name ?? "");
  const [startDate, setStartDate] = useState(semester?.start_date ?? "");
  const [endDate, setEndDate] = useState(semester?.end_date ?? "");
  const [examSessionStart, setExamSessionStart] = useState(semester?.exam_session_start ?? "");
  const [examSessionEnd, setExamSessionEnd] = useState(semester?.exam_session_end ?? "");
  const [parity, setParity] = useState<"odd" | "even">(semester?.first_week_parity ?? "odd");
  const [makeActive, setMakeActive] = useState(semester ? semester.is_active : !hasActive);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const online = useOnline();
  const { notify } = useToast();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const parsed = semesterFormSchema.safeParse({
      name,
      start_date: startDate,
      end_date: endDate,
      exam_session_start: examSessionStart,
      exam_session_end: examSessionEnd,
      first_week_parity: parity,
      is_active: semester ? semester.is_active : makeActive
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Check the semester details.");
      return;
    }
    setSaving(true);
    try {
      const supabase = getSupabaseBrowserClient();
      if (semester) {
        const { error } = await supabase
          .from("semesters")
          .update({
            name: parsed.data.name,
            start_date: parsed.data.start_date,
            end_date: parsed.data.end_date,
            exam_session_start: parsed.data.exam_session_start,
            exam_session_end: parsed.data.exam_session_end,
            first_week_parity: parsed.data.first_week_parity
          })
          .eq("id", semester.id);
        if (error) {
          throw new Error(error.message);
        }
        notify(`${parsed.data.name} updated.`);
      } else {
        let previousActiveId: string | null = null;
        if (parsed.data.is_active) {
          const { data: previous, error: previousError } = await supabase
            .from("semesters")
            .select("id")
            .eq("group_id", groupId)
            .eq("is_active", true)
            .limit(1)
            .maybeSingle();
          if (previousError) {
            throw new Error(previousError.message);
          }
          previousActiveId = previous?.id ?? null;
          if (previousActiveId) {
            const deactivate = semesterActiveSchema.parse({ is_active: false });
            const { error: deactivateError } = await supabase
              .from("semesters")
              .update(deactivate)
              .eq("id", previousActiveId);
            if (deactivateError) {
              throw new Error(deactivateError.message);
            }
          }
        }
        const { error } = await supabase.from("semesters").insert({ ...parsed.data, group_id: groupId });
        if (error) {
          if (previousActiveId) {
            await supabase
              .from("semesters")
              .update(semesterActiveSchema.parse({ is_active: true }))
              .eq("id", previousActiveId);
          }
          throw new Error(error.message);
        }
        notify(parsed.data.is_active ? `${parsed.data.name} created and activated.` : `${parsed.data.name} created.`);
      }
      await onSaved();
    } catch (saveError) {
      setFormError(getErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      dismissible={!saving}
      onClose={() => {
        if (!saving) {
          onClose();
        }
      }}
      title={semester ? "Edit semester" : "New semester"}
      description={
        semester
          ? "Changing the dates or first-week parity recalculates the timetable immediately."
          : "The first-week parity sets the odd/even clock for every recurring slot."
      }
      footer={
        <>
          <OverlayCancelButton className={buttonClass("secondary")} disabled={saving}>
            Cancel
          </OverlayCancelButton>
          <button type="submit" form="semester-form" className={buttonClass("primary")} disabled={saving || !online}>
            {saving ? <Spinner /> : null}
            {semester ? "Save semester" : "Create semester"}
          </button>
        </>
      }
    >
      <form id="semester-form" onSubmit={(event) => void handleSubmit(event)} className="space-y-4" noValidate>
        <div>
          <label htmlFor="semester-name" className="label">
            name
          </label>
          <input
            id="semester-name"
            className="input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Semestrul I · 2026–2027"
            maxLength={80}
            data-autofocus
            disabled={saving}
            required
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="semester-start" className="label">
              first day
            </label>
            <DateInput
              id="semester-start"
              value={startDate}
              onChange={setStartDate}
              disabled={saving}
              required
            />
          </div>
          <div>
            <label htmlFor="semester-end" className="label">
              last day
            </label>
            <DateInput
              id="semester-end"
              value={endDate}
              onChange={setEndDate}
              disabled={saving}
              required
            />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="semester-exam-start" className="label">
              exam session starts
            </label>
            <DateInput
              id="semester-exam-start"
              value={examSessionStart}
              onChange={setExamSessionStart}
              disabled={saving}
            />
          </div>
          <div>
            <label htmlFor="semester-exam-end" className="label">
              exam session ends
            </label>
            <DateInput
              id="semester-exam-end"
              value={examSessionEnd}
              onChange={setExamSessionEnd}
              disabled={saving}
            />
          </div>
        </div>
        <p className="hint">
          Optional. Regular classes stop after the semester end, and the exam-session badge appears inside this window
          and after the cutoff.
        </p>
        <div>
          <label htmlFor="semester-parity" className="label">
            first week is
          </label>
          <select
            id="semester-parity"
            className="select"
            value={parity}
            onChange={(event) => setParity(event.target.value === "even" ? "even" : "odd")}
            disabled={saving}
          >
            <option value="odd">odd week</option>
            <option value="even">even week</option>
          </select>
        </div>
        {semester ? (
          <p className="hint">
            Use the Activate button in the semester list to switch the active semester. Editing does not change which
            semester is active.
          </p>
        ) : (
          <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-md border border-border p-3">
            <input
              type="checkbox"
              className="mt-1"
              checked={makeActive}
              onChange={(event) => setMakeActive(event.target.checked)}
              disabled={saving}
            />
            <span>
              <span className="block text-sm font-medium text-text">Make this the active semester</span>
              <span className="mt-0.5 block text-xs leading-5 text-text-muted">
                {hasActive
                  ? "The current active semester will be switched off."
                  : "There is no active semester yet, so this is recommended."}
              </span>
            </span>
          </label>
        )}
        {formError ? <FormError message={formError} /> : null}
      </form>
    </Modal>
  );
}

function BreakFormModal({
  semester,
  onClose,
  onSaved
}: {
  semester: SemesterRow;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}) {
  const [label, setLabel] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const online = useOnline();
  const { notify } = useToast();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const parsed = semesterBreakFormSchema.safeParse({
      semester_id: semester.id,
      label,
      start_date: startDate,
      end_date: endDate
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Check the break details.");
      return;
    }
    setSaving(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.from("semester_breaks").insert(parsed.data);
      if (error) {
        throw new Error(error.message);
      }
      notify(`${parsed.data.label} added to ${semester.name}.`);
      await onSaved();
    } catch (saveError) {
      setFormError(getErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      dismissible={!saving}
      onClose={() => {
        if (!saving) {
          onClose();
        }
      }}
      title="Add semester break"
      description={`${semester.name}. Regular slots pause on break days; make-ups still show.`}
      footer={
        <>
          <OverlayCancelButton className={buttonClass("secondary")} disabled={saving}>
            Cancel
          </OverlayCancelButton>
          <button type="submit" form="break-form" className={buttonClass("primary")} disabled={saving || !online}>
            {saving ? <Spinner /> : null}
            Add break
          </button>
        </>
      }
    >
      <form id="break-form" onSubmit={(event) => void handleSubmit(event)} className="space-y-4" noValidate>
        <div>
          <label htmlFor="break-label" className="label">
            label
          </label>
          <input
            id="break-label"
            className="input"
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            placeholder="Vacanța de iarnă"
            maxLength={80}
            data-autofocus
            disabled={saving}
            required
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="break-start" className="label">
              first day
            </label>
            <DateInput
              id="break-start"
              value={startDate}
              onChange={setStartDate}
              disabled={saving}
              required
            />
          </div>
          <div>
            <label htmlFor="break-end" className="label">
              last day
            </label>
            <DateInput
              id="break-end"
              value={endDate}
              onChange={setEndDate}
              disabled={saving}
              required
            />
          </div>
        </div>
        <p className="hint">
          The range is inclusive. Regular slots inside it pause; explicit make-ups still appear on those dates.
        </p>
        {formError ? <FormError message={formError} /> : null}
      </form>
    </Modal>
  );
}

export function SettingsSemester() {
  const { activeGroup, canEdit } = useGroup();
  const { copy, locale } = useI18n();
  const groupId = activeGroup?.id ?? null;
  const [semesters, setSemesters] = useState<SemesterRow[]>([]);
  const [breaks, setBreaks] = useState<SemesterBreakRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [semesterModal, setSemesterModal] = useState<{ semester: SemesterRow | null } | null>(null);
  const [breakModalOpen, setBreakModalOpen] = useState(false);
  const [deleteBreakTarget, setDeleteBreakTarget] = useState<SemesterBreakRow | null>(null);
  const [deletingBreak, setDeletingBreak] = useState(false);
  const [activatingId, setActivatingId] = useState<string | null>(null);
  const online = useOnline();
  const { notify } = useToast();

  const load = useCallback(async (quiet = false) => {
    if (!groupId) {
      setLoading(false);
      return;
    }
    if (!quiet) {
      setLoading(true);
    }
    setError(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const rows = await loadAllSemesters(supabase, groupId);
      const active = rows.find((semester) => semester.is_active) ?? null;
      const breakRows = active ? await loadSemesterBreaks(supabase, active.id) : [];
      setSemesters(rows);
      setBreaks(breakRows);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      if (!quiet) {
        setLoading(false);
      }
    }
  }, [groupId]);

  useEffect(() => {
    void load();
  }, [load]);

  const activeSemester = semesters.find((semester) => semester.is_active) ?? null;

  async function activateSemester(target: SemesterRow) {
    if (!online || target.is_active) {
      return;
    }
    setActivatingId(target.id);
    try {
      const supabase = getSupabaseBrowserClient();
      const activate = semesterActiveSchema.parse({ is_active: true });
      const deactivate = semesterActiveSchema.parse({ is_active: false });
      const previous = semesters.find((semester) => semester.is_active) ?? null;
      if (previous) {
        const { error: offError } = await supabase
          .from("semesters")
          .update(deactivate)
          .eq("id", previous.id);
        if (offError) {
          throw new Error(offError.message);
        }
      }
      const { error: onError } = await supabase
        .from("semesters")
        .update(activate)
        .eq("id", target.id);
      if (onError) {
        if (previous) {
          await supabase.from("semesters").update(activate).eq("id", previous.id);
        }
        throw new Error(onError.message);
      }
      notify(`${target.name} is now the active semester.`);
      await load(true);
    } catch (activateError) {
      notify(getErrorMessage(activateError), "error");
    } finally {
      setActivatingId(null);
    }
  }

  async function handleDeleteBreak() {
    if (!deleteBreakTarget) {
      return;
    }
    setDeletingBreak(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: deleteError } = await supabase
        .from("semester_breaks")
        .delete()
        .eq("id", deleteBreakTarget.id);
      if (deleteError) {
        throw new Error(deleteError.message);
      }
      notify(`${deleteBreakTarget.label} removed.`);
      setDeleteBreakTarget(null);
      await load(true);
    } catch (deleteError) {
      notify(getErrorMessage(deleteError), "error");
    } finally {
      setDeletingBreak(false);
    }
  }

  return (
    <>
      <SettingsSection icon={CalendarRange} id="semester" title={copy.settings.semesterTitle}>
        {loading ? (
          <div className="space-y-3">
            <div className="skeleton h-28 w-full" />
            <div className="skeleton h-11 w-full" />
            <div className="skeleton h-11 w-full" />
          </div>
        ) : error ? (
          <div className="space-y-3">
            <FormError message={error} />
            <button type="button" className={buttonClass("secondary", "sm")} onClick={() => void load()}>
              Try again
            </button>
          </div>
        ) : (
          <>
            {activeSemester ? (
              <div className="panel-quiet p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="tag tone-accent">{copy.settings.activeTag}</span>
                    <h3 className="mt-2 text-base font-semibold leading-snug tracking-[-0.02em] text-text">
                      {activeSemester.name}
                    </h3>
                    <p className="mt-1 font-mono text-[10px] leading-5 text-text-muted">
                      {formatDateShort(activeSemester.start_date, locale)} — {formatDateShort(activeSemester.end_date, locale)}
                    </p>
                    {activeSemester.exam_session_start && activeSemester.exam_session_end ? (
                      <p className="mt-0.5 font-mono text-[10px] leading-5 text-text-muted">
                        {copy.today.examSessionTag.toLowerCase()}{" "}
                        {formatDateShort(activeSemester.exam_session_start, locale)} —{" "}
                        {formatDateShort(activeSemester.exam_session_end, locale)}
                      </p>
                    ) : null}
                  </div>
                  {canEdit ? (
                    <button
                      type="button"
                      className={buttonClass("ghost", "sm", "btn-icon")}
                      onClick={() => setSemesterModal({ semester: activeSemester })}
                      disabled={!online}
                      aria-label={`Edit ${activeSemester.name}`}
                    >
                      <Pencil size={15} aria-hidden="true" />
                    </button>
                  ) : null}
                </div>

                <div className="mt-4 border-t border-border pt-4">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="eyebrow">{copy.settings.semesterBreaks}</h4>
                    {canEdit ? (
                      <button
                        type="button"
                        className={buttonClass("ghost", "sm")}
                        onClick={() => setBreakModalOpen(true)}
                        disabled={!online}
                      >
                        <Plus size={14} aria-hidden="true" />
                        {copy.settings.addBreak}
                      </button>
                    ) : null}
                  </div>
                  {breaks.length === 0 ? (
                    <p className="hint mt-2">
                      No breaks yet. Add winter, spring, or any week when regular slots should pause.
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-2">
                      {breaks.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-start justify-between gap-3 rounded-md border border-border bg-bg px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium leading-5 text-text">{item.label}</p>
                            <p className="mt-0.5 font-mono text-[10px] leading-4 text-text-muted">
                              {formatDateShort(item.start_date)} — {formatDateShort(item.end_date)}
                            </p>
                          </div>
                          {canEdit ? (
                            <button
                              type="button"
                              className={buttonClass("ghost", "sm", "btn-icon shrink-0")}
                              onClick={() => setDeleteBreakTarget(item)}
                              disabled={!online}
                              aria-label={`Delete break ${item.label}`}
                            >
                              <Trash2 size={14} aria-hidden="true" />
                            </button>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ) : (
              <div className="tone-warn rounded-md border p-3 text-sm leading-6">
                No active semester yet. Create one below or activate an existing semester so the timetable has a clock.
              </div>
            )}

            <div className="mt-5 flex items-center justify-between gap-3">
              <h3 className="eyebrow">{copy.settings.allSemesters}</h3>
              {canEdit ? (
                <button
                  type="button"
                  className={buttonClass("secondary", "sm")}
                  onClick={() => setSemesterModal({ semester: null })}
                  disabled={!online}
                >
                  <Plus size={14} aria-hidden="true" />
                  {copy.settings.newSemester}
                </button>
              ) : null}
            </div>

            {!online ? <p className="hint mt-2">Offline. Semester edits are locked.</p> : null}

            <div className="mt-3 space-y-2">
              {semesters.length === 0 ? (
                <p className="hint">No semesters yet. Create the first one to open the timetable.</p>
              ) : (
                semesters.map((semester) => (
                  <div
                    key={semester.id}
                    className={cn(
                      "rounded-md border p-3",
                      semester.is_active ? "border-accent bg-accent-soft" : "border-border"
                    )}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-medium leading-5 text-text">{semester.name}</p>
                          {semester.is_active ? <span className="tag tone-accent">active</span> : null}
                        </div>
                        <p className="mt-1 font-mono text-[10px] leading-5 text-text-muted">
                          {formatDateShort(semester.start_date)} — {formatDateShort(semester.end_date)} / first week{" "}
                          {semester.first_week_parity}
                        </p>
                        {semester.exam_session_start && semester.exam_session_end ? (
                          <p className="mt-0.5 font-mono text-[10px] leading-5 text-text-muted">
                            sesiune {formatDateShort(semester.exam_session_start)} —{" "}
                            {formatDateShort(semester.exam_session_end)}
                          </p>
                        ) : null}
                      </div>
                      {canEdit ? (
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            className={buttonClass("ghost", "sm", "btn-icon")}
                            onClick={() => setSemesterModal({ semester })}
                            disabled={!online}
                            aria-label={`Edit ${semester.name}`}
                          >
                            <Pencil size={14} aria-hidden="true" />
                          </button>
                          {!semester.is_active ? (
                            <button
                              type="button"
                              className={buttonClass("secondary", "sm")}
                              onClick={() => void activateSemester(semester)}
                              disabled={!online || activatingId !== null}
                            >
                              {activatingId === semester.id ? <Spinner size={13} /> : null}
                              {copy.settings.activate}
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </SettingsSection>

      {semesterModal && groupId ? (
        <SemesterFormModal
          groupId={groupId}
          semester={semesterModal.semester}
          hasActive={Boolean(activeSemester)}
          onClose={() => setSemesterModal(null)}
          onSaved={async () => {
            setSemesterModal(null);
            await load(true);
          }}
        />
      ) : null}

      {breakModalOpen && activeSemester ? (
        <BreakFormModal
          semester={activeSemester}
          onClose={() => setBreakModalOpen(false)}
          onSaved={async () => {
            setBreakModalOpen(false);
            await load(true);
          }}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteBreakTarget)}
        onClose={() => {
          if (!deletingBreak) {
            setDeleteBreakTarget(null);
          }
        }}
        onConfirm={handleDeleteBreak}
        title="Delete this break?"
        description={
          deleteBreakTarget ? (
            <p>
              <strong className="text-text">{deleteBreakTarget.label}</strong> ({formatDateShort(deleteBreakTarget.start_date)} —{" "}
              {formatDateShort(deleteBreakTarget.end_date)}) will stop pausing regular slots. Breaks are not versioned in
              history, so this removal is permanent.
            </p>
          ) : null
        }
        confirmLabel="Delete break"
        busy={deletingBreak}
      />
    </>
  );
}
