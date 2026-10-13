/** True for the stand-in addresses given to accounts that have no real email. */
export function isPlaceholderEmail(email: string) {
  return /\.placeholder\.invalid$/i.test(email.trim());
}
