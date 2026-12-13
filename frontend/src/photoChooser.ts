import {requireOptionalNativeModule} from 'expo-modules-core';

export type NativePhotoAsset = {
  uri: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  width: number;
  height: number;
  exif?: Record<string, unknown> | null;
};

export type NativeChooserResult = {
  canceled: boolean;
  assets: NativePhotoAsset[];
  rejectedCount: number;
  overflow: number;
};

type PhotoChooserNative = {
  pickImages(limit: number, title: string): Promise<NativeChooserResult>;
};

export function getPhotoChooser(): PhotoChooserNative | null {
  try {
    return requireOptionalNativeModule<PhotoChooserNative>('PhotoChooser');
  } catch {
    return null;
  }
}
