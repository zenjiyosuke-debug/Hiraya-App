import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, isFirebaseClientConfigured } from '../firebase';

export interface PushStatusResult {
  supported: boolean;
  permission: NotificationPermission | 'unsupported';
  enabled: boolean;
  message: string;
}

export async function getPushCapabilityStatus(): Promise<{
  supported: boolean;
  permission: NotificationPermission | 'unsupported';
}> {
  const supported =
    typeof window !== 'undefined' && 'Notification' in window;

  return {
    supported,
    permission:
      typeof window !== 'undefined' && 'Notification' in window
        ? Notification.permission
        : 'unsupported',
  };
}

export async function enableWebPushForUser(
  uid: string
): Promise<PushStatusResult> {
  const cap = await getPushCapabilityStatus();

  if (!cap.supported) {
    return {
      ...cap,
      enabled: false,
      message:
        'Browser notifications are not supported by this browser or context.',
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return {
      supported: true,
      permission,
      enabled: false,
      message:
        permission === 'denied'
          ? 'Browser notification permission is blocked. Enable notifications in browser site settings.'
          : 'Notification permission prompt was dismissed.',
    };
  }

  if (isFirebaseClientConfigured()) {
    const userRef = doc(db, 'users', uid);
    const dirRef = doc(db, 'memberDirectory', uid);
    const userSnap = await getDoc(userRef);

    if (userSnap.exists()) {
      const currentData = userSnap.data();
      const existingPrefs =
        (currentData.notificationPrefs as Record<string, boolean> | undefined) ??
        {};
      const batch = writeBatch(db);
      batch.update(userRef, {
        notificationPrefs: {
          groupChat: existingPrefs.groupChat ?? true,
          directMessages: existingPrefs.directMessages ?? true,
          announcements: existingPrefs.announcements ?? true,
          pushEnabled: true,
        },
        updatedAt: serverTimestamp(),
      });
      batch.update(dirRef, {
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    }
  }

  return {
    supported: true,
    permission,
    enabled: true,
    message: 'Real-time browser & Cloud Firestore notifications are active.',
  };
}
