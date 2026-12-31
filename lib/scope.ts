// Scope is relative to a verified source phrase. A change of predicate starts
// a new group. Coordinated objects inherit the predicate until that boundary.
const boundary =
  /\b(?:but(?: also)?|however|and then)\b|(?:,\s*|\band\s+)(?=(?:only|with|maybe|perhaps|we|you|please|if|add|include|allow|keep|use|show|build|require|support|exclude|skip|remove|omit|not|no|do|don['’]t)\b)/gi;
export function clause(sentence: string, quote: string) {
  return (
    sentence.split(boundary).find((part) => part.includes(quote)) ?? sentence
  );
}
export const negative =
  /\b(?:no|without|exclude|skip|remove|omit|never|not(?! only\b)|don['’]t|do not(?! only\b)|won['’]t|isn['’]t|doesn['’]t|can['’]t|cannot|except|neither|nor)\b/i;
export const retain =
  /\b(?:do not|don['’]t|must not|should not|never)\s+(?:remove|omit|exclude|delete|drop|skip)\b/i;
export const doubtScope =
  /\b(?:(?:don['’]t|do not|not|cannot|can['’]t)\s+(?:yet\s+)?(?:know|think|decide|say|sure|certain|clear|decided|confirmed|have (?:a |the )?budget)|whether|undecided|unsure)\b/i;
export const history =
  /\b(?:old|prior|previous|former)\b.*\b(?:had|was|used|did|supported|included)\b/i;
export function polarity(sentence: string, quote: string) {
  const group = clause(sentence, quote);
  if (
    /\bno longer (?:need|want|require)\b/i.test(group) &&
    !doubtScope.test(group)
  )
    return "negative";
  if (
    /without (?:contacting|asking|help from|relying on)/i.test(group) &&
    /\b(?:change|upload|update|edit|manage)\b/i.test(quote) &&
    !negative.test(group.split(/without/i)[0])
  )
    return "positive";

  if (doubtScope.test(group)) return "unknown";
  const begin = group.indexOf(quote),
    end = begin + quote.length;
  const cue = negative.exec(group);
  if (!cue) return "positive";
  if (begin < 0 || (group === sentence && sentence.split(boundary).length > 1))
    return "unknown";
  // A following adjunct cannot negate its head. A postposed predicate
  // ("search is not needed") can, so leave that subject unresolved.
  if (end <= cue.index) {
    const suffix = group.slice(cue.index);
    if (
      /^(?:not|never)\s+(?:required|needed|wanted|included|allowed)\b/i.test(
        suffix,
      )
    )
      return "negative";
    if (
      /^(?:without|except|no|neither)\b/i.test(suffix) ||
      /\b(?:must|should|does|do|will|can)\s*$/i.test(group.slice(0, cue.index))
    )
      return "positive";
    return "unknown";
  }
  if (retain.exec(group)?.index === cue.index) return "retain";
  if (/^(?:don['’]t|do not) have\b/i.test(group.slice(cue.index)))
    return "unknown";
  // A candidate spanning a positive request and a restriction isn't atomic.
  if (
    begin < cue.index &&
    /\b(?:with|without|except|no|neither)\b/i.test(group.slice(cue.index)) &&
    /\b(?:include|want|build|need|support)\b/i.test(quote)
  )
    return "unknown";
  const tail = group.slice(cue.index + cue[0].length);
  if (
    /\b(?:without|except|not|don['’]t|remove|skip|exclude|never)\b/i.test(tail)
  )
    return "unknown";
  return "negative";
}
