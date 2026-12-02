export async function enableNotifications() { throw Error('Enable phone notifications in Expo Go or the Android app.'); }
export function useNativeReminders() { return { available: false, message: 'Phone notifications are configured on Android.', dismissAlarm: async () => {} }; }
