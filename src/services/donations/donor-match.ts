import { isPlaceholderEmail } from "@/auth/placeholder-email";

export interface DonorCandidate {
  id: string;
  email: string;
  emailVerified: boolean;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function matchDonor(
  payerEmail: string,
  candidates: readonly DonorCandidate[],
): string | null {
  const email = normalizeEmail(payerEmail);
  if (!email || isPlaceholderEmail(email)) return null;
  const donor = candidates.find(
    (candidate) =>
      candidate.emailVerified && normalizeEmail(candidate.email) === email,
  );
  return donor?.id ?? null;
}
