"use client";

import { useState, type FormEvent } from "react";
import { Check } from "lucide-react";
import { Modal } from "@/components/Modal";
import { useOnline } from "@/components/OfflineProvider";
import { useToast } from "@/components/ToastProvider";
import { buttonClass, cn, FormError, Spinner } from "@/components/ui";
import { getErrorMessage } from "@/lib/errors";
import { SUBJECT_COLOR_PRESETS } from "@/lib/labels";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { SubjectRow } from "@/types/db";
import { subjectFormSchema } from "@/lib/validation";

export function SubjectModal({
  subject,
  semesterId,
  userId,
  onClose,
  onSaved
}: {
  subject: SubjectRow | null;
  semesterId: string;
  userId: string;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}) {
  const [name, setName] = useState(subject?.name ?? "");
  const [shortName, setShortName] = useState(subject?.short_name ?? "");
  const [professorName, setProfessorName] = useState(subject?.professor_name ?? "");
  const [professorEmail, setProfessorEmail] = useState(subject?.professor_email ?? "");
  const [color, setColor] = useState(subject?.color ?? SUBJECT_COLOR_PRESETS[0].value);
  const [isPersonal, setIsPersonal] = useState(subject?.is_personal ?? false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const online = useOnline();
  const { notify } = useToast();
  const scopeLocked = Boolean(subject);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const parsed = subjectFormSchema.safeParse({
      semester_id: semesterId,
      is_personal: isPersonal,
      name,
      short_name: shortName,
      professor_name: professorName,
      professor_email: professorEmail,
      color
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Check the subject details.");
      return;
    }
    setSaving(true);
    try {
      const supabase = getSupabaseBrowserClient();
      if (subject) {
        const { error } = await supabase
          .from("subjects")
          .update({
            name: parsed.data.name,
            short_name: parsed.data.short_name,
            professor_name: parsed.data.professor_name,
            professor_email: parsed.data.professor_email,
            color: parsed.data.color,
            updated_by: userId
          })
          .eq("id", subject.id);
        if (error) {
          throw new Error(error.message);
        }
        notify(`${parsed.data.name} updated.`);
      } else {
        const { error } = await supabase.from("subjects").insert({
          semester_id: parsed.data.semester_id,
          owner_id: parsed.data.is_personal ? userId : null,
          is_personal: parsed.data.is_personal,
          name: parsed.data.name,
          short_name: parsed.data.short_name,
          professor_name: parsed.data.professor_name,
          professor_email: parsed.data.professor_email,
          color: parsed.data.color,
          created_by: userId,
          updated_by: userId
        });
        if (error) {
          throw new Error(error.message);
        }
        notify(`${parsed.data.name} added to the timetable.`);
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
      onClose={() => {
        if (!saving) {
          onClose();
        }
      }}
      title={subject ? "Edit subject" : "New subject"}
      description={
        subject
          ? "Changes are visible to everyone who can access this subject."
          : "Shared subjects appear for the whole group. Personal ones stay on your account."
      }
      footer={
        <>
          <button type="button" className={buttonClass("secondary")} onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="subject-form" className={buttonClass("primary")} disabled={saving || !online}>
            {saving ? <Spinner /> : null}
            {subject ? "Save subject" : "Create subject"}
          </button>
        </>
      }
    >
      <form id="subject-form" onSubmit={(event) => void handleSubmit(event)} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_130px]">
          <div>
            <label htmlFor="subject-name" className="label">
              name
            </label>
            <input
              id="subject-name"
              className="input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Microeconomie"
              maxLength={140}
              data-autofocus
              disabled={saving}
              required
            />
          </div>
          <div>
            <label htmlFor="subject-short-name" className="label">
              short name
            </label>
            <input
              id="subject-short-name"
              className="input"
              value={shortName}
              onChange={(event) => setShortName(event.target.value)}
              placeholder="Micro"
              maxLength={24}
              disabled={saving}
            />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="subject-professor" className="label">
              professor
            </label>
            <input
              id="subject-professor"
              className="input"
              value={professorName}
              onChange={(event) => setProfessorName(event.target.value)}
              placeholder="Prof. Dr. …"
              maxLength={120}
              disabled={saving}
            />
          </div>
          <div>
            <label htmlFor="subject-professor-email" className="label">
              professor email
            </label>
            <input
              id="subject-professor-email"
              type="email"
              className="input"
              value={professorEmail}
              onChange={(event) => setProfessorEmail(event.target.value)}
              placeholder="name@ase.ro"
              maxLength={160}
              disabled={saving}
            />
          </div>
        </div>

        <fieldset>
          <legend className="label">scope</legend>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-pressed={!isPersonal}
              onClick={() => setIsPersonal(false)}
              disabled={scopeLocked || saving}
              className={cn(
                "rounded-md border px-3 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                !isPersonal ? "border-accent bg-accent-soft text-text" : "border-border text-text-muted hover:bg-surface-hover"
              )}
            >
              <span className="block text-sm font-medium">Group-wide</span>
              <span className="mt-0.5 block text-xs leading-5 text-text-muted">Everyone in the group</span>
            </button>
            <button
              type="button"
              aria-pressed={isPersonal}
              onClick={() => setIsPersonal(true)}
              disabled={scopeLocked || saving}
              className={cn(
                "rounded-md border px-3 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                isPersonal ? "border-accent bg-accent-soft text-text" : "border-border text-text-muted hover:bg-surface-hover"
              )}
            >
              <span className="block text-sm font-medium">Just for me</span>
              <span className="mt-0.5 block text-xs leading-5 text-text-muted">Sport, electives, private trackables</span>
            </button>
          </div>
          {scopeLocked ? <p className="hint">Scope is fixed after creation so shared data stays predictable.</p> : null}
        </fieldset>

        <fieldset>
          <legend className="label">colour</legend>
          <div className="flex flex-wrap items-center gap-2">
            {SUBJECT_COLOR_PRESETS.map((preset) => {
              const active = color.toLowerCase() === preset.value;
              return (
                <button
                  key={preset.value}
                  type="button"
                  className="flex h-9 w-9 items-center justify-center rounded-md border-2 transition-transform hover:scale-105 disabled:cursor-not-allowed disabled:opacity-60"
                  style={{
                    backgroundColor: preset.value,
                    borderColor: active ? "var(--text)" : "transparent",
                    color: "#ffffff"
                  }}
                  onClick={() => setColor(preset.value)}
                  disabled={saving}
                  aria-label={`${preset.label} colour`}
                  aria-pressed={active}
                  title={preset.label}
                >
                  {active ? <Check size={15} aria-hidden="true" /> : null}
                </button>
              );
            })}
            <label className="ml-1 flex items-center gap-2">
              <span className="sr-only">Custom colour</span>
              <input
                type="color"
                className="h-9 w-11 cursor-pointer rounded-md border border-border bg-bg p-0.5"
                value={color}
                onChange={(event) => setColor(event.target.value)}
                disabled={saving}
                aria-label="Custom colour"
              />
              <span className="font-mono text-[10px] uppercase text-text-muted">{color}</span>
            </label>
          </div>
        </fieldset>

        {formError ? <FormError message={formError} /> : null}
      </form>
    </Modal>
  );
}
