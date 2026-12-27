// Copies the avatars and bike photos still in the database to the object storage. Can be run again:
// only the ones without a key are copied. The database ones are kept, see the README
import pg from 'pg';

import { deleteImage, getFiles, storeImage } from '../app/utils/storage.ts';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
let failed = 0;

for (const { table, folder, name } of [
  { table: 'users', folder: 'avatars', name: 'avatar' },
  { table: 'bikes', folder: 'bikes', name: 'photo' },
]) {
  const missing = `${name} IS NOT NULL AND "${name}Key" IS NULL`;
  const { rows } = await pool.query(`SELECT id FROM ${table} WHERE ${missing} ORDER BY id`);
  let copied = 0;

  // One at a time, not to hold them all in memory
  for (const { id } of rows) {
    try {
      const { rows: images } = await pool.query(
        `SELECT ${name} AS data, "${name}Type" AS type, "${name}Version" AS version
         FROM ${table} WHERE id = $1 AND ${missing}`,
        [id],
      );
      const [image] = images;
      if (!image) continue;

      const { key } = await storeImage(folder, image);
      const file = await getFiles().download(key);
      if (!image.data.equals(Buffer.from(await file.arrayBuffer()))) {
        await deleteImage(key);
        throw new Error('The copy differs from the original');
      }

      // Unless the user changed the image meanwhile
      const { rowCount } = await pool.query(
        `UPDATE ${table} SET "${name}Key" = $2
         WHERE id = $1 AND "${name}Version" = $3 AND ${missing}`,
        [id, key, image.version],
      );
      if (rowCount) copied++;
      else await deleteImage(key);
    } catch (err) {
      failed++;
      console.error(`${table} ${id}:`, err);
    }
  }

  console.log(`${table}: ${copied} copied out of ${rows.length}`);
}

await pool.end();
process.exitCode = failed ? 1 : 0;
