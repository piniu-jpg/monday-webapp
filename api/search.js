const { verifyToken } = require('../lib/auth');

// Only these columns, in this order, with custom Hebrew labels
const ALLOWED_COLUMNS = [
  { id: 'text_mkvbye47',      label: 'שם משפחה' },
  { id: 'phone_mkvb5qwz',     label: 'טלפון' },
  { id: 'color_mkvxs0a9',     label: 'האם עשיתי מכינה קדם צבאי?' },
  { id: 'color_mkw0rdsg',     label: 'סטטוס שירות' },
  { id: 'color_mkw0drym',     label: 'האם את/ה עוסק/ת במקצוע שלמדת בתיכון?' },
  { id: 'text_mkvbvzf3',      label: 'איפה את/ה משרת/משרתת?' },
  { id: 'color_mkw4et1p',     label: 'מה את/ה עושה היום?' },
  { id: 'color_mkw4b72x',     label: 'האם את/ה בעל/ת תואר אקדמאי?' },
  { id: 'date_mkvbrabr',      label: 'תאריך גיוס' },
  { id: 'color_mkwz8ngd',     label: 'סטטוס זוגי' },
  { id: 'color_mkw099cc',     label: 'האם עשית לימודי יג/יד?' },
  { id: 'long_text_mkvx27nr', label: 'בקשות אישיות (מלגות, עבודה, פיתוח עסקי ועוד)' },
];

const ALLOWED_IDS = new Set(ALLOWED_COLUMNS.map(c => c.id));

module.exports = async (req, res) => {
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const user = verifyToken(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });

  const { phone } = req.query;
  if (!phone || !phone.trim()) return res.status(400).json({ error: 'Phone number required' });

  const boardId = process.env.MONDAY_BOARD_ID;
  const phoneColumnId = process.env.MONDAY_PHONE_COLUMN_ID;

  const query = `
    query {
      boards(ids: [${boardId}]) {
        columns { id title type settings_str }
        items_page(
          limit: 10
          query_params: {
            rules: [{ column_id: "${phoneColumnId}", compare_value: ["${phone.trim()}"] }]
          }
        ) {
          items {
            id
            name
            column_values { id text type value }
          }
        }
      }
    }
  `;

  try {
    const response = await fetch('https://api.monday.com/v2', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': process.env.MONDAY_API_KEY,
        'API-Version': '2024-01'
      },
      body: JSON.stringify({ query })
    });

    const data = await response.json();

    if (data.errors) {
      return res.status(500).json({ error: 'שגיאה בחיבור ל-Monday.com', details: data.errors });
    }

    const board = data.data?.boards?.[0];
    const items = board?.items_page?.items || [];

    // Build metadata map for allowed columns
    const columnMeta = {};
    (board?.columns || []).forEach(col => {
      if (!ALLOWED_IDS.has(col.id)) return;
      const def = ALLOWED_COLUMNS.find(c => c.id === col.id);
      let options = [];
      if (col.type === 'status') {
        try {
          const settings = JSON.parse(col.settings_str || '{}');
          options = Object.values(settings.labels || {}).filter(Boolean);
        } catch {}
      }
      columnMeta[col.id] = { label: def.label, type: col.type, options };
    });

    const enrichedItems = items.map(item => {
      const fields = [
        { id: '__name__', label: 'שם פרטי', type: 'name', text: item.name, options: [] }
      ];

      ALLOWED_COLUMNS.forEach(allowed => {
        const meta = columnMeta[allowed.id];
        if (!meta) return;

        const colVal = item.column_values.find(cv => cv.id === allowed.id);
        let text = colVal?.text || '';

        // long_text stores value as JSON {"text":"..."}
        if (meta.type === 'long_text' && colVal?.value) {
          try { text = JSON.parse(colVal.value).text || ''; } catch {}
        }

        fields.push({
          id: allowed.id,
          label: meta.label,
          type: meta.type,
          text,
          options: meta.options
        });
      });

      return { id: item.id, name: item.name, fields };
    });

    return res.json({ items: enrichedItems });
  } catch (err) {
    console.error('Search error:', err);
    return res.status(500).json({ error: 'שגיאת שרת פנימית' });
  }
};
