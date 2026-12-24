/**
 * The site registry: per-service identity knowledge, one adapter per service
 * (the same knowledge-as-data pattern as tidy-rules.ts). An adapter answers
 * "is this host yours?" and "what's the native content id in this URL?", and
 * from the id derives the canonical URL and the cache-identity key — so every
 * spelling of one video (watch, youtu.be, shorts, live, embed, music.,
 * nocookie, nested redirects) collapses to ONE identity.
 *
 * Extraction is WHATWG-URL based, nested-redirect aware, and percent-decode
 * tolerant — no regex URL parsing. Adding a service (spotify, vimeo, …) is
 * one more adapter entry.
 *
 * Also exported standalone as `@adriangalilea/utils/url/sites`: this module
 * is dependency-free (no linkifyjs, no tracking dataset), so libraries that
 * only need content identity (a video id from any URL spelling) can import
 * it without pulling the full url module's weight.
 */

export interface SiteAdapter {
	/** The service name, and the prefix of its identity keys ("youtube"). */
	name: string;
	/** Whether this (lowercased, www-less) host belongs to the service. */
	matches(host: string): boolean;
	/** The service's native content id in this URL, or null. */
	id(url: URL): string | null;
	/** The canonical URL for a content id. */
	canonicalUrl(id: string): string;
	/** The cache-identity key for a content id ("youtube:dQw4w9WgXcQ"). */
	key(id: string): string;
}

// ── youtube ─────────────────────────────────────────────────────────────────

const YOUTUBE_ID = /^[a-zA-Z0-9_-]{11}$/;
const YOUTUBE_PATH_KINDS = new Set(["embed", "v", "shorts", "live"]);

function isYouTubeHost(host: string): boolean {
	return (
		host === "youtube.com" ||
		host.endsWith(".youtube.com") ||
		host === "youtube-nocookie.com" ||
		host.endsWith(".youtube-nocookie.com")
	);
}

function validYouTubeId(value: string | null | undefined): string | null {
	return value && YOUTUBE_ID.test(value) ? value : null;
}

function youtubeIdFromUrl(url: URL): string | null {
	const host = url.hostname.toLowerCase().replace(/^www\./, "");

	if (host === "youtu.be") {
		return validYouTubeId(pathParts(url)[0]);
	}
	if (!isYouTubeHost(host)) return null;

	const queryId = validYouTubeId(
		url.searchParams.get("v") ?? url.searchParams.get("video_id"),
	);
	if (queryId) return queryId;

	const [kind, id] = pathParts(url);
	if (YOUTUBE_PATH_KINDS.has(kind)) {
		const pathId = validYouTubeId(id);
		if (pathId) return pathId;
	}

	// Redirect wrappers (attribution_link?u=/watch%3Fv%3D…, redirect?q=…): the
	// nested value may be relative, so resolve it against the outer URL.
	for (const param of ["u", "url", "q"]) {
		const nested = url.searchParams.get(param);
		if (!nested) continue;
		let nestedUrl: URL;
		try {
			nestedUrl = new URL(nested, url);
		} catch {
			continue;
		}
		if (nestedUrl.href === url.href) continue;
		const nestedId = youtubeIdFromUrl(nestedUrl);
		if (nestedId) return nestedId;
	}

	return null;
}

const youtube: SiteAdapter = {
	name: "youtube",
	matches: (host) => host === "youtu.be" || isYouTubeHost(host),
	id: youtubeIdFromUrl,
	canonicalUrl: (id) => `https://www.youtube.com/watch?v=${id}`,
	key: (id) => `youtube:${id}`,
};

/**
 * The 11-char video id from ANY YouTube URL spelling or a bare id; null if
 * the input isn't one. Percent-encoded input gets one decode attempt so a
 * copied-from-HTML link still resolves.
 */
export function youtubeVideoId(input: string): string | null {
	const trimmed = input.trim();
	if (YOUTUBE_ID.test(trimmed)) return trimmed;

	for (const candidate of [trimmed, safeDecode(trimmed)]) {
		const url = parseLoose(candidate);
		if (url) {
			const id = youtubeIdFromUrl(url);
			if (id) return id;
		}
	}
	return null;
}

/**
 * A BARE token as a video id, strictly validated: the 11-char shape alone also
 * matches ordinary words ("regressions"), so a bare id must additionally carry
 * base64 noise - a DIGIT or MIXED CASE. A dash/underscore alone does NOT
 * qualify: hyphenated English ("author-only", "worker-side") is 11 chars often
 * enough to hijack prose. Real ids lacking both signals are ~0.02% rare; a URL
 * spelling never needs this (use {@link youtubeVideoId}). This is THE gate for
 * treating loose chat text as a video: fail it and the text is words, not an
 * id - do not engage. Callers additionally scope WHERE it runs (xtldr: only
 * when the whole message is the one token, never a paragraph scan).
 */
export function bareYoutubeVideoId(input: string): string | null {
	const trimmed = input.trim();
	if (!YOUTUBE_ID.test(trimmed)) return null;
	const noisy =
		/[0-9]/.test(trimmed) || (/[a-z]/.test(trimmed) && /[A-Z]/.test(trimmed));
	return noisy ? trimmed : null;
}

/** The canonical watch URL for a video id or any YouTube URL spelling; null if neither. */
export function youtubeUrl(idOrUrl: string): string | null {
	const id = youtubeVideoId(idOrUrl);
	return id ? youtube.canonicalUrl(id) : null;
}

/**
 * A public thumbnail URL for a video id or any YouTube URL spelling; null if
 * neither. Uses `hqdefault`, which exists for every valid video (unlike
 * `maxresdefault`, which 404s for many).
 */
export function youtubeThumbnailUrl(idOrUrl: string): string | null {
	const id = youtubeVideoId(idOrUrl);
	return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;
}

/**
 * Add or replace the playhead offset (`t=90s`) on a YouTube video URL,
 * preserving the URL's shape and other params. A bare id gets the canonical
 * watch URL first. Non-video input is returned unchanged.
 */
export function youtubeTimestampUrl(idOrUrl: string, seconds: number): string {
	if (!youtubeVideoId(idOrUrl)) return idOrUrl;
	const source = YOUTUBE_ID.test(idOrUrl.trim())
		? youtube.canonicalUrl(idOrUrl.trim())
		: idOrUrl;
	const offset = Number.isFinite(seconds)
		? Math.max(0, Math.floor(seconds))
		: 0;
	try {
		const url = new URL(source);
		if (url.protocol !== "http:" && url.protocol !== "https:") return idOrUrl;
		url.searchParams.set("t", `${offset}s`);
		return url.toString();
	} catch {
		return idOrUrl;
	}
}

// ── reddit ──────────────────────────────────────────────────────────────────

const REDDIT_ID = /^[a-z0-9]+$/i;

function isRedditHost(host: string): boolean {
	return host === "reddit.com" || host.endsWith(".reddit.com");
}

/**
 * A post is `1abcde`, a comment under it `1abcde/k2xyz9`: two things a person
 * can share, so two identities. A share link (`/r/x/s/…`) names neither until
 * Reddit redirects it, so it has no id.
 */
function redditIdFromUrl(url: URL): string | null {
	const host = url.hostname.toLowerCase().replace(/^www\./, "");
	const parts = pathParts(url);
	// The community or person a post stands under says nothing of which post it is.
	const [kind, post, , comment] =
		host === "redd.it"
			? ["comments", parts[0]]
			: ["r", "u", "user"].includes(parts[0])
				? parts.slice(2)
				: parts;
	if (kind !== "comments" && kind !== "gallery") return null;
	if (!post || !REDDIT_ID.test(post)) return null;
	return (
		comment && REDDIT_ID.test(comment) ? `${post}/${comment}` : post
	).toLowerCase();
}

const reddit: SiteAdapter = {
	name: "reddit",
	// i.redd.it and v.redd.it serve files, not posts.
	matches: (host) => host === "redd.it" || isRedditHost(host),
	id: redditIdFromUrl,
	canonicalUrl: (id) =>
		`https://www.reddit.com/comments/${id.replace("/", "/comment/")}/`,
	key: (id) => `reddit:${id}`,
};

// ── the registry ────────────────────────────────────────────────────────────

export const SITES: readonly SiteAdapter[] = [youtube, reddit];

/** The adapter owning this (lowercased, www-less) host, or null. */
export function siteFor(host: string): SiteAdapter | null {
	return SITES.find((s) => s.matches(host)) ?? null;
}

// ── internals ───────────────────────────────────────────────────────────────

/** @internal The path's parts, empty ones dropped, each percent-decoded where it can be. */
export function pathParts(url: URL): string[] {
	return url.pathname.split("/").filter(Boolean).map(safeDecode);
}

function parseLoose(input: string): URL | null {
	try {
		return new URL(input);
	} catch {
		try {
			return new URL(`https://${input}`);
		} catch {
			return null;
		}
	}
}

function safeDecode(input: string): string {
	try {
		return decodeURIComponent(input);
	} catch {
		return input;
	}
}
