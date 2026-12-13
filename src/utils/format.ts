const nf = new Intl.NumberFormat("en-US");

export function formatNumber(value: number) {
  return nf.format(value);
}

export function formatCount(count: number, singular: string, plural: string) {
  return `${nf.format(count)} ${count === 1 ? singular : plural}`;
}
