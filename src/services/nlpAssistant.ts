import { Product, Order, Supplier, SmartReorderItem, ABCXYZItem, AnomalyAlert, MarketPrice } from '../types';

export interface NLQueryResponse {
  query: string;
  intent: string;
  title: string;
  summary: string;
  dataPoints?: { label: string; value: string | number; color?: string }[];
  tableData?: { headers: string[]; rows: (string | number)[][] };
  suggestedAction?: { label: string; actionType: string; payload?: any };
  /** Ordered steps shown under "How I figured this out". */
  reasoning?: string[];
  /** Set when the query was too vague - asks the user to pick instead of guessing. */
  clarification?: string;
  /** Tappable chips offering the concrete choices a clarification refers to. */
  suggestions?: string[];
  /** Ready-made next questions rendered as chips under the answer. */
  followUps?: string[];
  /** Populated when "the second one" style phrasing resolved to a real product. */
  resolvedFrom?: string;
}

/** One prior chat turn, used to resolve follow-up references. */
export interface NlpTurn {
  sender: 'user' | 'assistant';
  text: string;
  nlp?: any;
}

/* ------------------------------------------------------------------ *
 * Follow-up reference resolution
 *
 * "yung pangalawa?" / "the second one" / "yung last" only make sense relative
 * to a table the assistant just showed.  These helpers read the most recent
 * assistant answer, pull the requested row out of it, and map that row back to
 * a product so the engine can answer the new intent about that product.
 * ------------------------------------------------------------------ */

/** Ordinal words (English + Filipino) -> zero-based row index. */
const ORDINALS: Record<string, number> = {
  first: 0, una: 0, panguna: 0,
  second: 1, pangalawa: 1, ikalawa: 1, '2nd': 1,
  third: 2, pangatlo: 2, ikatlo: 2, '3rd': 2,
  fourth: 3, 'pang-apat': 3, apat: 3, ikaapat: 3, '4th': 3,
  fifth: 4, panglima: 4, ikalima: 4, lima: 4, '5th': 4,
  last: -1, huli: -1, pinakahuli: -1, pinakadulo: -1
};

/**
 * Detects phrasing that refers back to something already on screen rather than
 * naming a product outright.  Kept deliberately narrow so a genuine product
 * question is never hijacked by the resolver.
 */
function looksLikeReference(q: string): boolean {
  // "yung pangalawa", "yang last", "iyong third", "the second one"
  if (/\b(yung|yang|iyong|iyon|yun|the|that)\s+(pang\w*|ikal\w*|una|first|second|third|fourth|fifth|last|huli|isa)\b/.test(q)) return true;
  // Bare ordinal at the start: "pangalawa?", "second?", "last?"
  if (/^\s*(pang\w*|ikal\w*|first|second|third|fourth|fifth|last|huli)\b/.test(q)) return true;
  // "how about the third", "what about yung isa"
  if (/\b(how about|what about|paano yung|eh yung|ano yung)\b/.test(q)) return true;
  // Pronoun-only follow-ups with no product word: "siya magkano?", "yun?", "ito?"
  if (/^\s*(siya|sya|ito|iyon|yun|yun ba|ito ba|that|it)\b/.test(q)) return true;
  return false;
}

/** Extracts the ordinal index from a reference phrasing, or null. */
function parseOrdinal(q: string): number | null {
  const t = q.toLowerCase();
  for (const [word, idx] of Object.entries(ORDINALS)) {
    if (new RegExp(`\\b${word.replace('-', '\\-')}\\b`).test(t)) return idx;
  }
  // Bare digit: "yung 2?" -> index 1
  const digit = t.match(/\b(\d+)\b/);
  if (digit) return Math.max(0, parseInt(digit[1], 10) - 1);
  return null;
}

/** Finds the most recent assistant answer that actually rendered a table. */
function findReferencableTable(history?: NlpTurn[]) {
  if (!history || history.length === 0) return null;
  for (let i = history.length - 1; i >= 0; i--) {
    const t = history[i];
    if (t && t.sender === 'assistant' && t.nlp?.tableData?.rows?.length) {
      return { nlp: t.nlp, rows: t.nlp.tableData.rows as (string | number)[][] };
    }
  }
  return null;
}

/* ------------------------------------------------------------------ *
 * Product matching
 * ------------------------------------------------------------------ */

interface ProductMatch {
  /** Full product name or SKU appeared verbatim - unambiguous. */
  exact?: Product;
  /**
   * Products tied on the highest number of matching name tokens.  A single
   * entry means the query clearly names one product; several means the query
   * is genuinely ambiguous and the caller should ask which one was meant.
   */
  candidates: Product[];
}

/**
 * Exact name/SKU first, then a token-scoring fallback so a question like
 * "how much is the drill?" still finds "DeWalt 20V MAX Cordless Drill Kit".
 *
 * Scoring matters more than the threshold.  Counting matching tokens (rather
 * than a yes/no "does any word match") is what lets "paracetamol tabs"
 * resolve to the paracetamol even though "tabs" also occurs in the Vitamin C
 * name - two tokens beat one.  A genuine tie, such as "milk" against two milk
 * products, is left ambiguous on purpose so the caller asks instead of
 * silently answering for whichever product happens to sort first.
 */
function matchProduct(q: string, products: Product[]): ProductMatch {
  const exact =
    products.find(p => q.includes(p.name.toLowerCase()) || q.includes(p.sku.toLowerCase())) ||
    products.find(p => q.includes(p.sku.toLowerCase().replace(/-/g, ' ')));

  if (exact) return { exact, candidates: [] };

  const scored: { p: Product; score: number }[] = [];
  for (const p of products) {
    const tokens = p.name
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      // 4 chars, not 5: real distinctive words like "milk" are only 4 letters,
      // and a 5-char floor silently dropped them, answering UNKNOWN instead.
      .filter(t => t.length >= 4);
    let score = 0;
    for (const t of tokens) if (q.includes(t)) score++;
    if (score > 0) scored.push({ p, score });
  }

  if (scored.length === 0) return { candidates: [] };

  const best = Math.max(...scored.map(s => s.score));
  return { candidates: scored.filter(s => s.score === best).map(s => s.p) };
}

export function processOfflineNLQuery(
  queryText: string,
  ctx: {
    products: Product[];
    orders: Order[];
    suppliers: Supplier[];
    reorderPlan: SmartReorderItem[];
    abcMatrix: ABCXYZItem[];
    anomalies: AnomalyAlert[];
    currencySymbol: string;
    /** Offline market benchmarks (pre-seeded reference data, never live). */
    marketPrices?: MarketPrice[];
    /** Prior chat turns, used to resolve "the second one" follow-ups. */
    history?: NlpTurn[];
  }
): NLQueryResponse {
  const q = queryText.toLowerCase().trim();
  const { products, orders, reorderPlan, anomalies, currencySymbol: c, marketPrices = [], history } = ctx;

  /** Peso amount with proper thousands separators, e.g. ₱1,807.71 */
  const money = (n: number) =>
    `${c}${(Number.isFinite(n) ? n : 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const pct = (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(1)}%`;

  /** "24 Oct 2026" - formatted from UTC parts so it never shifts by timezone. */
  const fmtDate = (iso?: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  };

  const marketByProduct = new Map(marketPrices.map(m => [m.productId, m]));

  // Resolve a follow-up reference ("yung pangalawa?") against the last table.
  let referencedProduct: Product | undefined;
  let referencedFrom: string | undefined;
  if (history && history.length > 0) {
    const table = findReferencableTable(history);
    if (table && looksLikeReference(q)) {
      const idx = parseOrdinal(q);
      if (idx !== null && table.rows.length > 0) {
        const rowIdx = idx < 0 ? table.rows.length + idx : idx;
        const row = table.rows[rowIdx];
        if (row) {
          const label = String(row[0]).toLowerCase();
          const found =
            products.find(p => p.name.toLowerCase() === label) ||
            products.find(p => label.includes(p.name.toLowerCase()) || p.name.toLowerCase().includes(label)) ||
            products.find(p => label.includes(p.sku.toLowerCase()));
          if (found) {
            referencedProduct = found;
            referencedFrom = `row ${rowIdx + 1} of the previous answer`;
          }
        }
      }
    }
  }

  /* ---------------------------------------------------------------- *
   * Follow-up reference
   *
   * Fires only when a real product was resolved AND the new message does not
   * itself name one - otherwise "pangalawa" inside a full sentence would be
   * answered with a repeat of the previous table instead of the new question.
   * ---------------------------------------------------------------- */
  if (referencedProduct) {
    const ownMatch = matchProduct(q, products);
    const isBareFollowUp = !ownMatch.exact && ownMatch.candidates.length === 0;
    const mk = marketByProduct.get(referencedProduct.id);

    // Reuse the previous intent so "yung pangalawa?" keeps the same frame.
    const prevIntent = String(findReferencableTable(history)?.nlp?.intent || 'PRODUCT_LOOKUP');

    if (isBareFollowUp && mk && /market|srp|benchmark|presyo|price|magkano|mahal|mura/.test(prevIntent.toLowerCase() + ' ' + q)) {
      const delta = referencedProduct.sellingPrice > 0
        ? ((referencedProduct.sellingPrice - mk.marketAvg) / mk.marketAvg) * 100
        : 0;
      const verdict = delta > 3 ? 'ABOVE benchmark' : delta < -3 ? 'BELOW benchmark' : 'competitively priced';
      return {
        query: queryText,
        intent: 'REFERENCE_RESOLVER',
        title: `Market Position: ${referencedProduct.name}`,
        summary: `Sells at ${money(referencedProduct.sellingPrice)} against a ${money(mk.marketAvg)} benchmark - ${pct(delta)} (${verdict}). Benchmark as of ${fmtDate(mk.capturedAt)}.`,
        resolvedFrom: referencedFrom,
        dataPoints: [
          { label: 'Your Price', value: money(referencedProduct.sellingPrice), color: 'text-white' },
          { label: 'Benchmark', value: money(mk.marketAvg), color: 'text-cyan-400' },
          { label: 'vs Market', value: pct(delta), color: delta > 3 ? 'text-rose-400' : delta < -3 ? 'text-emerald-400' : 'text-emerald-400' }
        ],
        reasoning: [
          `Resolved "the previous item" to ${referencedProduct.name} (${referencedProduct.sku}).`,
          `Loaded the offline benchmark: ${money(mk.marketLow)} / ${money(mk.marketAvg)} / ${money(mk.marketHigh)} - ${mk.source || 'benchmark'}.`,
          `Compared your selling price ${money(referencedProduct.sellingPrice)} against the ${money(mk.marketAvg)} midpoint.`,
          `Difference is ${pct(delta)}, which reads as "${verdict}".`
        ],
        followUps: ['Magkano dapat benta ko?', 'Ano ang market price nito?'],
        suggestedAction: { label: 'View Inventory', actionType: 'NAVIGATE_INVENTORY', payload: { productId: referencedProduct.id } }
      };
    }

    if (isBareFollowUp) {
      const margin = referencedProduct.sellingPrice > 0
        ? ((referencedProduct.sellingPrice - referencedProduct.costPrice) / referencedProduct.sellingPrice) * 100
        : 0;
      return {
        query: queryText,
        intent: 'REFERENCE_RESOLVER',
        title: `Product: ${referencedProduct.name}`,
        summary: `SKU: ${referencedProduct.sku} | In-Stock: ${referencedProduct.stockQuantity} ${referencedProduct.unit} | Margin: ${margin.toFixed(1)}%`,
        resolvedFrom: referencedFrom,
        dataPoints: [
          { label: 'Price', value: money(referencedProduct.sellingPrice), color: 'text-emerald-400' },
          { label: 'Cost', value: money(referencedProduct.costPrice), color: 'text-amber-400' },
          { label: 'Stock', value: `${referencedProduct.stockQuantity} ${referencedProduct.unit}`, color: referencedProduct.stockQuantity <= referencedProduct.minStockLevel ? 'text-red-400' : 'text-emerald-400' }
        ],
        reasoning: [
          `Resolved "the previous item" to ${referencedProduct.name} (${referencedProduct.sku}) using the table from my last answer.`
        ],
        followUps: ['Magkano ito sa market?', 'Overpriced ba ako?'],
        suggestedAction: { label: 'View Inventory', actionType: 'NAVIGATE_INVENTORY', payload: { productId: referencedProduct.id } }
      };
    }
  }

  /*
   * A reference ("yung pangalawa?", "yung last?") that did not resolve.
   *
   * This is the honest failure case: the user pointed at an item that was not
   * actually on screen.  Usually the previous answer held a single row, so
   * there is no second item to point at.  Saying so is far more useful than
   * falling through to "I didn't catch that", which makes it look like the
   * assistant lost the thread entirely.
   */
  if (looksLikeReference(q) && history && history.length > 0) {
    const own = matchProduct(q, products);
    const namesOwnProduct = !!own.exact || own.candidates.length === 1;

    if (!namesOwnProduct) {
      const table = findReferencableTable(history);
      const rowCount = table ? table.rows.length : 0;
      const ordinal = parseOrdinal(q);

      const title = !table
        ? 'Nothing to refer back to'
        : ordinal !== null && ordinal >= rowCount
          ? `I only listed ${rowCount} item${rowCount === 1 ? '' : 's'}`
          : 'I lost track of which item';

      const summary = !table
        ? 'I did not show a list or table before that, so there is nothing to point at. Ask me something that returns items first - for example "ano ang top selling?" - then refer back to it.'
        : ordinal !== null && ordinal >= rowCount
          ? `My previous answer listed ${rowCount} item${rowCount === 1 ? '' : 's'}, so there is no item number ${ordinal + 1}. ${ordinal === 1 ? 'Try "yung una".' : 'Try naming the product instead, or ask again for the full list.'}`
          : `I could not match that reference to a row in my last answer. Try naming the product directly, or ask me again for the list.`;

      return {
        query: queryText,
        intent: 'CLARIFY',
        title,
        summary,
        clarification: 'That reference did not match anything I previously listed.',
        dataPoints: [
          { label: 'Items listed', value: rowCount, color: rowCount > 0 ? 'text-cyan-400' : 'text-slate-400' },
          { label: 'Asked for', value: ordinal !== null ? `#${ordinal + 1}` : '—', color: 'text-amber-400' }
        ],
        suggestions: rowCount > 0
          ? table!.rows.slice(0, 5).map(r => String(r[0]))
          : ['Ano ang top selling?', 'Magkano ang latte sa market?']
      };
    }
  }

  // Small talk first: a greeting used to fall through every intent and dump
  // the inventory overview at the user, which reads as a non-sequitur.
  if (/^(hi+|hey+|hell*o|yo\b|howdy|hola|kumusta|good (morning|afternoon|evening)|thanks?|thank you|salamat)/.test(q)) {
    const isThanks = /thank|salamat/.test(q);
    return {
      query: queryText,
      intent: 'SMALL_TALK',
      title: isThanks ? "You're welcome!" : 'Hello!',
      summary: isThanks
        ? 'Happy to help. Ask me about revenue, top sellers, low stock, expiring batches, or market pricing.'
        : "I'm your offline store analyst. I can answer questions about revenue & profit, top or bottom sellers, low stock & reorders, expiring FEFO batches, any product's price and margin, and how your prices compare to the local market benchmark.",
      dataPoints: [
        { label: 'Try', value: '"market price ng latte"', color: 'text-emerald-400' },
        { label: 'Or', value: '"overpriced ba ako"', color: 'text-rose-400' },
        { label: 'Or', value: '"top selling"', color: 'text-indigo-400' }
      ],
      followUps: ['Magkano ang latte sa market?', 'Ano ang top selling?', 'May low stock ba?'],
      suggestedAction: { label: 'Open Analytics', actionType: 'NAVIGATE_ANALYTICS', payload: { tab: 'overview' } }
    };
  }

  /* ---------------------------------------------------------------- *
   * Market price intents
   *
   * Declared ahead of PRODUCT_LOOKUP on purpose: "market price ng latte"
   * contains the word "latte", so the generic product lookup would swallow it
   * and answer with a plain product card instead of the benchmark analysis.
   * ---------------------------------------------------------------- */

  const wantsMarketData =
    /\bmarket\b|srp|benchmark|competitor|going rate|usual price|standard price|retail price|market rate|presyo sa (labas|merkado|market)/.test(q);

  const wantsPosition =
    /overpric|underpric|price.{0,12}(high|low|expensive|cheap)|mahal ba|mura ba|mas mahal|mas mura|above market|below market|competitive|iba ang presyo|price comparison|compare.{0,15}(price|presyo)|tumaas|babaan|should i (raise|lower)/.test(q);

  const wantsAdvice =
    /(magkano|what|ano ang?|how much).{0,20}(dapat|patas|recommended|suggested|fair)|recommended (retail )?price|what should i (sell|charge)|pricing (advice|recommendation|strategy)|price.{0,8}to sell|ano presyo|magkano.{0,10}benta/.test(q);

  // Which product is the question about?
  const ownMatch = matchProduct(q, products);
  const subject = ownMatch.exact || (ownMatch.candidates.length === 1 ? ownMatch.candidates[0] : referencedProduct);

  if (wantsMarketData || wantsPosition || wantsAdvice) {
    // Ambiguous - several products share a word with the query.  Ask instead
    // of guessing: silently picking one is what makes canned demos feel fake.
    if (!subject && ownMatch.candidates.length > 1) {
      const names = ownMatch.candidates.slice(0, 5).map(p => p.name);
      return {
        query: queryText,
        intent: 'CLARIFY',
        title: 'Which product did you mean?',
        summary: `I found ${ownMatch.candidates.length} products that could match. Pick one and I will pull its market benchmark.`,
        clarification: 'Several products match that wording.',
        suggestions: names,
        dataPoints: [
          { label: 'Matches', value: ownMatch.candidates.length, color: 'text-amber-400' },
          { label: 'Benchmarks', value: marketPrices.length, color: 'text-cyan-400' }
        ]
      };
    }

    if (!subject) {
      // No product in the query and nothing to resolve from - offer the
      // catalog rather than inventing an answer.
      return {
        query: queryText,
        intent: 'CLARIFY',
        title: 'Which item should I price-check?',
        summary: marketPrices.length
          ? `I hold offline benchmarks for ${marketPrices.length} products. Name one (e.g. "latte", "drill", "paracetamol") and I will compare your price against the market.`
          : 'No market benchmark rows are loaded yet.',
        clarification: 'No product was named in your question.',
        suggestions: marketPrices.slice(0, 5).map(m => m.productName),
        dataPoints: [
          { label: 'Benchmarks', value: marketPrices.length, color: 'text-cyan-400' },
          { label: 'Source', value: marketPrices[0]?.source || 'offline seed', color: 'text-indigo-400' }
        ]
      };
    }

    const mk = marketByProduct.get(subject.id);

    if (!mk) {
      // Honest gap: the product exists but no benchmark was seeded for it.
      return {
        query: queryText,
        intent: 'MARKET_PRICE',
        title: `No benchmark for ${subject.name}`,
        summary: `There is no market benchmark row recorded for ${subject.sku}, so I cannot state a market price. I will not guess one - my figures come from the stored offline benchmark table only.`,
        dataPoints: [
          { label: 'Your Price', value: money(subject.sellingPrice), color: 'text-emerald-400' },
          { label: 'Benchmark', value: '—', color: 'text-slate-400' }
        ],
        reasoning: [
          `Looked up ${subject.name} (${subject.sku}) in the market_prices table.`,
          'No row matched, so there is no benchmark to compare against.',
          'Rather than invent a figure, I am reporting the gap.'
        ]
      };
    }

    const delta = subject.sellingPrice > 0
      ? ((subject.sellingPrice - mk.marketAvg) / mk.marketAvg) * 100
      : 0;
    // +/-3% counts as competitive - inside normal local price noise.
    const verdict = delta > 3 ? 'ABOVE market' : delta < -3 ? 'BELOW market' : 'competitively priced';
    const deltaColor = delta > 3 ? 'text-rose-400' : delta < -3 ? 'text-emerald-400' : 'text-emerald-400';
    const band = `${money(mk.marketLow)} – ${money(mk.marketHigh)}`;
    const asOf = fmtDate(mk.capturedAt);

    /* ---- MARKET_PRICE: the raw benchmark figure ---- */
    if (wantsMarketData && !wantsPosition && !wantsAdvice) {
      return {
        query: queryText,
        intent: 'MARKET_PRICE',
        title: `Market Price: ${subject.name}`,
        summary: `Comparable items trade between ${band} in the local market, with ${money(mk.marketAvg)} as the reference midpoint. Your price is ${money(subject.sellingPrice)} (${pct(delta)} vs benchmark). Benchmark as of ${asOf}.`,
        dataPoints: [
          { label: 'Market Avg', value: money(mk.marketAvg), color: 'text-cyan-400' },
          { label: 'Range', value: band, color: 'text-indigo-400' },
          { label: 'Your Price', value: money(subject.sellingPrice), color: 'text-white' }
        ],
        tableData: {
          headers: ['Product', 'Market Avg', 'Your Price', 'Low', 'High', 'vs Market'],
          rows: [[subject.name, money(mk.marketAvg), money(subject.sellingPrice), money(mk.marketLow), money(mk.marketHigh), pct(delta)]]
        },
        reasoning: [
          `Looked up the offline benchmark for ${subject.sku} (source: ${mk.source || 'benchmark'}).`,
          `Observed band: ${money(mk.marketLow)} low, ${money(mk.marketAvg)} midpoint, ${money(mk.marketHigh)} high.`,
          `Your shelf price is ${money(subject.sellingPrice)}, which is ${pct(delta)} from the midpoint.`,
          `These are stored benchmark figures captured ${asOf} - not live scraped quotes, by design (the system is fully offline).`
        ],
        followUps: ['Overpriced ba ako?', 'Magkano dapat benta ko?', 'Ano ang market price nung isa?'],
        suggestedAction: { label: 'View Inventory', actionType: 'NAVIGATE_INVENTORY', payload: { productId: subject.id } }
      };
    }

    /* ---- PRICE_POSITION: over/under priced verdict ---- */
    if (wantsPosition) {
      const gap = subject.sellingPrice - mk.marketAvg;
      return {
        query: queryText,
        intent: 'PRICE_POSITION',
        title: `${subject.name}: ${verdict}`,
        summary: delta > 3
          ? `You are priced ${money(Math.abs(gap))} (${pct(delta)}) ABOVE the ${money(mk.marketAvg)} benchmark. Customers can find comparable items cheaper - consider a review, unless your service or location justifies the premium.`
          : delta < -3
            ? `You are priced ${money(Math.abs(gap))} (${pct(delta)}) BELOW the ${money(mk.marketAvg)} benchmark. You have room to raise while staying competitive.`
            : `You sit within ${pct(delta)} of the ${money(mk.marketAvg)} benchmark - competitively priced, no change needed.`,
        dataPoints: [
          { label: 'vs Market', value: pct(delta), color: deltaColor },
          { label: 'Your Price', value: money(subject.sellingPrice), color: 'text-white' },
          { label: 'Benchmark', value: money(mk.marketAvg), color: 'text-cyan-400' }
        ],
        tableData: {
          headers: ['Product', 'Your Price', 'Benchmark', 'Gap', 'Verdict'],
          rows: [[subject.name, money(subject.sellingPrice), money(mk.marketAvg), `${gap >= 0 ? '+' : '-'}${money(Math.abs(gap))}`, verdict]]
        },
        reasoning: [
          `Pulled the benchmark for ${subject.sku}: midpoint ${money(mk.marketAvg)} (band ${band}).`,
          `Your selling price is ${money(subject.sellingPrice)}.`,
          `Gap = ${money(subject.sellingPrice)} - ${money(mk.marketAvg)} = ${gap >= 0 ? '+' : '-'}${money(Math.abs(gap))}.`,
          `As a percentage that is ${pct(delta)}, so the verdict is "${verdict}".`,
          `Threshold used: within +/-3% counts as competitive.`
        ],
        followUps: ['Magkano dapat benta ko?', 'Ano ang range sa market?'],
        suggestedAction: { label: 'View Inventory', actionType: 'NAVIGATE_INVENTORY', payload: { productId: subject.id } }
      };
    }

    /* ---- PRICING_ADVICE: what the shelf price should be ---- */
    if (wantsAdvice) {
      // Recommend the benchmark midpoint, but never below cost - a benchmark
      // below your cost would otherwise suggest a loss-making price.
      const recommended = Math.max(mk.marketAvg, subject.costPrice * 1.15);
      const recDelta = subject.sellingPrice > 0
        ? ((recommended - subject.sellingPrice) / subject.sellingPrice) * 100
        : 0;
      const currentMargin = subject.sellingPrice > 0
        ? ((subject.sellingPrice - subject.costPrice) / subject.sellingPrice) * 100
        : 0;
      const recMargin = recommended > 0 ? ((recommended - subject.costPrice) / recommended) * 100 : 0;
      const lift = recommended - subject.sellingPrice;

      return {
        query: queryText,
        intent: 'PRICING_ADVICE',
        title: `Suggested Price: ${subject.name}`,
        summary: `A fair shelf price is ${money(recommended)} - the benchmark midpoint${recommended < mk.marketAvg ? ', lifted to stay above your cost floor' : ''}. That is ${pct(recDelta)} from your current ${money(subject.sellingPrice)} and holds a ${recMargin.toFixed(1)}% margin (you are at ${currentMargin.toFixed(1)}% now).`,
        dataPoints: [
          { label: 'Suggested', value: money(recommended), color: 'text-emerald-400' },
          { label: 'Current', value: money(subject.sellingPrice), color: 'text-white' },
          { label: 'Margin', value: `${recMargin.toFixed(1)}%`, color: 'text-cyan-400' }
        ],
        tableData: {
          headers: ['Product', 'Suggested', 'Current', 'Change', 'Margin'],
          rows: [[subject.name, money(recommended), money(subject.sellingPrice), `${lift >= 0 ? '+' : '-'}${money(Math.abs(lift))}`, `${recMargin.toFixed(1)}%`]]
        },
        reasoning: [
          `Cost basis is ${money(subject.costPrice)}; your current price is ${money(subject.sellingPrice)} (${currentMargin.toFixed(1)}% margin).`,
          `Benchmark midpoint is ${money(mk.marketAvg)} within a ${band} band.`,
          recommended < mk.marketAvg
            ? `The midpoint sits below a sustainable margin, so I raised the suggestion to ${money(recommended)} (1.15x cost floor).`
            : `The midpoint is above your cost floor, so ${money(recommended)} is usable as-is.`,
          `That is ${pct(recDelta)} vs your current price at a ${recMargin.toFixed(1)}% margin.`,
          `Benchmark captured ${asOf} - reference figures, not live quotes.`
        ],
        followUps: ['Overpriced ba ako?', 'Magkano ang market price?'],
        suggestedAction: { label: 'View Inventory', actionType: 'NAVIGATE_INVENTORY', payload: { productId: subject.id } }
      };
    }
  }

  // "low in stock" / "running low" must route here too - the greeting
  // promises "low stock alerts", but the old /low stock/ pattern only
  // matched the exact adjacent words.
  if (/low.{0,6}stock|restock|reorder|replenish|out of stock|need to order|buy/.test(q)) {
    const crit = reorderPlan.filter(r => r.stockoutRisk === 'Critical' || r.stockoutRisk === 'High');
    const cost = crit.reduce((acc, x) => acc + x.estimatedCost, 0);
    return {
      query: queryText,
      intent: 'RESTOCK',
      title: 'Smart Reorder Recommendations',
      summary: `Found ${crit.length} items needing replenishment. Est. PO cost: ${money(cost)}.`,
      dataPoints: [
        { label: 'Critical Risk', value: crit.filter(x => x.stockoutRisk === 'Critical').length, color: 'text-red-400' },
        { label: 'High Risk', value: crit.filter(x => x.stockoutRisk === 'High').length, color: 'text-amber-400' },
        { label: 'Total Cost', value: money(cost), color: 'text-cyan-400' }
      ],
      tableData: {
        headers: ['Product', 'SKU', 'Stock', 'Order Qty', 'Risk', 'Vendor'],
        rows: crit.slice(0, 6).map(x => [x.productName, x.sku, x.currentStock, x.recommendedOrderQuantity, x.stockoutRisk, x.supplierName || 'N/A'])
      },
      followUps: ['May expiring batches ba?', 'Ano ang top selling?'],
      suggestedAction: { label: 'Auto-Generate POs', actionType: 'NAVIGATE_PURCHASING', payload: { filter: 'critical' } }
    };
  }

  if (/expir|spoil|perish|waste/.test(q)) {
    const exp = anomalies.filter(a => a.type === 'expiry_risk');
    return {
      query: queryText,
      intent: 'EXPIRY',
      title: 'Perishable Expiry Audit',
      summary: `Identified ${exp.length} batches with approaching/overdue expiration.`,
      dataPoints: [
        { label: 'Expiring Batches', value: exp.length, color: 'text-amber-400' },
        { label: 'Action', value: 'FEFO Clearance', color: 'text-rose-400' }
      ],
      tableData: {
        headers: ['Alert', 'Severity', 'Description', 'Action'],
        rows: exp.slice(0, 5).map(a => [a.title, a.severity.toUpperCase(), a.description, a.suggestedAction])
      },
      suggestedAction: { label: 'View Batches', actionType: 'NAVIGATE_INVENTORY', payload: { view: 'batches' } }
    };
  }

  // Best/worst sellers - the drawer greeting promises "top sellers", so the
  // intent has to exist or every such question silently fell through to the
  // generic overview answer.
  if (/\btop\b|\bbest\b|bestsellers?|popular|worst|slow.?moving|selling|moving/.test(q)) {
    const agg = new Map<string, { name: string; sku: string; units: number; revenue: number }>();
    for (const o of orders) {
      if (o.status !== 'completed') continue;
      for (const i of o.items || []) {
        const cur = agg.get(i.productId) || { name: i.productName, sku: i.sku, units: 0, revenue: 0 };
        cur.units += i.quantity;
        cur.revenue += i.subtotal;
        agg.set(i.productId, cur);
      }
    }
    const sorted = [...agg.values()].sort((a, b) => b.revenue - a.revenue);
    const worstFirst = /worst|slow|not moving|not selling/.test(q);
    const list = worstFirst ? sorted.slice(-5).reverse() : sorted.slice(0, 5);
    const totalRev = sorted.reduce((s, x) => s + x.revenue, 0);
    const share = (x?: { revenue: number }) =>
      x && totalRev > 0 ? `${((x.revenue / totalRev) * 100).toFixed(1)}%` : '0.0%';
    const lead = list[0];

    return {
      query: queryText,
      intent: 'TOP_SELLERS',
      title: worstFirst ? 'Slowest Moving Products' : 'Top Selling Products',
      summary: lead
        ? `${lead.name} leads at ${money(lead.revenue)} (${lead.units} units, ${share(lead)} of all revenue across ${sorted.length} selling SKUs).`
        : 'No completed sales found yet - ring up a transaction in POS first.',
      dataPoints: [
        { label: worstFirst ? 'Slowest SKU' : 'Best SKU', value: lead ? lead.sku : '—', color: 'text-emerald-400' },
        { label: 'Units Sold', value: lead ? lead.units : 0, color: 'text-cyan-400' },
        { label: 'Revenue Share', value: share(lead), color: 'text-indigo-400' }
      ],
      tableData: {
        headers: ['Product', 'Revenue', 'Units', 'Share'],
        rows: list.map(x => [x.name, money(x.revenue), x.units, share(x)])
      },
      followUps: ['Magkano market price nung pinakamahal?', 'May low stock ba?'],
      suggestedAction: { label: 'Open Analytics', actionType: 'NAVIGATE_ANALYTICS', payload: { tab: 'overview' } }
    };
  }

  if (/revenue|sale|profit|margin|income/.test(q)) {
    const done = orders.filter(o => o.status === 'completed');
    const rev = done.reduce((acc, o) => acc + o.totalAmount, 0);
    let cost = 0;
    done.forEach(o => o.items?.forEach(i => { cost += (i.costPrice || 0) * i.quantity; }));
    const profit = rev - cost;
    const margin = rev > 0 ? (profit / rev) * 100 : 0;
    return {
      query: queryText,
      intent: 'REVENUE',
      title: 'Sales & Profit Overview',
      summary: `Gross revenue is ${money(rev)} with ${margin.toFixed(1)}% margin across ${done.length} completed transactions.`,
      dataPoints: [
        { label: 'Revenue', value: money(rev), color: 'text-emerald-400' },
        { label: 'Gross Profit', value: money(profit), color: 'text-cyan-400' },
        { label: 'Margin', value: `${margin.toFixed(1)}%`, color: 'text-indigo-400' }
      ],
      suggestedAction: { label: 'Open Analytics', actionType: 'NAVIGATE_ANALYTICS', payload: { tab: 'overview' } }
    };
  }

  // Product lookup.  If several products share a word with the query, ask
  // which one instead of answering for whichever happens to sort first.
  if (ownMatch.exact || ownMatch.candidates.length >= 1) {
    if (!ownMatch.exact && ownMatch.candidates.length > 1) {
      const names = ownMatch.candidates.slice(0, 5).map(p => p.name);
      return {
        query: queryText,
        intent: 'CLARIFY',
        title: 'Which product did you mean?',
        summary: `I found ${ownMatch.candidates.length} products matching that wording. Pick one and I will show its price, cost and stock.`,
        clarification: 'Several products match that wording.',
        suggestions: names
      };
    }

    const match = (ownMatch.exact || ownMatch.candidates[0]) as Product;
    const margin = match.sellingPrice > 0 ? ((match.sellingPrice - match.costPrice) / match.sellingPrice) * 100 : 0;
    const mk = marketByProduct.get(match.id);

    return {
      query: queryText,
      intent: 'PRODUCT_LOOKUP',
      title: `Product: ${match.name}`,
      summary: `SKU: ${match.sku} | In-Stock: ${match.stockQuantity} ${match.unit} | Margin: ${margin.toFixed(1)}%${mk ? ` | Market: ${money(mk.marketAvg)}` : ''}`,
      dataPoints: [
        { label: 'Price', value: money(match.sellingPrice), color: 'text-emerald-400' },
        { label: 'Cost', value: money(match.costPrice), color: 'text-amber-400' },
        { label: 'Stock', value: `${match.stockQuantity} ${match.unit}`, color: match.stockQuantity <= match.minStockLevel ? 'text-red-400' : 'text-emerald-400' }
      ],
      followUps: mk
        ? ['Magkano ito sa market?', 'Overpriced ba ako?', 'Magkano dapat benta ko?']
        : ['Ano ang top selling?', 'May low stock ba?'],
      suggestedAction: { label: 'View Inventory', actionType: 'NAVIGATE_INVENTORY', payload: { productId: match.id } }
    };
  }

  // Inventory stats only when the user explicitly asks for an overview -
  // this used to be the catch-all, so any unmatched question (even "hello")
  // answered with SKU counts.
  if (/overview|summary|status|how'?s? (the |my |a )?(store|business|shop|inventory)|how (is |are )?(the |my |a )?(store|business|shop|inventory)|how am i doing|dashboard|valuation|inventory value|stock value/.test(q)) {
    const totalVal = products.reduce((acc, p) => acc + (p.stockQuantity * p.costPrice), 0);
    const lowCount = products.filter(p => p.stockQuantity <= p.minStockLevel).length;
    return {
      query: queryText,
      intent: 'OVERVIEW',
      title: 'Store Overview',
      summary: `Managing ${products.length} SKUs (${money(totalVal)} valuation). ${lowCount} items low.`,
      dataPoints: [
        { label: 'Catalog SKUs', value: products.length, color: 'text-cyan-400' },
        { label: 'Stock Value', value: money(totalVal), color: 'text-emerald-400' },
        { label: 'Low Stock', value: lowCount, color: lowCount > 0 ? 'text-amber-400' : 'text-emerald-400' }
      ],
      suggestedAction: { label: 'Explore Analytics', actionType: 'NAVIGATE_ANALYTICS', payload: { tab: 'overview' } }
    };
  }

  // Nothing matched - say so honestly and show what the assistant can do,
  // instead of answering with unrelated statistics.
  return {
    query: queryText,
    intent: 'UNKNOWN',
    title: "I didn't quite catch that",
    summary: `I could not match "${queryText.trim()}" to anything in the local tables. I answer best to questions about revenue, profit, top sellers, low stock, reorders, expiring batches, market pricing, or a specific product - try its name, "how much is the drill?", or "magkano ang latte sa market?".`,
    dataPoints: [
      { label: 'Try', value: '"market price ng latte"', color: 'text-emerald-400' },
      { label: 'Or', value: '"overpriced ba ako"', color: 'text-rose-400' },
      { label: 'Or', value: '"top selling"', color: 'text-indigo-400' }
    ],
    suggestions: ['Magkano ang latte sa market?', 'Overpriced ba ako sa drill?', 'Ano ang top selling?', 'May low stock ba?'],
    suggestedAction: { label: 'Open Analytics', actionType: 'NAVIGATE_ANALYTICS', payload: { tab: 'overview' } }
  };
}
