interface NativeBiometricPlugin {
  isAvailable?: () => Promise<{
    available?: boolean;
    hasStrongBiometric?: boolean;
    hasDeviceCredential?: boolean;
    statusText?: string;
  }>;
  authenticate?: (opts?: {
    title?: string;
    subtitle?: string;
  }) => Promise<{
    ok?: boolean;
    cancelled?: boolean;
    error?: string;
  }>;
}

interface CapacitorBiometricWindow {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    Plugins?: {
      FinansialQuuBiometric?: NativeBiometricPlugin;
    };
  };
}

export interface BiometricAvailability {
  available: boolean;
  hasStrongBiometric: boolean;
  hasDeviceCredential: boolean;
  statusText: string;
}

export interface BiometricAuthResult {
  ok: boolean;
  cancelled: boolean;
  error: string;
}

function getBiometricPlugin(): NativeBiometricPlugin | null {
  if (typeof window === 'undefined') return null;
  const win = window as CapacitorBiometricWindow;
  if (!win.Capacitor?.isNativePlatform?.()) return null;
  return win.Capacitor.Plugins?.FinansialQuuBiometric || null;
}

export function isBiometricBridgeSupported(): boolean {
  return Boolean(getBiometricPlugin());
}

export async function checkBiometricAvailability(): Promise<BiometricAvailability> {
  const plugin = getBiometricPlugin();
  if (!plugin?.isAvailable) {
    return {
      available: false,
      hasStrongBiometric: false,
      hasDeviceCredential: false,
      statusText: 'Kunci sidik jari & pola HP tersedia di aplikasi Android (APK).',
    };
  }
  try {
    const res = await plugin.isAvailable();
    const hasStrongBiometric = Boolean(res?.hasStrongBiometric);
    const hasDeviceCredential = Boolean(res?.hasDeviceCredential);
    return {
      available: Boolean(res?.available),
      hasStrongBiometric,
      hasDeviceCredential,
      statusText: String(
        res?.statusText ||
          (res?.available
            ? 'Sidik jari dan/atau pola/PIN layar HP siap digunakan.'
            : 'Aktifkan sidik jari atau kunci layar HP di Pengaturan Android terlebih dahulu.')
      ),
    };
  } catch {
    return {
      available: false,
      hasStrongBiometric: false,
      hasDeviceCredential: false,
      statusText: 'Gagal memeriksa dukungan sidik jari & kunci layar HP.',
    };
  }
}

export async function authenticateWithDeviceLock(
  title = 'Buka FinansialQuu',
  subtitle = 'Gunakan sidik jari atau pola/PIN layar HP Anda'
): Promise<BiometricAuthResult> {
  const plugin = getBiometricPlugin();
  if (!plugin?.authenticate) {
    return {
      ok: false,
      cancelled: false,
      error: 'Fitur sidik jari & pola HP hanya aktif pada APK Android.',
    };
  }
  try {
    const res = await plugin.authenticate({ title, subtitle });
    return {
      ok: Boolean(res?.ok),
      cancelled: Boolean(res?.cancelled),
      error: String(res?.error || ''),
    };
  } catch (err) {
    return {
      ok: false,
      cancelled: false,
      error: err instanceof Error ? err.message : 'Verifikasi perangkat gagal.',
    };
  }
}
