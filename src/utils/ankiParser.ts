import JSZip from 'jszip';
import initSqlJs from 'sql.js';

export interface AnkiCard {
  id: number;
  noteId: number;
  deckId: number;
  deckName: string;
  templateIndex: number;
  templateName: string;
  questionTemplate: string;
  answerTemplate: string;
  css: string;
  fields: Record<string, string>; // Field Name -> Field Value
  tags: string[];
  // SRS properties
  type: number;
  queue: number;
  due: number;
  ivl: number;
  factor: number;
  reps: number;
  lapses: number;
}

export interface AnkiDeck {
  id: number;
  name: string;
  cards: AnkiCard[];
  tags: string[];
}

export interface ParsedAnkiData {
  decks: Record<number, AnkiDeck>;
  mediaUrls: Record<string, string>; // Map of filename -> Object URL
}

let SQL: any = null;

// Initialize SQL.js library
async function getSqlLib() {
  if (!SQL) {
    const baseUrl = import.meta.env.BASE_URL || '/';
    SQL = await initSqlJs({
      locateFile: (file) => `${baseUrl}${file}`
    });
  }
  return SQL;
}

/**
 * Template compiler that parses Double Curly braces and conditional blocks
 */
export function renderTemplate(template: string, fields: Record<string, string>, frontSideHtml = ''): string {
  let html = template;

  // Handle FrontSide special tag (resolves to the question side of the card)
  html = html.replace(/\{\{FrontSide\}\}/g, frontSideHtml);

  // Handle conditional sections: {{#FieldName}}content{{/FieldName}}
  const sectionRegex = /\{\{#([^\}]+)\}\}([\s\S]*?)\{\{\/\1\}\}/g;
  html = html.replace(sectionRegex, (_, fieldName, content) => {
    const value = fields[fieldName];
    return (value && value.trim() !== '') ? content : '';
  });

  // Handle negative conditional sections: {{^FieldName}}content{{/FieldName}}
  const negativeSectionRegex = /\{\{\^([^\}]+)\}\}([\s\S]*?)\{\{\/\1\}\}/g;
  html = html.replace(negativeSectionRegex, (_, fieldName, content) => {
    const value = fields[fieldName];
    return (!value || value.trim() === '') ? content : '';
  });

  // Replace standard fields: {{FieldName}}
  const fieldRegex = /\{\{([^\}]+)\}\}/g;
  html = html.replace(fieldRegex, (match, fieldName) => {
    if (fieldName.startsWith('#') || fieldName.startsWith('/') || fieldName.startsWith('^')) {
      return match;
    }
    const value = fields[fieldName];
    return value !== undefined ? value : '';
  });

  return html;
}

/**
 * Helper to substitute media asset filenames with their temporary browser Object URLs
 */
export function replaceMediaUrls(html: string, mediaUrls: Record<string, string>): string {
  if (!html) return '';
  let updatedHtml = html;
  
  // Find standard src="..." or href="..." references and replace them
  // Matches tags like src="image.png" or src='image.png'
  const srcRegex = /(src|href)=["']([^"']+)["']/g;
  updatedHtml = updatedHtml.replace(srcRegex, (match, attr, filename) => {
    const decodedFilename = decodeURIComponent(filename);
    const objectUrl = mediaUrls[decodedFilename] || mediaUrls[filename];
    if (objectUrl) {
      return `${attr}="${objectUrl}"`;
    }
    return match;
  });

  return updatedHtml;
}

/**
 * Parses an Anki .apkg file from an ArrayBuffer
 */
export async function parseAnkiApkg(arrayBuffer: ArrayBuffer): Promise<ParsedAnkiData> {
  const zip = await JSZip.loadAsync(arrayBuffer);
  
  // 1. Locate the database file and media description file
  const dbFile = zip.file('collection.anki21') || zip.file('collection.anki2');
  if (!dbFile) {
    throw new Error('Anki collection database file not found in apkg (no collection.anki2 or collection.anki21).');
  }
  
  const mediaFile = zip.file('media');
  let mediaMap: Record<string, string> = {}; // Zip entry name -> User filename
  const mediaUrls: Record<string, string> = {}; // User filename -> Blob Object URL
  
  // 2. Parse the media map and extract assets to Object URLs
  if (mediaFile) {
    const mediaContent = await mediaFile.async('text');
    try {
      // Structure is JSON: {"0": "image.png", "1": "sound.mp3"}
      const parsedMedia = JSON.parse(mediaContent) as Record<string, string>;
      mediaMap = parsedMedia;
      
      // Extract each media item from the zip
      for (const [zipKey, filename] of Object.entries(mediaMap)) {
        const fileInZip = zip.file(zipKey);
        if (fileInZip) {
          const blob = await fileInZip.async('blob');
          const objectUrl = URL.createObjectURL(blob);
          mediaUrls[filename] = objectUrl;
        }
      }
    } catch (e) {
      console.error('Failed to parse Anki media map file', e);
    }
  }

  // 3. Load database using SQL.js
  const dbData = await dbFile.async('uint8array');
  const sql = await getSqlLib();
  const db = new sql.Database(dbData);
  
  const parsedDecks: Record<number, AnkiDeck> = {};

  try {
    // 4. Query collection metadata (models and decks JSON strings)
    const colQuery = db.prepare('SELECT decks, models FROM col LIMIT 1');
    if (!colQuery.step()) {
      throw new Error('Collection metadata table (col) is empty.');
    }
    const [decksRaw, modelsRaw] = colQuery.get() as [string, string];
    colQuery.free();

    const decksMeta = JSON.parse(decksRaw) as Record<string, any>;
    const modelsMeta = JSON.parse(modelsRaw) as Record<string, any>;

    // Initialize parsed decks map
    for (const [didStr, deckVal] of Object.entries(decksMeta)) {
      const did = parseInt(didStr, 10);
      parsedDecks[did] = {
        id: did,
        name: deckVal.name,
        cards: [],
        tags: []
      };
    }

    // 5. Query notes
    const notesMap: Record<number, { mid: number; tags: string[]; fields: string[] }> = {};
    const notesQuery = db.prepare('SELECT id, mid, tags, flds FROM notes');
    while (notesQuery.step()) {
      const [id, mid, tagsStr, fldsStr] = notesQuery.get() as [number, number, string, string];
      
      // Tags are space-separated strings, with potential leading/trailing spaces
      const tags = tagsStr
        .split(' ')
        .map(t => t.trim())
        .filter(t => t.length > 0);
        
      // Fields are separated by \x1f
      const fields = fldsStr.split('\x1f');
      
      notesMap[id] = { mid, tags, fields };
    }
    notesQuery.free();

    // 6. Query cards
    const cardsQuery = db.prepare(`
      SELECT id, nid, did, ord, type, queue, due, ivl, factor, reps, lapses 
      FROM cards
    `);

    while (cardsQuery.step()) {
      const [
        id, nid, did, ord, type, queue, due, ivl, factor, reps, lapses
      ] = cardsQuery.get() as number[];

      const note = notesMap[nid];
      if (!note) continue;

      const model = modelsMeta[note.mid.toString()];
      if (!model) continue;

      // Map raw array of fields to field names
      // Fields in model are sorted by 'ord'
      const modelFields = [...model.flds].sort((a, b) => a.ord - b.ord);
      const fieldsMap: Record<string, string> = {};
      
      modelFields.forEach((fld, idx) => {
        fieldsMap[fld.name] = note.fields[idx] || '';
      });

      // Get templates
      const templates = model.tmpls;
      const template = templates[ord] || templates[0];
      if (!template) continue;

      const deck = parsedDecks[did] || parsedDecks[1]; // default fallback
      if (!deck) continue;

      const card: AnkiCard = {
        id,
        noteId: nid,
        deckId: did,
        deckName: deck.name,
        templateIndex: ord,
        templateName: template.name,
        questionTemplate: template.qfmt,
        answerTemplate: template.afmt,
        css: model.css || '',
        fields: fieldsMap,
        tags: note.tags,
        type,
        queue,
        due,
        ivl,
        factor,
        reps,
        lapses
      };

      deck.cards.push(card);
      
      // Add unique tags to deck metadata
      note.tags.forEach(tag => {
        if (!deck.tags.includes(tag)) {
          deck.tags.push(tag);
        }
      });
    }
    cardsQuery.free();

  } catch (error) {
    console.error('Database query error:', error);
    db.close();
    throw error;
  }

  db.close();

  // Filter out decks that have 0 cards and clean them
  const finalDecks: Record<number, AnkiDeck> = {};
  for (const deck of Object.values(parsedDecks)) {
    if (deck.cards.length > 0) {
      finalDecks[deck.id] = deck;
    }
  }

  return {
    decks: finalDecks,
    mediaUrls
  };
}
