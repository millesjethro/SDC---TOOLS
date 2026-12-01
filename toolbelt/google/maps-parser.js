function parseMapsReviewDates(body) {
  // Accept Google's anti-XSSI prefix, including whitespace/newlines.
  const data = JSON.parse(body.replace(/^\s*\)\s*\]\s*\}\s*'\s*/, ''));
  const results = [];
  function walk(node) {
    if (!Array.isArray(node)) return;
    const meta = node[1], author = meta?.[4]?.[5];
    if (typeof node[0] === 'string' && Array.isArray(meta) && Number.isSafeInteger(meta[2]) && meta[2] >= 946684800000000 && meta[2] < 4102444800000000 && typeof author?.[0] === 'string' && typeof author?.[3] === 'string' && Array.isArray(node[2]?.[0])) {
      results.push({id:node[0], author:author[0], contributor:author[3], timestamp:meta[2], relative:meta[6], text:node[2]?.[15]?.[0]?.[0] || ''});
      return;
    }
    node.forEach(walk);
  }
  walk(data);
  return results;
}
if (typeof module !== 'undefined') module.exports = parseMapsReviewDates;
