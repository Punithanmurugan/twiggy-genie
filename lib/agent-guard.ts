// Code checks around the model. The prompt asks; these enforce.
export const saidYes = (m: string) =>
  /^\s*(yes|yeah|yep|confirm|haan|go ahead|place (it|the order))([\s,]*(please|confirm large order))?[\s.!]*$/i.test(m) || saidLargeYes(m);
export const saidLargeYes = (m: string) => /^\s*(yes[\s,]*)?confirm large order[\s.!]*$/i.test(m);

const ALLERGENS = ["peanut", "tree_nut", "dairy", "gluten", "soy", "egg", "shellfish"];
/** Allergies typed in chat are added to the profile's list for this conversation. */
export function mentionedAllergens(messages: string[]): string[] {
  const text = messages.join(". ").toLowerCase().replace(/tree[ -]?nuts?/g, "tree_nut");
  const clauses = text.match(/(allergic to|allergy to|no|without)\s+[a-z_ ,]+|[a-z_]+[ -](allergy|free)/g) ?? [];
  return ALLERGENS.filter((a) => clauses.some((c) => new RegExp(`\\b${a}s?\\b`).test(c)));
}
