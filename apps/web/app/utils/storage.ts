import { randomUUID } from 'node:crypto';

import { Files } from 'files-sdk';
import { neon } from 'files-sdk/neon';

import { forgetDeletedPhotos, getDeletedPhotos, type TImage, type TStoredImage } from './db';

let files: Files | undefined;

// Created on the first use: the build has no storage variables
export const getFiles = () => (files ??= new Files({ adapter: neon({ bucket: 'uploads' }) }));

// Always under a new key, so that a failed save never alters the current image
export async function storeImage(folder: 'avatars' | 'bikes' | 'traces', { data, type }: TImage) {
  const key = `${folder}/${randomUUID()}`;
  await getFiles().upload(key, data, { contentType: type });

  return { key, type };
}

// A file left behind is harmless: never worth failing the request
export async function deleteImage(key: string | null | undefined) {
  if (!key) return;

  await getFiles()
    .delete(key)
    .catch((err) => console.error(`Deleting the image ${key} failed`, err));
}

// The files of the photos deleted, alone or with their trace. Those that fail are left to the next
// call: never worth failing the caller
export async function purgeDeletedPhotos() {
  try {
    const photos = await getDeletedPhotos();
    if (photos.length === 0) return;

    const { errors = [] } = await getFiles().delete(
      photos.flatMap(({ key, thumbnailKey }) => [key, thumbnailKey]),
    );
    if (errors.length > 0) console.error('Deleting photos failed', errors);
    const failed = new Set(errors.map(({ key }) => key));
    await forgetDeletedPhotos(
      photos
        .filter(({ key, thumbnailKey }) => !failed.has(key) && !failed.has(thumbnailKey))
        .map(({ id }) => id),
    );
  } catch (err) {
    console.error('Deleting photos failed', err);
  }
}

// Uploads the image, saves it, then deletes the file no longer used: the previous one, or the new
// one when `save` finds no row to update. Returns whether it was found
export async function replaceImage(
  folder: 'avatars' | 'bikes',
  image: TImage | null,
  save: (stored: TStoredImage | null) => Promise<{ previousKey: string | null } | undefined>,
) {
  const stored = image && (await storeImage(folder, image));
  const saved = await save(stored);
  await deleteImage(saved ? saved.previousKey : stored?.key);

  return !!saved;
}

export async function loadImage({ key, type }: TStoredImage): Promise<TImage> {
  const file = await getFiles().download(key);

  return { data: Buffer.from(await file.arrayBuffer()), type };
}
