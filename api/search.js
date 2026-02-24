const { verifyToken } = require('../lib/auth');

// Column types that are read-only (cannot be edited simply)
const READ_ONLY_TYPES = [
  'subtasks', 'board_relation', 'auto_number', 'creation_log',
  'last_updated', 'formula', 'dependency', 'button', 'item_id'
];

module.exports = async (req, res) => {
  if (req.method === 'OPTIONS') return res.status(200).end();

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const user = verifyToken(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });

  const { phone } = req.query;
  if (!phone || phone.trim() === '') {
    return res.status(400).json({ error: 'Phone number required' });
  }

  const boardId = process.env.MONDAY_BOARD_ID;
  const phoneColumnId = process.env.MONDAY_PHONE_COLUMN_ID;

  const query = `
    query {
      boards(ids: [${boardId}]) {
        columns {
          id
          title
          type
        }
        items_page(
          limit: 20
          query_params: {
            rules: [{ column_id: "${phoneColumnId}", compare_value: ["${phone.trim()}"] }]
          }
        ) {
          items {
            id
            name
            column_values {
              id
              text
              type
              value
            }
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
      console.error('Monday API errors:', data.errors);
      return res.status(500).json({ error: 'שגיאה בחיבור ל-Monday.com', details: data.errors });
    }

    const board = data.data?.boards?.[0];
    const items = board?.items_page?.items || [];

    // Build a title lookup map from columns
    const columnTitles = {};
    (board?.columns || []).forEach(col => {
      columnTitles[col.id] = col.title;
    });

    // Mark which columns are editable and add titles
    const enrichedItems = items.map(item => ({
      ...item,
      column_values: item.column_values.map(col => ({
        ...col,
        title: columnTitles[col.id] || col.id,
        editable: !READ_ONLY_TYPES.includes(col.type)
      }))
    }));

    return res.json({ items: enrichedItems });
  } catch (err) {
    console.error('Search error:', err);
    return res.status(500).json({ error: 'שגיאת שרת פנימית' });
  }
};
