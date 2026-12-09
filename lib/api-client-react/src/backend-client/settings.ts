/** App preferences stored with the database (currently the theme). */

import { apiCall } from "../adapter";

export interface Preferences {
  device_id: string;
  theme: string;
  updated_at: string;
}

export function getPreferences(): Promise<Preferences> {
  return apiCall<Preferences>("get_preferences");
}

export function savePreferences(theme: string): Promise<Preferences> {
  return apiCall<Preferences>("save_preferences", { theme });
}
