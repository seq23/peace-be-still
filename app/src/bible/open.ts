// Phones: the bundled Bible file is copied into app storage once and opened with expo-sqlite (the web preview
// opens it with open.web.ts instead).
import { Asset } from 'expo-asset';
import { Directory, File, Paths } from 'expo-file-system';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import versions from './data/versions.json';
import { createBible, openCurrent, type Bible, type Translation } from './core';

const assets: Record<Translation, number> = {
  KJV: require('./data/kjv.db'),
  RV1909: require('./data/rv1909.db'),
  KRV: require('./data/krv.db'),
  CUVS: require('./data/cuvs.db'),
  CUVT: require('./data/cuvt.db'),
};

/** Phones: copy the bundled file into app storage once (again when a newer one ships or the copy is bad), then open it. */
async function openOnDevice(translation: Translation): Promise<SQLiteDatabase> {
  const folder = new Directory(Paths.document, 'bible');
  const name = `${translation.toLowerCase()}.db`;
  return openCurrent<File, SQLiteDatabase>(versions[translation], {
    target: new File(folder, name),
    async source() {
      const [asset] = await Asset.loadAsync(assets[translation]);
      return new File(asset.localUri!);
    },
    temporary() {
      folder.create({ intermediates: true, idempotent: true });
      return new File(folder, `${name}.part`);
    },
    // A connection of its own: a shared one outlives a JS reload and would keep reading a file since replaced.
    open: () => openDatabaseAsync(name, { useNewConnection: true }, decodeURIComponent(new URL(folder.uri).pathname)),
    first: (db, sql) => db.getFirstAsync(sql),
    close: db => db.closeAsync(),
  });
}

export async function openBible(translation: Translation): Promise<Bible> {
  const db = await openOnDevice(translation);
  return createBible({ all: (sql, params) => db.getAllAsync(sql, params) });
}
