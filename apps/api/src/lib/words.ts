const STOP_WORDS = new Set([
  "the","a","an","and","or","but","if","then","so","to","of","in","on","at","for",
  "with","is","are","was","were","be","been","am","i","you","he","she","it","we",
  "they","me","my","your","this","that","these","those","as","from","by","not",
  "no","yes","do","does","did","have","has","had","will","would","can","could",
  "just","like","up","out","get","got","all","what","when","who","how","why"
]);

export function topWords(texts: string[], limit = 20) {
  const counts = new Map<string, number>();

  for (const text of texts) {
    const words = text
      .toLowerCase()
      .replace(/https?:\/\/\S+/g, " ")
      .replace(/[^a-z0-9'\s]/g, " ")
      .split(/\s+/);

    for (const word of words) {
      if (word.length < 3 || word.length > 24) continue;
      if (STOP_WORDS.has(word)) continue;
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }

  return [...counts.entries()]
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}
