import { Suspense } from "react";
import { confirmEmailAddressChange } from "@/features/account/server";
import { requireActiveCustomer } from "@/features/auth/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Button } from "@/design-system";
import { Link } from "@/lib/i18n/navigation";
import { errorText } from "@/lib/i18n/error-text";
import { getT } from "@/lib/i18n/server";

async function VerifyEmailContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [resolvedParams, dict] = await Promise.all([searchParams, getT()]);
  const t = dict.account.verifyEmail;
  const tokenParam = resolvedParams.token;
  const token = Array.isArray(tokenParam) ? tokenParam[0] : tokenParam;

  if (!token) {
    return (
      <Card className="max-w-md mx-auto">
        <CardHeader>
          <CardTitle>
            <h1>{t.invalidTitle}</h1>
          </CardTitle>
          <CardDescription>{t.invalidText}</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-4">{t.invalidHelp}</p>
          <Button asChild>
            <Link href="/account/profile">{t.goToProfile}</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Vendure confirms the change only for a signed-in customer; sign-in comes back here.
  await requireActiveCustomer(`/account/verify-email?token=${encodeURIComponent(token)}`);

  let updateResult;
  try {
    updateResult = await confirmEmailAddressChange(token);
  } catch {
    updateResult = null;
  }

  if (!updateResult) {
    return (
      <Card className="max-w-md mx-auto">
        <CardHeader>
          <CardTitle>
            <h1>{t.errorTitle}</h1>
          </CardTitle>
          <CardDescription>{t.errorText}</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-4">{t.errorHelp}</p>
          <Button asChild>
            <Link href="/account/profile">{t.goToProfile}</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (updateResult.__typename === "Success") {
    return (
      <Card className="max-w-md mx-auto">
        <CardHeader>
          <CardTitle>
            <h1>{t.successTitle}</h1>
          </CardTitle>
          <CardDescription>{t.successText}</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-4">{t.successHelp}</p>
          <Button asChild>
            <Link href="/account/profile">{t.goToProfile}</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="max-w-md mx-auto">
      <CardHeader>
        <CardTitle>
          <h1>{t.failedTitle}</h1>
        </CardTitle>
        <CardDescription>{errorText(updateResult, dict, t.failedText)}</CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground mb-4">{t.failedHelp}</p>
        <Button asChild>
          <Link href="/account/profile">{t.goToProfile}</Link>
        </Button>
      </CardContent>
    </Card>
  );
}

async function VerifyingCard() {
  const t = (await getT()).account.verifyEmail;
  return (
    <Card className="max-w-md mx-auto">
      <CardHeader>
        <CardTitle>
          <h1>{t.verifying}</h1>
        </CardTitle>
        <CardDescription>{t.verifyingText}</CardDescription>
      </CardHeader>
    </Card>
  );
}

export default async function VerifyEmailPage({
  searchParams,
}: PageProps<"/[locale]/account/verify-email">) {
  return (
    <div>
      <Suspense fallback={<VerifyingCard />}>
        <VerifyEmailContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
