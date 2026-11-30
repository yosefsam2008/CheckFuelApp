// Local reminders: scheduled on the phone, no server or push keys.
import * as Notifications from 'expo-notifications';
import { Href, router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { planReminders } from './reminderPlan';

/** Reschedules the next 60 days. ask=true shows the permission prompt (after a saved trip); false only refreshes. */
export async function syncReminders(ask: boolean) {
  if (Platform.OS === 'web') return;
  try {
    // Android 13 shows the permission prompt only once a channel exists
    if (Platform.OS === 'android')
      await Notifications.setNotificationChannelAsync('reminders', { name: 'תזכורות', importance: Notifications.AndroidImportance.DEFAULT });
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted' && ask) ({ status } = await Notifications.requestPermissionsAsync());
    if (status !== 'granted') return;
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const r of planReminders(new Date()))
      await Notifications.scheduleNotificationAsync({
        content: { body: r.body, data: { url: r.url } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: 'reminders' },
      });
  } catch {}
}

/** Root layout: refresh the schedule on launch, and open the reminder's screen when it is tapped. */
export function useReminders(ready: boolean) {
  useEffect(() => {
    if (!ready || Platform.OS === 'web') return;
    syncReminders(false);
    const open = (r: Notifications.NotificationResponse | null) => {
      const url = r?.notification.request.content.data?.url;
      if (typeof url === 'string') router.push(url as Href);
    };
    Notifications.getLastNotificationResponseAsync().then(open).catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [ready]);
}
