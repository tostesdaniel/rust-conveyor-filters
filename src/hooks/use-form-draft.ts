"use client";

import * as React from "react";
import {
  isExpired,
  useFormDraftStore,
  type FormDraft,
} from "@/stores/form-drafts";
import type {
  FieldValues,
  Path,
  PathValue,
  UseFormReturn,
} from "react-hook-form";

const SAVE_DELAY_MS = 500;

type Status = "loading" | "pending" | "active" | "cleared";

/** Pass a null key until the form holds its starting values. */
export function useFormDraft<T extends FieldValues, TContext, TOutput>(
  form: UseFormReturn<T, TContext, TOutput>,
  key: string | null,
  { base, extra }: { base?: string; extra?: unknown } = {},
) {
  // Stores key so a new key reads as loading before the effect.
  const [state, setState] = React.useState<{
    key: string;
    status: Status;
    draft: FormDraft<T> | null;
  } | null>(null);
  const current = key && state?.key === key ? state : null;
  const status = current?.status ?? "loading";
  const draft = current?.draft ?? null;
  const clearedRef = React.useRef(false);
  const extraJson = extra === undefined ? undefined : JSON.stringify(extra);
  const savedExtraJson = React.useRef(extraJson);

  // Reads in an effect so server and first client render match.
  React.useEffect(() => {
    if (!key) return;
    clearedRef.current = false;
    const { drafts, removeDraft } = useFormDraftStore.getState();
    let stored: FormDraft | null = drafts[key] ?? null;
    if (stored && isExpired(stored)) {
      removeDraft(key);
      stored = null;
    }
    setState({
      key,
      status: stored ? "pending" : "active",
      draft: stored as FormDraft<T> | null,
    });
  }, [key]);

  // Waits for active status so startup resets can't overwrite the draft.
  React.useEffect(() => {
    if (!key || status !== "active") return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    let latest: { values: T; isDirty: boolean } | null = null;

    const flush = () => {
      clearTimeout(timer);
      timer = undefined;
      if (!latest || clearedRef.current) return;
      const { saveDraft, removeDraft } = useFormDraftStore.getState();
      if (latest.isDirty) {
        saveDraft(
          key,
          latest.values,
          base,
          extraJson === undefined ? undefined : JSON.parse(extraJson),
        );
      } else removeDraft(key);
      latest = null;
    };

    const unsubscribe = form.subscribe({
      formState: { values: true, isDirty: true },
      callback: ({ values, isDirty }) => {
        latest = { values, isDirty: !!isDirty };
        clearTimeout(timer);
        timer = setTimeout(flush, SAVE_DELAY_MS);
      },
    });

    if (savedExtraJson.current !== extraJson) {
      savedExtraJson.current = extraJson;
      if (form.formState.isDirty) {
        latest = { values: form.getValues(), isDirty: true };
        timer = setTimeout(flush, SAVE_DELAY_MS);
      }
    }

    const onHide = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onHide);

    return () => {
      unsubscribe();
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onHide);
      flush();
    };
  }, [form, key, status, base, extraJson]);

  const restore = React.useCallback(
    (values: T | undefined = draft?.values) => {
      if (!key || !values) return;
      for (const name of Object.keys(values) as Path<T>[]) {
        form.setValue(name, values[name] as PathValue<T, Path<T>>, {
          shouldDirty: true,
          shouldValidate: true,
        });
      }
      setState({ key, status: "active", draft: null });
    },
    [form, key, draft],
  );

  const discard = React.useCallback(() => {
    if (!key) return;
    useFormDraftStore.getState().removeDraft(key);
    setState({ key, status: "active", draft: null });
  }, [key]);

  /** Call after a successful submit. Stops saving until the next visit. */
  const clear = React.useCallback(() => {
    clearedRef.current = true;
    if (!key) return;
    useFormDraftStore.getState().removeDraft(key);
    setState({ key, status: "cleared", draft: null });
  }, [key]);

  return {
    draft: status === "pending" ? draft : null,
    restore,
    discard,
    clear,
  };
}
