const normalize = (value = "") => String(value).trim().replace(/\s+/g, " ").toLocaleLowerCase();

export function rankSearchEntries(entries, query) {
  const needle = normalize(query);
  if (!needle) return [];

  return entries
    .map((entry, order) => {
      const title = normalize(entry.title);
      const body = normalize(entry.text);
      let rank = Number.POSITIVE_INFINITY;
      let matchPosition = Number.POSITIVE_INFINITY;

      if (title === needle) rank = 0;
      else if (title.startsWith(needle)) rank = 1;
      else {
        const wordPosition = title.split(" ").findIndex((word) => word.startsWith(needle));
        if (wordPosition >= 0) {
          rank = 2;
          matchPosition = wordPosition;
        } else {
          matchPosition = title.indexOf(needle);
          if (matchPosition >= 0) rank = 3;
          else {
            matchPosition = body.indexOf(needle);
            if (matchPosition >= 0) rank = 4;
          }
        }
      }

      return { entry, order, rank, matchPosition, titleLength: title.length };
    })
    .filter((item) => Number.isFinite(item.rank))
    .sort((a, b) =>
      a.rank - b.rank ||
      a.matchPosition - b.matchPosition ||
      a.titleLength - b.titleLength ||
      a.order - b.order,
    )
    .map(({ entry }) => entry);
}
