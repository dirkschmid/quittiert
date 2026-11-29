/**
 * Minimaler ZIP-Schreiber (Methode „stored“, ohne Kompression) – reicht für PDF + XML,
 * die ohnehin kaum komprimierbar bzw. klein sind. Keine Abhängigkeit, läuft in Node und im Browser.
 * Dateinamen werden als UTF-8 markiert (Bit 11), damit Umlaute korrekt ankommen.
 */

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

/** Laufender CRC-32-Zustand für Streams: mit 0xffffffff starten, pro Block fortschreiben, am Ende `crc32Finish`. */
export function crc32Update(state: number, data: Uint8Array): number {
  let c = state;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return c;
}

export const crc32Finish = (state: number) => (state ^ 0xffffffff) >>> 0;

export function crc32(data: Uint8Array): number {
  return crc32Finish(crc32Update(0xffffffff, data));
}

/** DOS-Zeitstempel (lokale Zeit, 2-Sekunden-Raster) */
function dosDateTime(d: Date) {
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2);
  const date = ((Math.max(1980, d.getFullYear()) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { time, date };
}

export type ZipEntry = { name: string; data: Uint8Array; date?: Date };

export function createZip(entries: ZipEntry[]): Uint8Array {
  const enc = new TextEncoder();
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;

  for (const e of entries) {
    const name = enc.encode(e.name);
    const crc = crc32(e.data);
    const { time, date } = dosDateTime(e.date ?? new Date());

    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true); // Version 2.0
    local.setUint16(6, 0x0800, true); // UTF-8-Namen
    local.setUint16(8, 0, true); // stored
    local.setUint16(10, time, true);
    local.setUint16(12, date, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, e.data.length, true);
    local.setUint32(22, e.data.length, true);
    local.setUint16(26, name.length, true);
    local.setUint16(28, 0, true);
    locals.push(new Uint8Array(local.buffer), name, e.data);

    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);
    central.setUint16(6, 20, true);
    central.setUint16(8, 0x0800, true);
    central.setUint16(10, 0, true);
    central.setUint16(12, time, true);
    central.setUint16(14, date, true);
    central.setUint32(16, crc, true);
    central.setUint32(20, e.data.length, true);
    central.setUint32(24, e.data.length, true);
    central.setUint16(28, name.length, true);
    central.setUint32(42, offset, true);
    centrals.push(new Uint8Array(central.buffer), name);

    offset += 30 + name.length + e.data.length;
  }

  const centralSize = centrals.reduce((s, c) => s + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);

  const parts = [...locals, ...centrals, new Uint8Array(end.buffer)];
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let pos = 0;
  for (const p of parts) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}

export type ZipStreamEntry = {
  name: string;
  date?: Date;
  /** Bytes direkt oder als Opener, der die Datei Block für Block liefert (nur ein Block liegt gleichzeitig im Speicher) */
  data: Uint8Array | (() => AsyncIterable<Uint8Array>);
};

const MAX32 = 0xfffffffe;

/**
 * Schreibt dasselbe „stored“-ZIP wie `createZip`, aber als Strom: Größe und CRC stehen im Datenbeschreiber (Bit 3)
 * hinter den Daten, das Verzeichnis am Ende. Der Speicherbedarf bleibt unabhängig von der Datenmenge bei einem Block.
 * Kein ZIP64: Dateien oder Gesamtgröße ab 4 GiB lösen einen Fehler aus, statt ein kaputtes ZIP zu schreiben.
 */
export async function* zipChunks(entries: Iterable<ZipStreamEntry>): AsyncGenerator<Uint8Array> {
  const enc = new TextEncoder();
  const centrals: Uint8Array[] = [];
  let offset = 0;
  let count = 0;

  for (const e of entries) {
    const name = enc.encode(e.name);
    const { time, date } = dosDateTime(e.date ?? new Date());
    const entryOffset = offset;
    if (entryOffset > MAX32) throw new Error("ZIP zu groß (über 4 GiB), ZIP64 wird nicht unterstützt");

    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0808, true); // UTF-8-Namen + Datenbeschreiber
    local.setUint16(10, time, true);
    local.setUint16(12, date, true);
    local.setUint16(26, name.length, true);
    yield new Uint8Array(local.buffer);
    yield name;
    offset += 30 + name.length;

    let crc = 0xffffffff;
    let size = 0;
    const blocks: Iterable<Uint8Array> | AsyncIterable<Uint8Array> = typeof e.data === "function" ? e.data() : [e.data];
    for await (const block of blocks) {
      if (!block.length) continue;
      crc = crc32Update(crc, block);
      size += block.length;
      if (size > MAX32) throw new Error(`${e.name}: Datei zu groß (über 4 GiB), ZIP64 wird nicht unterstützt`);
      yield block;
    }
    offset += size;
    const finalCrc = crc32Finish(crc);

    const desc = new DataView(new ArrayBuffer(16));
    desc.setUint32(0, 0x08074b50, true);
    desc.setUint32(4, finalCrc, true);
    desc.setUint32(8, size, true);
    desc.setUint32(12, size, true);
    yield new Uint8Array(desc.buffer);
    offset += 16;

    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);
    central.setUint16(6, 20, true);
    central.setUint16(8, 0x0808, true);
    central.setUint16(12, time, true);
    central.setUint16(14, date, true);
    central.setUint32(16, finalCrc, true);
    central.setUint32(20, size, true);
    central.setUint32(24, size, true);
    central.setUint16(28, name.length, true);
    central.setUint32(42, entryOffset, true);
    centrals.push(new Uint8Array(central.buffer), name);
    count++;
  }

  const centralOffset = offset;
  let centralSize = 0;
  for (const c of centrals) {
    yield c;
    centralSize += c.length;
  }
  if (count > 0xfffe || centralOffset + centralSize > MAX32) throw new Error("ZIP zu groß, ZIP64 wird nicht unterstützt");
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, count, true);
  end.setUint16(10, count, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, centralOffset, true);
  yield new Uint8Array(end.buffer);
}

/** Async-Generator als Web-Stream (mit Gegendruck); bricht der Empfänger ab, läuft das `finally` des Generators. */
export function toReadableStream(gen: AsyncGenerator<Uint8Array>): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { value, done } = await gen.next();
        if (done) controller.close();
        else controller.enqueue(value);
      } catch (e) {
        controller.error(e);
      }
    },
    async cancel() {
      await gen.return(undefined);
    },
  });
}
