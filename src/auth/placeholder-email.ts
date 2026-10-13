export function isPlaceholderEmail(email: string) {
  return /\.placeholder\.invalid$/i.test(email.trim());
}

export function verifiedEmailOf(user: {
  email: string;
  emailVerified: boolean;
}): string | null {
  return user.emailVerified && !isPlaceholderEmail(user.email)
    ? user.email
    : null;
}
