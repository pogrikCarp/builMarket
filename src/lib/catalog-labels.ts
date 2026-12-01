// Corrections for storefront labels only. The source mirror and its identifiers stay intact.
export function catalogLabel(value: string) {
  return value.replace(/уголоки/gi, "уголки");
}
