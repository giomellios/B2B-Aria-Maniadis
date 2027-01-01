"use client";

import { useRouter } from "next/navigation";
import { startTransition } from "react";
import { ErrorMessage } from "@/components/shared/error-message";
import { useLocale } from "@/lib/i18n/provider";

/** A page failed: the header and footer stay. */
export default function PageError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  const retry = () =>
    // reset() alone renders the same failed server response again, so load a new one with it
    startTransition(() => {
      router.refresh();
      reset();
    });
  return <ErrorMessage error={error} locale={useLocale()} retry={retry} />;
}
