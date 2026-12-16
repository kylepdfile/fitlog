// Which country the phone is set to (e.g. 'ZA'), used to suggest foods people there actually eat.
import { getLocales } from 'expo-localization';

export const deviceRegion = (): string | null => getLocales()[0]?.regionCode ?? null;
