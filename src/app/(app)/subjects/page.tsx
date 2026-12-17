"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BookOpen,
  ExternalLink,
  History,
  Layers,
  Link2,
  Lock,
  MapPin,
  Pencil,
  Plus,
  Radio,
  Trash2,
  Users
} from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useGroup } from "@/components/GroupProvider";
import { useI18n } from "@/components/LanguageProvider";
import { ComponentModal } from "@/components/subjects/ComponentModal";
import { LinkModal } from "@/components/subjects/LinkModal";
import { SubjectModal } from "@/components/subjects/SubjectModal";
import { useOnline } from "@/components/OfflineProvider";
import { ScrollBatchContainer } from "@/components/Reveal";
import { useToast } from "@/components/ToastProvider";
import {
  buttonClass,
  cn,
  EmptyState,
  MetaSlash,
  PageHeader,
  PageLoader
} from "@/components/ui";
import { getErrorMessage } from "@/lib/errors";
import {
  RESOURCE_TAG_CLASS,
  componentDisplayName
} from "@/lib/labels";
import {
  getAuthenticatedUser,
  loadResourceLinks,
  loadScheduleContext,
  type ScheduleContext
} from "@/lib/queries";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  ComponentKind,
  ResourceLinkRow,
  SubjectComponentRow,
  SubjectRow
} from "@/types/db";
import { softDeleteUpdateSchema } from "@/lib/validation";

const KIND_ORDER: Record<ComponentKind, number> = {
  lecture: 0,
  seminar: 1,
  lab: 2,
  sport: 3,
  other: 4
};

type SubjectModalState = { subject: SubjectRow | null } | null;
type ComponentModalState = { subject: SubjectRow; component: SubjectComponentRow | null } | null;
type LinkModalState = { subject: SubjectRow; link: ResourceLinkRow | null } | null;

type DeleteTarget = {
  kind: "subject" | "component" | "link";
  id: string;
  name: string;
  parentName?: string;
};

export default function SubjectsPage() {
  const { activeGroup, canEdit, canBroadcast } = useGroup();
  const { copy } = useI18n();
  const groupId = activeGroup?.id ?? null;
  const [context, setContext] = useState<ScheduleContext | null>(null);
  const [links, setLinks] = useState<ResourceLinkRow[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [subjectModal, setSubjectModal] = useState<SubjectModalState>(null);
  const [componentModal, setComponentModal] = useState<ComponentModalState>(null);
  const [linkModal, setLinkModal] = useState<LinkModalState>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [broadcastingId, setBroadcastingId] = useState<string | null>(null);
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
      const user = await getAuthenticatedUser(supabase);
      const schedule = await loadScheduleContext(supabase, user.id, groupId);
      const linkRows = await loadResourceLinks(
        supabase,
        schedule.subjects.map((subject) => subject.id)
      );
      setContext(schedule);
      setLinks(linkRows);
      setUserId(user.id);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      if (!quiet) {
        setLoading(false);
      }
    }
  }, [groupId]);

  async function handleBroadcastComponent(component: SubjectComponentRow, subjectName: string) {
    if (!online || !canBroadcast) {
      return;
    }
    setBroadcastingId(component.id);
    try {
      const supabase = getSupabaseBrowserClient();
      const { data: syncedCount, error: rpcError } = await supabase.rpc("broadcast_series_lecture", {
        p_source_component_id: component.id
      });
      if (rpcError) {
        throw new Error(rpcError.message);
      }
      notify(
        `${subjectName} (${componentDisplayName(component)}) synced to ${syncedCount ?? 0} other ${
          (syncedCount ?? 0) === 1 ? "group" : "groups"
        } in ${activeGroup?.series ?? "the series"}.`
      );
    } catch (broadcastError) {
      notify(getErrorMessage(broadcastError), "error");
    } finally {
      setBroadcastingId(null);
    }
  }

  useEffect(() => {
    void load();
  }, [load]);

  const componentsBySubject = useMemo(() => {
    const map = new Map<string, SubjectComponentRow[]>();
    for (const component of context?.components ?? []) {
      const list = map.get(component.subject_id);
      if (list) {
        list.push(component);
      } else {
        map.set(component.subject_id, [component]);
      }
    }
    for (const list of map.values()) {
      list.sort((left, right) => {
        const kindDifference = KIND_ORDER[left.kind] - KIND_ORDER[right.kind];
        if (kindDifference !== 0) {
          return kindDifference;
        }
        return (left.label ?? "").localeCompare(right.label ?? "", "ro");
      });
    }
    return map;
  }, [context?.components]);

  const linksBySubject = useMemo(() => {
    const map = new Map<string, ResourceLinkRow[]>();
    for (const link of links) {
      const list = map.get(link.subject_id);
      if (list) {
        list.push(link);
      } else {
        map.set(link.subject_id, [link]);
      }
    }
    return map;
  }, [links]);

  const personalCount = useMemo(
    () => (context?.subjects ?? []).filter((subject) => subject.is_personal).length,
    [context?.subjects]
  );

  async function handleDelete() {
    if (!deleteTarget || !userId) {
      return;
    }
    const parsed = softDeleteUpdateSchema.safeParse({
      deleted_at: new Date().toISOString(),
      updated_by: userId
    });
    if (!parsed.success) {
      notify("The delete request was invalid.", "error");
      return;
    }
    setDeleting(true);
    try {
      const supabase = getSupabaseBrowserClient();
      if (deleteTarget.kind === "subject") {
        const { error: deleteError } = await supabase
          .from("subjects")
          .update(parsed.data)
          .eq("id", deleteTarget.id);
        if (deleteError) {
          throw new Error(deleteError.message);
        }
        notify(`${deleteTarget.name} moved to deleted. It can be restored from history.`);
      } else if (deleteTarget.kind === "component") {
        const { error: deleteError } = await supabase
          .from("subject_components")
          .update(parsed.data)
          .eq("id", deleteTarget.id);
        if (deleteError) {
          throw new Error(deleteError.message);
        }
        notify(`${deleteTarget.name} moved to deleted. It can be restored from history.`);
      } else {
        const { error: deleteError } = await supabase
          .from("resource_links")
          .update(parsed.data)
          .eq("id", deleteTarget.id);
        if (deleteError) {
          throw new Error(deleteError.message);
        }
        notify(`${deleteTarget.name} moved to deleted. It can be restored from history.`);
      }
      setDeleteTarget(null);
      await load(true);
    } catch (deleteError) {
      notify(getErrorMessage(deleteError), "error");
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return <PageLoader />;
  }

  if (error || !context) {
    return (
      <>
        <PageHeader index="06" label="subjects" title="Subjects" description="The subject index could not be loaded." />
        <EmptyState icon={AlertTriangle} title="Subjects are out of reach." description={error ?? "Try again in a moment."}>
          <button type="button" className={buttonClass("secondary")} onClick={() => void load()}>
            Try again
          </button>
        </EmptyState>
      </>
    );
  }

  const canMutate = online && Boolean(context.semester) && Boolean(userId);
  const semester = context.semester;

  return (
    <>
      <PageHeader
        index="06"
        label={copy.subjects.label}
        title={copy.subjects.title}
        meta={
          semester ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="tag tone-muted">
                {context.subjects.length}{" "}
                {context.subjects.length === 1 ? copy.subjects.subjectOne : copy.subjects.subjectMany}
              </span>
              {personalCount > 0 ? (
                <span className="tag tone-accent">
                  {personalCount} {copy.subjects.personal}
                </span>
              ) : null}
            </div>
          ) : null
        }
        actions={
          <button
            type="button"
            className={buttonClass("primary")}
            onClick={() => setSubjectModal({ subject: null })}
            disabled={!canMutate}
          >
            <Plus size={16} aria-hidden="true" />
            {canEdit ? copy.subjects.newSubject : copy.subjects.newPersonalSubject}
          </button>
        }
      />

      {!online ? <p className="hint mb-4">Offline. Subject edits are locked until the connection returns.</p> : null}

      {!semester ? (
        <EmptyState
          icon={BookOpen}
          title="No active semester yet."
          description="Subjects belong to an active semester. Create one in settings, then add the first subject here."
        >
          <Link href="/settings" className={buttonClass("secondary")}>
            Open settings
          </Link>
        </EmptyState>
      ) : context.subjects.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No subjects in this semester yet."
          description="Start with the shared courses, or add a personal trackable like Sport with its own attendance rule."
        >
          <button
            type="button"
            className={buttonClass("secondary")}
            onClick={() => setSubjectModal({ subject: null })}
            disabled={!canMutate}
          >
            <Plus size={16} aria-hidden="true" />
            Add the first subject
          </button>
        </EmptyState>
      ) : (
        <ScrollBatchContainer className="space-y-4" deps={[context.subjects.length]}>
          {context.subjects.map((subject) => {
            const subjectComponents = componentsBySubject.get(subject.id) ?? [];
            const subjectLinks = linksBySubject.get(subject.id) ?? [];
            const subjectExamCount = context.exams.filter((exam) => exam.subject_id === subject.id).length;
            const professorEmail = subject.professor_email;
            const canEditSubject = canEdit || subject.is_personal;
            const defaultRoom = subject.default_room_id
              ? context.rooms.find((room) => room.id === subject.default_room_id) ?? null
              : null;
            return (
              <article
                key={subject.id}
                data-batch-item
                className="panel overflow-hidden"
                style={{ borderLeftColor: subject.color, borderLeftWidth: 3 }}
              >
                <div className="flex items-start gap-3 p-5 sm:gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold leading-tight tracking-[-0.025em] text-text">{subject.name}</h2>
                      {subject.short_name ? <span className="tag tone-muted">{subject.short_name}</span> : null}
                      {subject.is_personal ? (
                        <span className="tag tone-accent">
                          <Lock size={10} aria-hidden="true" />
                          {copy.subjects.personal}
                        </span>
                      ) : (
                        <span className="tag tone-muted">
                          <Users size={10} aria-hidden="true" />
                          {copy.subjects.shared}
                        </span>
                      )}
                      {defaultRoom ? (
                        <span className="tag tone-muted">
                          <MapPin size={10} aria-hidden="true" />
                          {defaultRoom.code}
                        </span>
                      ) : null}
                      {subject.ects_credits !== null ? (
                        <span className="tag tone-muted">{subject.ects_credits} ECTS</span>
                      ) : null}
                      {subject.bursa_enabled ? (
                        <span className="tag tone-accent">
                          {copy.calculator.bursaWord.toLowerCase()} {Number(subject.bursa_target).toFixed(2)}
                        </span>
                      ) : null}
                      {subjectExamCount > 0 ? (
                        <span className="tag tone-muted">
                          {subjectExamCount}{" "}
                          {subjectExamCount === 1 ? copy.subjects.examOne : copy.subjects.examMany}
                        </span>
                      ) : null}
                    </div>
                    {subject.professor_name || professorEmail ? (
                      <p className="mt-2 text-sm leading-6 text-text-muted">
                        {subject.professor_name ?? "Professor not set"}
                        {professorEmail ? (
                          <>
                            {" "}
                            <a href={`mailto:${professorEmail}`} className="text-text-secondary underline-offset-4 hover:underline">
                              {professorEmail}
                            </a>
                          </>
                        ) : null}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {!subject.is_personal ? (
                      <Link
                        href={`/history?q=${encodeURIComponent(subject.name)}`}
                        className={buttonClass("ghost", "sm", "btn-icon")}
                        title={copy.week.viewHistory}
                        aria-label={`${copy.week.viewHistory}: ${subject.name}`}
                      >
                        <History size={15} aria-hidden="true" />
                      </Link>
                    ) : null}
                    {canEditSubject ? (
                      <>
                        <button
                          type="button"
                          className={buttonClass("ghost", "sm", "btn-icon")}
                          onClick={() => setSubjectModal({ subject })}
                          disabled={!canMutate}
                          aria-label={`Edit subject ${subject.name}`}
                        >
                          <Pencil size={15} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className={buttonClass("ghost", "sm", "btn-icon")}
                          onClick={() =>
                            setDeleteTarget({
                              kind: "subject",
                              id: subject.id,
                              name: subject.name
                            })
                          }
                          disabled={!canMutate}
                          aria-label={`Delete subject ${subject.name}`}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-3">
                  <h3 className="eyebrow inline-flex items-center gap-2">
                    <Layers size={12} aria-hidden="true" />
                    {copy.subjects.components}
                    {subjectComponents.length > 0 ? (
                      <span className="text-text-muted">
                        {" "}
                        / {subjectComponents.length}
                      </span>
                    ) : null}
                  </h3>
                  {canEditSubject ? (
                    <button
                      type="button"
                      className={buttonClass("ghost", "sm")}
                      onClick={() => setComponentModal({ subject, component: null })}
                      disabled={!canMutate}
                    >
                      <Plus size={14} aria-hidden="true" />
                      {copy.subjects.addComponent}
                    </button>
                  ) : null}
                </div>

                {subjectComponents.length === 0 ? (
                  <p className="px-5 pb-4 text-sm leading-6 text-text-muted">{copy.subjects.noComponents}</p>
                ) : (
                  <div className="border-t border-border">
                    {subjectComponents.map((component) => {
                      const compRoom = component.default_room_id
                        ? context.rooms.find((room) => room.id === component.default_room_id) ?? null
                        : null;
                      const localizedKind = copy.componentKind[component.kind];
                      const displayCompName = component.label?.trim() || localizedKind;
                      const showKindTag = displayCompName.toLowerCase() !== localizedKind.toLowerCase();
                      return (
                        <div
                          key={component.id}
                          className="flex items-start justify-between gap-3 border-b border-border px-5 py-3 last:border-b-0"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              {showKindTag ? <span className="tag tone-muted">{localizedKind}</span> : null}
                              <span className="text-sm font-medium leading-6 text-text">{displayCompName}</span>
                              {compRoom ? (
                                <span className="tag tone-muted">
                                  <MapPin size={10} aria-hidden="true" />
                                  {compRoom.code}
                                </span>
                              ) : null}
                            </div>
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] leading-5 text-text-muted">
                              <span>
                                {component.required_count === 0
                                  ? copy.attendance.noMinimum
                                  : `${component.required_count} ${copy.subjects.required}`}
                              </span>
                              <MetaSlash />
                              <span>
                                {component.total_possible} {copy.subjects.available}
                              </span>
                              {component.bonus_threshold !== null ? (
                                <>
                                  <MetaSlash />
                                  <span>
                                    {copy.subjects.bonusAt} {component.bonus_threshold}
                                  </span>
                                </>
                              ) : null}
                            </div>
                            {component.bonus_note ? (
                              <p className="mt-1 text-xs leading-5 text-text-muted">{component.bonus_note}</p>
                            ) : null}
                          </div>
                          {canEditSubject ? (
                            <div className="flex shrink-0 items-center gap-1">
                              {canBroadcast && !subject.is_personal ? (
                                <button
                                  type="button"
                                  className={buttonClass("ghost", "sm")}
                                  onClick={() => void handleBroadcastComponent(component, subject.name)}
                                  disabled={!canMutate || broadcastingId === component.id}
                                  title={`Sync to all groups in ${activeGroup?.series ?? "series"}`}
                                >
                                  <Radio size={13} aria-hidden="true" />
                                  <span className="hidden sm:inline">{copy.subjects.seriesSync}</span>
                                </button>
                              ) : null}
                              <button
                                type="button"
                                className={buttonClass("ghost", "sm", "btn-icon")}
                                onClick={() => setComponentModal({ subject, component })}
                                disabled={!canMutate}
                                aria-label={`Edit ${componentDisplayName(component)} for ${subject.name}`}
                              >
                                <Pencil size={14} aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                className={buttonClass("ghost", "sm", "btn-icon")}
                                onClick={() =>
                                  setDeleteTarget({
                                    kind: "component",
                                    id: component.id,
                                    name: componentDisplayName(component),
                                    parentName: subject.name
                                  })
                                }
                                disabled={!canMutate}
                                aria-label={`Delete ${componentDisplayName(component)} from ${subject.name}`}
                              >
                                <Trash2 size={14} aria-hidden="true" />
                              </button>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-3">
                  <h3 className="eyebrow inline-flex items-center gap-2">
                    <Link2 size={12} aria-hidden="true" />
                    {copy.subjects.resources}
                    {subjectLinks.length > 0 ? (
                      <span className="text-text-muted">
                        {" "}
                        / {subjectLinks.length}
                      </span>
                    ) : null}
                  </h3>
                  <button
                    type="button"
                    className={buttonClass("ghost", "sm")}
                    onClick={() => setLinkModal({ subject, link: null })}
                    disabled={!canMutate}
                  >
                    <Plus size={14} aria-hidden="true" />
                    {copy.subjects.addLink}
                  </button>
                </div>

                {subjectLinks.length === 0 ? (
                  <p className="px-5 pb-5 text-sm leading-6 text-text-muted">{copy.subjects.noLinks}</p>
                ) : (
                  <div className="border-t border-border">
                    {subjectLinks.map((link) => (
                      <div
                        key={link.id}
                        className="flex items-center gap-2 border-b border-border px-5 py-3 last:border-b-0 sm:gap-3"
                      >
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-9 min-w-0 flex-1 items-center gap-2 text-sm font-medium text-text-secondary transition-colors hover:text-text"
                        >
                          <ExternalLink size={14} className="shrink-0 text-text-muted" aria-hidden="true" />
                          <span className="truncate">{link.title}</span>
                        </a>
                        <span className={cn("tag shrink-0", RESOURCE_TAG_CLASS[link.tag])}>{link.tag}</span>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            className={buttonClass("ghost", "sm", "btn-icon")}
                            onClick={() => setLinkModal({ subject, link })}
                            disabled={!canMutate}
                            aria-label={`Edit ${link.title}`}
                          >
                            <Pencil size={14} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className={buttonClass("ghost", "sm", "btn-icon")}
                            onClick={() =>
                              setDeleteTarget({
                                kind: "link",
                                id: link.id,
                                name: link.title,
                                parentName: subject.name
                              })
                            }
                            disabled={!canMutate}
                            aria-label={`Delete ${link.title}`}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </ScrollBatchContainer>
      )}

      {subjectModal && groupId ? (
        <SubjectModal
          subject={subjectModal.subject}
          semesterId={semester?.id ?? ""}
          groupId={groupId}
          rooms={context.rooms}
          canEditGroup={canEdit}
          userId={userId ?? ""}
          onClose={() => setSubjectModal(null)}
          onSaved={async () => {
            setSubjectModal(null);
            await load(true);
          }}
        />
      ) : null}

      {componentModal && groupId ? (
        <ComponentModal
          subject={componentModal.subject}
          component={componentModal.component}
          groupId={groupId}
          rooms={context.rooms}
          canEditGroup={canEdit}
          userId={userId ?? ""}
          onClose={() => setComponentModal(null)}
          onSaved={async () => {
            setComponentModal(null);
            await load(true);
          }}
        />
      ) : null}

      {linkModal ? (
        <LinkModal
          subject={linkModal.subject}
          link={linkModal.link}
          userId={userId ?? ""}
          onClose={() => setLinkModal(null)}
          onSaved={async () => {
            setLinkModal(null);
            await load(true);
          }}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) {
            setDeleteTarget(null);
          }
        }}
        onConfirm={handleDelete}
        title={
          deleteTarget?.kind === "subject"
            ? "Delete this subject?"
            : deleteTarget?.kind === "component"
              ? "Delete this component?"
              : "Delete this resource link?"
        }
        description={
          deleteTarget ? (
            <div className="space-y-2">
              <p>
                <strong className="text-text">{deleteTarget.name}</strong>
                {deleteTarget.parentName ? ` from ${deleteTarget.parentName}` : ""} will be moved to deleted.
              </p>
              <p>
                Nothing is removed permanently from shared tables. Components, slots, and overrides under a deleted
                subject disappear with it and can be brought back through history revert.
              </p>
            </div>
          ) : null
        }
        confirmLabel="Move to deleted"
        busy={deleting}
      />
    </>
  );
}
