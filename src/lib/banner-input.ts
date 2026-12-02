export function validMobileImage(value: unknown): boolean {
  return value == null || value === "" || (typeof value === "string" && value.length <= 2048
    && value.startsWith("/") && !value.startsWith("//") && !/[\\?#\u0000-\u0020]/.test(value));
}
