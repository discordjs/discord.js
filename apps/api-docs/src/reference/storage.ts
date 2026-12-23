import { gunzipSync, gzipSync } from "node:zlib";
import { openPack } from "@graindoc/reference/pack";

// The release row and all its declarations become visible in one transaction.
export class ReleaseStore {
  private sql: SqlStorage;
  constructor(sql: SqlStorage) {
    this.sql = sql;
    sql.exec(`CREATE TABLE IF NOT EXISTS releases (
      id INTEGER PRIMARY KEY, key TEXT NOT NULL UNIQUE, navigation BLOB NOT NULL
    );
    CREATE TABLE IF NOT EXISTS symbols (
      release INTEGER NOT NULL, id TEXT NOT NULL, block INTEGER NOT NULL,
      position INTEGER NOT NULL, body TEXT NOT NULL,
      PRIMARY KEY (release, id)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS block_order ON symbols(release, block, position)`);
  }

  index(key: string) {
    return this.sql
      .exec<{ navigation: ArrayBuffer }>("SELECT navigation FROM releases WHERE key=?", key)
      .toArray()[0]?.navigation;
  }

  import(key: string, bytes: Uint8Array<ArrayBuffer>) {
    const pack = openPack(bytes);
    const [, , summaries, width] = JSON.parse(gunzipSync(pack.index).toString());
    if (!Array.isArray(summaries) || !Number.isSafeInteger(width) || width < 1)
      throw Error("Invalid index");
    const { id } = this.sql
      .exec<{ id: number }>(
        "INSERT INTO releases(key,navigation) VALUES(?,?) RETURNING id",
        key,
        pack.index.slice().buffer,
      )
      .one();
    for (let block = 0; block * width < summaries.length; block++) {
      const rows = gunzipSync(pack.block(block)).toString();
      const result = this.sql.exec(
        `INSERT INTO symbols(release,id,block,position,body)
        SELECT ?,json_extract(value,'$.id'),?,key,value FROM json_each(?)`,
        id,
        block,
        rows,
      );
      if (result.rowsWritten < 1) throw Error("Empty declaration block");
    }
    return pack.index.slice().buffer;
  }

  declarations(key: string, ids: string[]) {
    return this.sql
      .exec<{ body: string }>(
        `SELECT body FROM symbols
      WHERE release=(SELECT id FROM releases WHERE key=?)
      AND id IN (SELECT value FROM json_each(?))`,
        key,
        JSON.stringify(ids),
      )
      .toArray()
      .map((row) => row.body);
  }

  block(key: string, block: number) {
    const rows = this.sql
      .exec<{ body: string }>(
        `SELECT body FROM symbols
      WHERE release=(SELECT id FROM releases WHERE key=?) AND block=? ORDER BY position`,
        key,
        block,
      )
      .toArray();
    if (!rows.length) return;
    return new Uint8Array(gzipSync("[" + rows.map((row) => row.body).join(",") + "]")).buffer;
  }
}
