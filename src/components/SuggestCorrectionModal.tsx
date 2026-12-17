"use client";

import { useState, type FormEvent } from "react";
import { Flag } from "lucide-react";
import { useI18n } from "@/components/LanguageProvider";
import { Modal } from "@/components/Modal";
import { OverlayCancelButton } from "@/components/OverlayContext";
import { useOnline } from "@/components/OfflineProvider";
import { useToast } from "@/components/ToastProvider";
import { buttonClass, FormError, ScopeBanner, Spinner } from "@/components/ui";
import { getErrorMessage } from "@/lib/errors";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { correctionSuggestionSchema } from "@/lib/validation";
import type { SuggestionEntityType } from "@/types/db";

const ENTITY_TYPES: SuggestionEntityType[] = [
  "schedule_slot",
  "exam",
  "subject",
  "room",
  "duplicate",
  "other"
];

export function SuggestCorrectionModal({
  groupId,
  groupLabel,
  userId,
  initialEntityType = "schedule_slot",
  initialEntityId = null,
  initialTargetLabel = "",
  onClose,
  onSubmitted
}: {
  groupId: string;
  groupLabel: string;
  userId: string;
  initialEntityType?: SuggestionEntityType;
  initialEntityId?: string | null;
  initialTargetLabel?: string;
  onClose: () => void;
  onSubmitted?: () => void | Promise<void>;
}) {
  const { copy } = useI18n();
  const online = useOnline();
  const { notify } = useToast();

  const [entityType, setEntityType] = useState<SuggestionEntityType>(initialEntityType);
  const [targetLabel, setTargetLabel] = useState(initialTargetLabel);
  const [summary, setSummary] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const parsed = correctionSuggestionSchema.safeParse({
      entity_type: entityType,
      entity_id: initialEntityId,
      target_label: targetLabel,
      summary,
      source_url: sourceUrl
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Check the correction details.");
      return;
    }

    setSaving(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.from("correction_suggestions").insert({
        group_id: groupId,
        submitted_by: userId,
        entity_type: parsed.data.entity_type,
        entity_id: parsed.data.entity_id,
        target_label: parsed.data.target_label,
        summary: parsed.data.summary,
        source_url: parsed.data.source_url,
        status: "open"
      });
      if (error) {
        if (error.message.includes("correction_suggestions")) {
          throw new Error(
            "Apply supabase/migrations/0006_correction_suggestions.sql to enable correction suggestions."
          );
        }
        throw new Error(error.message);
      }
      notify(`${copy.history.suggestCorrection}: ${parsed.data.target_label}`);
      if (onSubmitted) {
        await onSubmitted();
      }
      onClose();
    } catch (submitError) {
      setFormError(getErrorMessage(submitError));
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
      title={copy.history.suggestCorrection}
      description={groupLabel}
      footer={
        <>
          <OverlayCancelButton className={buttonClass("secondary")} disabled={saving}>
            Cancel
          </OverlayCancelButton>
          <button
            type="submit"
            form="suggest-correction-form"
            className={buttonClass("primary")}
            disabled={saving || !online}
          >
            {saving ? <Spinner size={15} /> : <Flag size={14} aria-hidden="true" />}
            {copy.history.suggestCorrection}
          </button>
        </>
      }
    >
      <form id="suggest-correction-form" onSubmit={(event) => void handleSubmit(event)} className="space-y-4" noValidate>
        <ScopeBanner
          scope="group"
          label={groupLabel}
          detail="Reviewed by group editors; this does not overwrite the shared timetable directly."
        />

        <div>
          <label htmlFor="suggestion-type" className="label">
            category
          </label>
          <select
            id="suggestion-type"
            className="select"
            value={entityType}
            onChange={(event) => setEntityType(event.target.value as SuggestionEntityType)}
            disabled={saving}
          >
            {ENTITY_TYPES.map((type) => (
              <option key={type} value={type}>
                {copy.history.suggestionTypes[type]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="suggestion-target" className="label">
            what entry needs a fix
          </label>
          <input
            id="suggestion-target"
            className="input"
            value={targetLabel}
            onChange={(event) => setTargetLabel(event.target.value)}
            placeholder="e.g. Algebră · Seminar · Joi 09:10"
            maxLength={160}
            disabled={saving}
            data-autofocus={!initialTargetLabel ? true : undefined}
            required
          />
        </div>

        <div>
          <label htmlFor="suggestion-summary" className="label">
            proposed correction
          </label>
          <textarea
            id="suggestion-summary"
            className="textarea"
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
            placeholder="e.g. Room moved from 2012 to 2014 starting this week."
            maxLength={500}
            disabled={saving}
            data-autofocus={Boolean(initialTargetLabel) ? true : undefined}
            required
          />
        </div>

        <div>
          <label htmlFor="suggestion-source" className="label">
            source / evidence link (optional)
          </label>
          <input
            id="suggestion-source"
            type="url"
            className="input"
            value={sourceUrl}
            onChange={(event) => setSourceUrl(event.target.value)}
            placeholder="https://online.ase.ro/..."
            maxLength={300}
            disabled={saving}
          />
        </div>

        {formError ? <FormError message={formError} /> : null}
        {!online ? <p className="hint">{copy.nav.offline}</p> : null}
      </form>
    </Modal>
  );
}
