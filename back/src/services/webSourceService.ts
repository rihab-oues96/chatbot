import dns from 'dns/promises';
import net from 'net';
import { AppError } from '../middleware/errorHandler';
import { HTTP_STATUS } from '../config/constants';

const MAX_REDIRECTS = 3;
const MAX_BYTES = 5 * 1024 * 1024;
const TIMEOUT_MS = 15_000;

const isPrivateIPv4 = (address: string): boolean => {
  const [a, b] = address.split('.').map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    a >= 224
  );
};

const isPrivateAddress = (address: string): boolean => {
  if (net.isIPv4(address)) {
    return isPrivateIPv4(address);
  }

  const lower = address.toLowerCase();
  const mapped = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) {
    return isPrivateIPv4(mapped[1]);
  }

  return lower === '::' || lower === '::1' || /^f[cd]/.test(lower) || /^fe[89ab]/.test(lower);
};

// The server fetches the URL itself, so refuse anything that points at the
// local machine or the internal network.
const assertPublicUrl = async (rawUrl: string): Promise<URL> => {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new AppError(HTTP_STATUS.BAD_REQUEST, 'Enter a valid URL, including http:// or https://');
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new AppError(HTTP_STATUS.BAD_REQUEST, 'Only http and https URLs are supported');
  }

  const hostname = url.hostname.replace(/^\[|\]$/g, '');
  let addresses: string[];
  try {
    addresses = net.isIP(hostname)
      ? [hostname]
      : (await dns.lookup(hostname, { all: true })).map((entry) => entry.address);
  } catch {
    throw new AppError(HTTP_STATUS.BAD_REQUEST, `Could not resolve ${url.hostname}`);
  }

  if (!addresses.length || addresses.some(isPrivateAddress)) {
    throw new AppError(HTTP_STATUS.BAD_REQUEST, 'This URL points to a private or local address and cannot be fetched');
  }

  return url;
};

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

const decodeEntities = (text: string): string =>
  text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code[0] === '#') {
      const point = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(point) && point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : whole;
    }
    return ENTITIES[code.toLowerCase()] ?? whole;
  });

export const htmlToText = (html: string): { title: string; text: string } => {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeEntities(titleMatch[1]).replace(/\s+/g, ' ').trim() : '';

  const text = decodeEntities(
    html
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<(script|style|noscript|svg|head|template|iframe)\b[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<\/(p|div|section|article|li|tr|h[1-6]|table|ul|ol|header|footer|blockquote)>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/[ \t\r\f\v]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { title, text };
};

export const webSourceService = {
  fetchPage: async (rawUrl: string): Promise<{ url: string; title: string; text: string }> => {
    let url = await assertPublicUrl(rawUrl.trim());
    let response: Response | undefined;

    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      try {
        response = await fetch(url, {
          redirect: 'manual',
          signal: AbortSignal.timeout(TIMEOUT_MS),
          headers: { 'User-Agent': 'KnowledgeBaseFetcher/1.0', Accept: 'text/html,text/plain;q=0.9' },
        });
      } catch (error) {
        throw new AppError(
          HTTP_STATUS.BAD_REQUEST,
          `Could not fetch the page: ${error instanceof Error ? error.message : 'request failed'}`
        );
      }

      if (response.status < 300 || response.status >= 400) {
        break;
      }

      const location = response.headers.get('location');
      if (!location || hop === MAX_REDIRECTS) {
        throw new AppError(HTTP_STATUS.BAD_REQUEST, 'The page redirects too many times');
      }

      // Every hop is checked again, so a redirect cannot lead inside the network.
      url = await assertPublicUrl(new URL(location, url).toString());
    }

    if (!response || !response.ok) {
      throw new AppError(HTTP_STATUS.BAD_REQUEST, `The page responded with status ${response?.status ?? 'unknown'}`);
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    const isHtml = contentType.includes('html');
    if (!isHtml && !contentType.startsWith('text/')) {
      throw new AppError(HTTP_STATUS.BAD_REQUEST, 'Only web pages and plain text can be imported from a URL');
    }

    if (Number(response.headers.get('content-length') || 0) > MAX_BYTES) {
      throw new AppError(HTTP_STATUS.BAD_REQUEST, 'The page is larger than 5 MB');
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length > MAX_BYTES) {
      throw new AppError(HTTP_STATUS.BAD_REQUEST, 'The page is larger than 5 MB');
    }

    const body = buffer.toString('utf-8');
    const { title, text } = isHtml ? htmlToText(body) : { title: '', text: body.trim() };

    if (!text) {
      throw new AppError(HTTP_STATUS.BAD_REQUEST, 'No readable text was found on this page');
    }

    return { url: url.toString(), title, text };
  },
};
