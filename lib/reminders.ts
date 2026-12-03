// Local reminders: scheduled on the phone, no server or push keys.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Href, router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { planReminders } from './reminderPlan';
import { billOpen, refreshBills } from './bill';
import { refreshLicenses } from './vehicles/license';

/** Reschedules the next 28 days and the license reminders. ask=true shows the permission prompt (after a saved trip
 * or a car added by plate); false only refreshes. */
export async function syncReminders(ask: boolean) {
  if (Platform.OS === 'web') return;
  try {
    // the registry check runs even without notification permission: the vehicles screen shows the date too
    const vehicles = await refreshLicenses({ fetchImpl: fetch, get: (k) => AsyncStorage.getItem(k), set: (k, v) => AsyncStorage.setItem(k, v) });
    const licenses = vehicles.flatMap((v) => (v.licenseUntil ? [{ name: v.name, until: v.licenseUntil }] : []));
    // the paid counts first, so a bill everyone paid gets no nudge
    const trips = (await refreshBills({ fetchImpl: fetch, get: (k) => AsyncStorage.getItem(k), set: (k, v) => AsyncStorage.setItem(k, v) })) ?? [];
    const bills = trips.filter((t) => billOpen(t, Date.now())).map((t) => ({ to: t.to ?? '', sharedAt: t.timestamp }));
    const last = trips.filter((t) => t.to).sort((a, b) => b.timestamp - a.timestamp)[0];
    // Android 13 shows the permission prompt only once a channel exists
    if (Platform.OS === 'android')
      await Notifications.setNotificationChannelAsync('reminders', { name: 'תזכורות', importance: Notifications.AndroidImportance.DEFAULT });
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted' && ask) ({ status } = await Notifications.requestPermissionsAsync());
    if (status !== 'granted') return;
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const r of planReminders(new Date(), 28, licenses, bills, last && { to: last.to!, cost: last.totalCost }))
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
