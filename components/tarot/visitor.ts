/** Stable anonymous id of the visitor, used as the seed of the card of the day. */
export function visitorId(): string {
  try {
    let id = localStorage.getItem("erz_vid");
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem("erz_vid", id);
    }
    return id;
  } catch {
    return "anon";
  }
}
