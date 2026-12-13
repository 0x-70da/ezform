import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function PublicNotFound() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col items-start gap-4 px-4 py-16 sm:py-24">
      <h1 className="text-3xl font-semibold tracking-tight">
        This form is not available
      </h1>
      <p className="text-muted-foreground">
        The link may be incorrect, or the form is not currently accepting
        responses.
      </p>
      <Link href="/" className={buttonVariants({ variant: "outline" })}>
        FormFlow home
      </Link>
    </main>
  );
}
