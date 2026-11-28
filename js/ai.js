// Reads a food label photo with Claude and returns the details to pre-fill the item form.
//
// The app calls the Claude API straight from the phone with your own API key, which is
// kept on this device only (never in shared or backup files). Plain fetch is used rather
// than the Anthropic SDK because the app has no build step to bundle it with.

const API_URL = 'https://api.anthropic.com/v1/messages';
const API_VERSION = '2026-10-21';

export const MODELS = {
  'claude-haiku-5-5': 'Claude Haiku 5.5 (fastest, about 0.03p a photo)',
  'claude-sonnet-5-5': 'Claude Sonnet 5.5 (about 0.5p a photo)',
};
export const DEFAULT_MODEL = 'claude-haiku-5-5';
// Server-side fallback (retry on another model if a request is declined) isn't offered on Haiku.
const FALLBACK_MODELS = new Set(['claude-sonnet-5-5']);

export class AiError extends Error {
  constructor(message, status = 0, apiMessage = '') {
    super(message);
    this.status = status;
    this.apiMessage = apiMessage;
  }
}

function schema(types) {
  return {
    type: 'object',
    additionalProperties: false,
    required: ['readable', 'name', 'brand', 'type', 'quantity', 'unit', 'expiry', 'expiry_kind', 'notes'],
    properties: {
      readable: { type: 'boolean', description: 'false if the photo shows no food or label you can read' },
      name: { type: 'string', description: 'Short product name a person would use, e.g. "Semi-skimmed milk"' },
      brand: { type: 'string', description: 'Brand or shop, or empty' },
      type: { type: 'string', enum: types },
      quantity: { type: 'string', description: 'Pack size number only, e.g. "2" or "500", or empty' },
      unit: { type: 'string', description: 'Unit for quantity: g, kg, ml, L, pcs, pack, or empty' },
      expiry: { type: 'string', description: 'Use-by or best-before date as YYYY-MM-DD, or empty if none is visible' },
      expiry_kind: { type: 'string', enum: ['use_by', 'best_before', ''] },
      notes: { type: 'string', description: 'Storage advice worth keeping, e.g. "Once opened use within 3 days", or empty' },
    },
  };
}

function prompt(today) {
  return `This is a photo of a food or drink item, usually its label, taken to add it to a home fridge/freezer/pantry inventory.
Read the label and fill in the fields. Today is ${today}.
- Dates on UK and European labels are day first: 03/11 is 3 November. If the year is missing, pick the next date on or after today that fits, unless the label suggests otherwise.
- If both a use-by and a best-before date are shown, use the use-by date.
- For "type", pick the closest category from the list.
- For wine and spirits, put the vintage year in the name (e.g. "Rioja Reserva 2018") and the region, grape and producer in notes.
- Leave a field empty rather than guess when it isn't on the label.`;
}

function explainHttp(status, body) {
  const msg = body?.error?.message || '';
  if (status === 401 || status === 403) return 'The Claude API key wasn\'t accepted. Check it in Settings.';
  if (status === 429) return 'Claude is busy or your usage limit was reached. Try again in a minute.';
  if (status === 400 && /credit|billing|balance/i.test(msg)) return 'Your Claude API account is out of credit. Top it up at console.anthropic.com.';
  if (status >= 500) return 'Claude is unavailable right now. Try again shortly.';
  return `Claude returned an error (${status}${msg ? `: ${msg}` : ''}).`;
}

/** Sends a Messages API request; resolves with the response once it's known to be OK. */
async function post(body, apiKey, model, offlineMessage, signal) {
  const headers = {
    'content-type': 'application/json',
    'x-api-key': apiKey,
    'anthropic-version': API_VERSION,
    // Required for calls made from a browser. The key stays on this device; it is only ever
    // sent to api.anthropic.com.
    'anthropic-dangerous-direct-browser-access': 'true',
  };
  if (FALLBACK_MODELS.has(model)) {
    body.fallbacks = 'default';
    headers['anthropic-beta'] = 'server-side-fallback-2026-07-01';
  }
  let res;
  try {
    res = await fetch(API_URL, { method: 'POST', headers, body: JSON.stringify(body), signal });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new AiError(offlineMessage);
  }
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new AiError(explainHttp(res.status, data), res.status, data?.error?.message || '');
  }
  return res;
}

/**
 * @param {string} imageBase64  JPEG, base64 without the data: prefix
 * @param {{ apiKey: string, model: string, types: string[] }} opts
 */
export async function readLabel(imageBase64, { apiKey, model, types }) {
  if (!apiKey) throw new AiError('Add your Claude API key in Settings to read labels automatically.');
  const now = new Date();
  const today = new Date(now - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
  const body = {
    model,
    max_tokens: 4000,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: schema(types) } },
    messages: [{
      role: 'user',
      content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: imageBase64 } },
        { type: 'text', text: prompt(today) },
      ],
    }],
  };
  const res = await post(body, apiKey, model, 'No connection to Claude. Fill in the details yourself, or try again when online.');
  const data = await res.json().catch(() => null);
  if (!data) throw new AiError('Claude\'s answer couldn\'t be understood. Try again.');

  if (data.stop_reason === 'refusal') throw new AiError('Claude declined to read this photo. Fill in the details yourself.');
  if (data.stop_reason === 'max_tokens') throw new AiError('Claude\'s answer was cut short. Try again.');
  const text = data.content?.find((b) => b.type === 'text')?.text;
  let out;
  try {
    out = JSON.parse(text);
  } catch {
    throw new AiError('Claude\'s answer couldn\'t be understood. Try again.');
  }
  if (!out.readable) throw new AiError('Claude couldn\'t find a readable label in that photo. Try again closer, or fill it in yourself.');
  if (out.expiry && !/^\d{4}-\d{2}-\d{2}$/.test(out.expiry)) out.expiry = '';
  return out;
}


// Web search runs on Anthropic's side. The newer tool version (which filters results before
// Claude reads them) is offered on Sonnet; Haiku uses the standard version.
const SEARCH_TOOL = {
  'claude-sonnet-5-5': 'web_search_20260209',
  'claude-haiku-5-5': 'web_search_20250305',
};

/**
 * One turn of a conversation, streamed so the answer appears as it's written.
 * @param {{ apiKey: string, model: string, system: string, messages: object[], webSearch?: boolean,
 *           onText: (soFar: string) => void, onStatus?: (text: string) => void, signal?: AbortSignal }} opts
 * @returns {Promise<{ text: string, sources: { url: string, title: string }[], searched: boolean }>}
 */
export async function chat({ apiKey, model, system, messages, webSearch = false, onText, onStatus = () => {}, signal }) {
  if (!apiKey) throw new AiError('Add your Claude API key in Settings to chat about your kitchen.');
  const body = {
    model,
    max_tokens: 16000,
    stream: true,
    cache_control: { type: 'ephemeral' }, // the inventory is resent each turn; cache it
    system,
    messages,
  };
  const searchTool = webSearch && SEARCH_TOOL[model];
  if (searchTool) {
    body.tools = [{ type: searchTool, name: 'web_search', max_uses: 3, user_location: { type: 'approximate', country: 'GB' } }];
  }

  let res;
  try {
    res = await post(body, apiKey, model, 'No connection to Claude. Try again when you\'re online.', signal);
  } catch (err) {
    // If web search is switched off for this API account, answer without it rather than fail.
    if (!searchTool || !(err instanceof AiError) || err.status !== 400 || !/search|tool/i.test(err.apiMessage)) throw err;
    delete body.tools;
    res = await post(body, apiKey, model, 'No connection to Claude. Try again when you\'re online.', signal);
    onStatus('Web search isn\'t available on this API key, so this answer is from Claude\'s own knowledge.');
  }

  // Server-sent events: blank-line separated, each with a "data: {json}" line.
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  const queries = new Map(); // block index -> partial JSON of a search's input
  const sources = new Map(); // url -> title, for pages Claude actually cited
  let buf = '';
  let text = '';
  let stop = '';
  let searched = false;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += value;
    let cut;
    while ((cut = buf.indexOf('\n\n')) >= 0) {
      const event = buf.slice(0, cut);
      buf = buf.slice(cut + 2);
      const line = event.split('\n').find((l) => l.startsWith('data:'));
      if (!line) continue;
      let ev;
      try { ev = JSON.parse(line.slice(5)); } catch { continue; }
      const block = ev.content_block;
      if (ev.type === 'content_block_start' && block?.type === 'server_tool_use') {
        searched = true;
        queries.set(ev.index, '');
        onStatus('Searching the web…');
      } else if (ev.type === 'content_block_delta' && ev.delta?.type === 'input_json_delta' && queries.has(ev.index)) {
        queries.set(ev.index, queries.get(ev.index) + ev.delta.partial_json);
      } else if (ev.type === 'content_block_stop' && queries.has(ev.index)) {
        try {
          const q = JSON.parse(queries.get(ev.index) || '{}').query;
          if (q) onStatus(`Searching the web for “${q}”…`);
        } catch { /* keep the generic status */ }
        queries.delete(ev.index);
      } else if (ev.type === 'content_block_start' && block?.type === 'web_search_tool_result') {
        onStatus(Array.isArray(block.content) ? 'Reading the results…' : 'The search didn\'t work; answering without it.');
      } else if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta') {
        text += ev.delta.text;
        onText(text);
      } else if (ev.type === 'content_block_delta' && ev.delta?.type === 'citations_delta') {
        const c = ev.delta.citation;
        if (c?.url && !sources.has(c.url)) sources.set(c.url, c.title || c.url);
      } else if (ev.type === 'message_delta' && ev.delta?.stop_reason) {
        stop = ev.delta.stop_reason;
      } else if (ev.type === 'error') {
        throw new AiError(ev.error?.type === 'overloaded_error'
          ? 'Claude is busy right now. Try again in a moment.'
          : `Claude stopped with an error${ev.error?.message ? `: ${ev.error.message}` : ''}.`);
      }
    }
  }
  if (stop === 'refusal') throw new AiError('Claude declined to answer that. Try asking another way.');
  if (stop === 'max_tokens') text += '\n\n(Answer cut short.)';
  if (stop === 'pause_turn') text += '\n\n(Claude stopped searching part-way. Ask again to carry on.)';
  if (!text.trim()) throw new AiError('Claude didn\'t answer. Try again.');
  return { text, sources: [...sources].map(([url, title]) => ({ url, title })).slice(0, 6), searched };
}
