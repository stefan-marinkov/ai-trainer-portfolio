function norm(s){
  return s.toLowerCase()
    .normalize('NFD').replace(/\p{Diacritic}/gu,'')
    .replace(/['’]/g,'')
    .replace(/[^a-z0-9\s]/g,' ')
    .replace(/\s+/g,' ')
    .trim();
}
function canonicalize(s){
  let t = norm(s);
  for(const r of window.PHRASE_MAP) t = t.replace(r.from, r.to);
  return t.replace(/\s+/g,' ').trim();
}
function tokens(s){
  return canonicalize(s).split(/\s+/).filter(Boolean);
}
function buildIndex(src, aliases, keywords){
  const normalizedIndex = {};
  const searchItems = {};
  for(const [cat, qaMap] of Object.entries(src)){
    normalizedIndex[cat] = {};
    searchItems[cat] = [];
    for(const [q, ans] of Object.entries(qaMap)){
      const aliasList = (aliases[cat] && aliases[cat][q]) ? aliases[cat][q] : [];
      const kwList = (keywords[cat] && keywords[cat][q]) ? keywords[cat][q] : [];
      const forms = [q, ...aliasList];
      for(const form of forms){
        const key = canonicalize(form);
        normalizedIndex[cat][key] = ans;
      }
      const bag = new Set([
        ...tokens(q),
        ...aliasList.flatMap(tokens),
        ...kwList.map(k=>canonicalize(k))
      ]);
      searchItems[cat].push({ q, answer: ans, bag });
    }
  }
  return { normalizedIndex, searchItems };
}
function findAnswer(query, category, normalizedIndex, searchItems){
  const cat = (category||'').toLowerCase();
  const byCat = normalizedIndex[cat] || {};
  const qKey = canonicalize(query);
  if(byCat[qKey]) return byCat[qKey];
  const items = searchItems[cat] || [];
  const qTokens = new Set(tokens(query));
  let best=null, bestScore=0;
  for(const it of items){
    let hits=0;
    for(const t of qTokens) if(it.bag.has(t)) hits++;
    if(hits>bestScore){ best=it; bestScore=hits; }
  }
  if(best && bestScore>=1) return best.answer;
  return null;
}
