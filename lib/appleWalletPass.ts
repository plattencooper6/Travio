import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import { Itinerary } from '../types/itinerary';
import { User } from '../types/user';
import { TripPassCardModel, buildLegacyPassModelFromItinerary } from './tripPass';
import { canUseOptionalLocalBackend, normaliseOptionalLocalUrl } from './localBackend';

declare const process: {
  env?: {
    EXPO_PUBLIC_WALLET_PASS_URL?: string;
    EXPO_PUBLIC_TRIPADVISOR_PROXY_URL?: string;
  };
};

export const APPLE_WALLET_PREMIUM_MESSAGE = 'Apple Wallet exports require Premium.';

export type AppleWalletPassResponse =
  | {
      status: 200;
      fileName: string;
      mimeType: 'application/vnd.apple.pkpass';
      contentsBase64: string;
    }
  | {
      status: 403;
      message: typeof APPLE_WALLET_PREMIUM_MESSAGE;
    };

function safeFileName(value: string) {
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  return cleaned || 'travio-trip';
}

function configuredWalletPassEndpoint() {
  const explicitUrl = normaliseOptionalLocalUrl(process.env?.EXPO_PUBLIC_WALLET_PASS_URL?.trim());
  if (explicitUrl) return explicitUrl;

  const tripadvisorProxy = normaliseOptionalLocalUrl(process.env?.EXPO_PUBLIC_TRIPADVISOR_PROXY_URL?.trim());
  if (tripadvisorProxy) {
    return tripadvisorProxy.replace(/\/tripadvisor\/?$/, '/apple-wallet/pass');
  }

  return 'http://localhost:8787/apple-wallet/pass';
}

async function walletPassEndpoint() {
  const endpoint = configuredWalletPassEndpoint();
  return (await canUseOptionalLocalBackend(endpoint)) ? endpoint : undefined;
}

function arrayBufferToBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;

  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }

  if (typeof btoa !== 'function') {
    throw new Error('Travio could not encode the Apple Wallet pass on this device.');
  }

  return btoa(binary);
}

export async function requestAppleWalletPass(
  user: User | null | undefined,
  itinerary: Itinerary,
  passModel: TripPassCardModel = buildLegacyPassModelFromItinerary(itinerary)
): Promise<AppleWalletPassResponse> {
  if (!user?.isPremium) {
    return {
      status: 403,
      message: APPLE_WALLET_PREMIUM_MESSAGE,
    };
  }

  const endpoint = await walletPassEndpoint();
  if (!endpoint) {
    throw new Error('Apple Wallet export needs the Travio local backend. The rest of the app can keep running without it.');
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/vnd.apple.pkpass, application/json',
    },
    body: JSON.stringify({ user, itinerary, passModel }),
  });

  if (response.status === 403) {
    return {
      status: 403,
      message: APPLE_WALLET_PREMIUM_MESSAGE,
    };
  }

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null) as { message?: string } | null;
    throw new Error(errorBody?.message || 'Apple Wallet pass generation failed.');
  }

  const contentsBase64 = arrayBufferToBase64(await response.arrayBuffer());

  return {
    status: 200,
    fileName: `${safeFileName(passModel.heading || itinerary.destination)}-travio.pkpass`,
    mimeType: 'application/vnd.apple.pkpass',
    contentsBase64,
  };
}

export async function writeAppleWalletPassFile(pass: Extract<AppleWalletPassResponse, { status: 200 }>) {
  if (Platform.OS === 'web') {
    return null;
  }

  const directory = FileSystem.documentDirectory;
  if (!directory) {
    throw new Error('Travio could not access local storage for Apple Wallet export.');
  }

  const fileUri = `${directory}${pass.fileName}`;
  await FileSystem.writeAsStringAsync(fileUri, pass.contentsBase64, { encoding: FileSystem.EncodingType.Base64 });
  return fileUri;
}
