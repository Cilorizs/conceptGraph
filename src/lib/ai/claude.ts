import Anthropic from '@anthropic-ai/sdk';
import { PROPOSAL_SCHEMA } from './proposal';
import type { Model } from './settings';

/** An error told to the user. */
export class AiError extends Error { name = 'AiError'; }

type Request = { key: string; model: Model; system: string; message: string; signal: AbortSignal; /** Receives all that is written so far. */ onText: (text: string) => void };

const ADDRESS = 'https://api.anthropic.com';
const MAX_TOKENS = 64000;

/** Returns the JSON written by Claude. The browser calls the API itself: the key goes nowhere else. */
export async function askClaude({ key, model, system, message, signal, onText }: Request): Promise<string> {
    const client = new Anthropic({ apiKey: key, baseURL: ADDRESS, dangerouslyAllowBrowser: true });
    try {
        const stream = client.beta.messages.stream({
            model: model.id,
            max_tokens: MAX_TOKENS,
            system,
            messages: [{ role: 'user', content: message }],
            output_config: { effort: 'medium', format: { type: 'json_schema', schema: PROPOSAL_SCHEMA } },
            // Harmless requests are sometimes declined: another model then answers.
            ...(model.hasFallback && { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const })
        }, { signal });
        stream.on('text', (_, text) => onText(text));
        const { content, stop_reason } = await stream.finalMessage();
        if (stop_reason === 'refusal') throw new AiError('Claude a refusé cette demande.');
        if (stop_reason === 'max_tokens') throw new AiError("La réponse était trop longue et a été coupée. Le graphe n'a pas changé : demandez moins de nœuds à la fois.");
        if (stop_reason === 'model_context_window_exceeded') throw new AiError('Le graphe est trop grand pour ce modèle : envoyez seulement le sous-graphe de la sélection.');
        if (stop_reason !== 'end_turn') throw new AiError("Claude n'a pas terminé sa réponse. Le graphe n'a pas changé : réessayez.");
        // What comes before a change of model was not finished.
        const start = content.findLastIndex(({ type }) => type === 'fallback') + 1;
        return content.slice(start).findLast((block) => block.type === 'text')?.text ?? '';
    } catch (cause) {
        throw await explain(cause);
    }
}

async function explain(cause: unknown): Promise<unknown> {
    if (cause instanceof Anthropic.APIUserAbortError) return cause;
    if (cause instanceof Anthropic.AuthenticationError) return new AiError('La clé est refusée par Anthropic. Vérifiez-la, ou créez-en une autre.');
    if (cause instanceof Anthropic.PermissionDeniedError) return new AiError("Cette clé n'a pas accès à ce modèle.");
    if (cause instanceof Anthropic.RateLimitError) return new AiError('Trop de demandes pour cette clé : réessayez dans un moment.');
    if (cause instanceof Anthropic.APIConnectionError) return explainConnection(cause);
    // Such as a lack of credits, or a graph that is too long: the API tells it in English.
    if (cause instanceof Anthropic.APIError) return new AiError(`Anthropic a renvoyé une erreur${cause.status ? ` ${cause.status}` : ''} : ${(cause.error as any)?.error?.message ?? cause.message}`, { cause });
    return cause;
}

/** The browser does not say why a request failed. Another one, whose answer it would not let us read, tells whether the site can be reached at all. */
async function explainConnection(cause: Error) {
    const isReachable = await fetch(ADDRESS, { mode: 'no-cors', signal: AbortSignal.timeout(5000) }).then(() => true, () => false);
    const reason = !navigator.onLine ? "l'ordinateur est hors ligne"
        : isReachable ? 'la connexion a été coupée, ou sa réponse a été bloquée'
        : `le navigateur n'atteint pas ${new URL(ADDRESS).host}. Une extension, un pare-feu ou un VPN le bloque peut-être`;
    const detail = cause.cause instanceof Error ? cause.cause.message : cause.message;
    return new AiError(`Impossible de joindre Anthropic : ${reason}. Détail : ${detail}`, { cause });
}
