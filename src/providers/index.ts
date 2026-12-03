import type { ProviderId } from '../types/music';
import { AudiusProvider } from './AudiusProvider';
import type { MusicProvider } from './MusicProvider';
import { YouTubeEmbedProvider } from './YouTubeEmbedProvider';

export type { MusicProvider } from './MusicProvider';
export { ProviderError } from './MusicProvider';
export { AudiusProvider } from './AudiusProvider';
export { isYouTubeConfigured, YouTubeEmbedProvider } from './YouTubeEmbedProvider';

let audiusProvider: AudiusProvider | null = null;
let youtubeProvider: YouTubeEmbedProvider | null = null;

/** Central provider accessor so future licensed providers can be added cleanly. */
export function getMusicProvider(id: ProviderId = 'audius'): MusicProvider {
  if (id === 'youtube') {
    if (!youtubeProvider) youtubeProvider = new YouTubeEmbedProvider();
    return youtubeProvider;
  }
  if (!audiusProvider) {
    audiusProvider = new AudiusProvider();
  }
  return audiusProvider;
}
