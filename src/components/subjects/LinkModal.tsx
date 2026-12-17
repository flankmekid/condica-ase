"use client";

import { useState, type FormEvent } from "react";
import { Modal } from "@/components/Modal";
import { OverlayCancelButton } from "@/components/OverlayContext";
import { useOnline } from "@/components/OfflineProvider";
import { useToast } from "@/components/ToastProvider";
import { buttonClass, FormError, Spinner } from "@/components/ui";
import { getErrorMessage } from "@/lib/errors";
import { RESOURCE_TAGS } from "@/lib/labels";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { ResourceLinkRow, ResourceTag, SubjectRow } from "@/types/db";
import { resourceLinkFormSchema } from "@/lib/validation";

export function LinkModal({
  subject,
  link,
  userId,
  onClose,
  onSaved
}: {
  subject: SubjectRow;
  link: ResourceLinkRow | null;
  userId: string;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}) {
  const [title, setTitle] = useState(link?.title ?? "");
  const [url, setUrl] = useState(link?.url ?? "");
  const [tag, setTag] = useState<ResourceTag>(link?.tag ?? "Moodle");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const online = useOnline();
  const { notify } = useToast();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const parsed = resourceLinkFormSchema.safeParse({
      subject_id: subject.id,
      title,
      url,
      tag
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Check the link details.");
      return;
    }
    setSaving(true);
    try {
      const supabase = getSupabaseBrowserClient();
      if (link) {
        const { error } = await supabase
          .from("resource_links")
          .update({
            title: parsed.data.title,
            url: parsed.data.url,
            tag: parsed.data.tag,
            updated_by: userId
          })
          .eq("id", link.id);
        if (error) {
          throw new Error(error.message);
        }
        notify(`${subject.name}: resource updated.`);
      } else {
        const { error } = await supabase.from("resource_links").insert({
          subject_id: parsed.data.subject_id,
          title: parsed.data.title,
          url: parsed.data.url,
          tag: parsed.data.tag,
          created_by: userId,
          updated_by: userId
        });
        if (error) {
          throw new Error(error.message);
        }
        notify(`${subject.name}: resource link added.`);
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
      title={link ? "Edit resource link" : "Add resource link"}
      description={subject.name}
      footer={
        <>
          <OverlayCancelButton className={buttonClass("secondary")} disabled={saving}>
            Cancel
          </OverlayCancelButton>
          <button type="submit" form="link-form" className={buttonClass("primary")} disabled={saving || !online}>
            {saving ? <Spinner /> : null}
            {link ? "Save link" : "Add link"}
          </button>
        </>
      }
    >
      <form id="link-form" onSubmit={(event) => void handleSubmit(event)} className="space-y-4" noValidate>
        <div>
          <label htmlFor="link-title" className="label">
            title
          </label>
          <input
            id="link-title"
            className="input"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Moodle course"
            maxLength={140}
            data-autofocus
            disabled={saving}
            required
          />
        </div>
        <div>
          <label htmlFor="link-url" className="label">
            url
          </label>
          <input
            id="link-url"
            type="url"
            inputMode="url"
            className="input"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://moodle.ase.ro/course/view.php?id=…"
            disabled={saving}
            required
          />
        </div>
        <div>
          <label htmlFor="link-tag" className="label">
            tag
          </label>
          <select
            id="link-tag"
            className="select"
            value={tag}
            onChange={(event) => setTag(event.target.value as ResourceTag)}
            disabled={saving}
          >
            {RESOURCE_TAGS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
        {formError ? <FormError message={formError} /> : null}
      </form>
    </Modal>
  );
}
