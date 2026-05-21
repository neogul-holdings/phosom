// Shared `?page=&size=&...` query suffix builder used by every paged
// listing endpoint across the online façade (frames / assets / photos).
//
// Each domain previously inlined its own URLSearchParams plumbing; the
// three copies differed only in trivial ways (empty-value skipping,
// repeated keys for sort arrays). Centralizing keeps behavior identical
// across domains and lets a future query convention change land in
// one place.
//
// Semantics:
//  - `page` / `size` numeric coercion + omission when undefined.
//  - `extra` accepts string | string[] | undefined. undefined and the
//    empty string are skipped so call sites can pass optional values
//    without conditional guards. Array values become repeated params
//    (`?sort=A&sort=B`), which is how Spring expects multi-key sort to
//    be transmitted.
//  - Returns "" when nothing is set so the caller can always
//    concatenate the suffix directly to a path.

export function pageQuery(
  p: { page?: number; size?: number },
  extra: Record<string, string | string[] | undefined> = {},
): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(extra)) {
    if (v === undefined) continue;
    if (Array.isArray(v)) {
      for (const item of v) {
        if (item !== undefined && item !== '') qs.append(k, item);
      }
    } else if (v !== '') {
      qs.set(k, v);
    }
  }
  if (p.page !== undefined) qs.set('page', String(p.page));
  if (p.size !== undefined) qs.set('size', String(p.size));
  const s = qs.toString();
  return s ? `?${s}` : '';
}
