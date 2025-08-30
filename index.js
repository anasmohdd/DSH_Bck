const express = require('express');
// const { Client } = require('@elastic/elasticsearch');
const cors = require('cors');
const es = require('./elastic-client');

// const es = new Client({ node: 'http://localhost:9200' });
const app = express();

app.use(cors());
app.use(express.json());

// --- Ensure index & sample data exists ---
async function bootstrap() {
  const idx = 'products';
  const exists = await es.indices.exists({ index: idx });
  if (!exists) {
    await es.indices.create({
      index: idx,
      body: {
        mappings: {
          properties: {
            name: { type: 'text' },
            desc: { type: 'text' },
            price: { type: 'double' },
            tags: { type: 'keyword' }
          }
        }
      }
    });
  }

  await es.helpers.bulk({
    datasource: [
      { name: "Apple iPhone 14", desc: "Smartphone from Apple", price: 799, tags: ["mobile", "apple"] },
      { name: "Samsung Galaxy S23", desc: "Flagship Android phone", price: 699, tags: ["mobile", "android"] },
      { name: "Sony WH-1000XM5", desc: "Noise-canceling over-ear headphones", price: 350, tags: ["audio", "sony"] }
    ],
    onDocument(doc) { return { index: { _index: idx } }; },
    refreshOnCompletion: true
  });

  console.log(`Indexed sample documents into "${idx}".`);
}

bootstrap().catch(console.error);


// Bulk insert endpoint
app.post("/products/bulk", async (req, res) => {
  try {
    const products = req.body; // expects array of products
    if (!Array.isArray(products)) {
      return res.status(400).json({ error: "Body must be an array" });
    }

    await es.helpers.bulk({
      datasource: products,
      onDocument(doc) {
        return { index: { _index: "products" } };
      },
      refreshOnCompletion: true
    });

    res.json({ success: true, count: products.length });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

/////////////////////////////////////////////////
app.get("/ping", async (req, res) => {
  try {
    const info = await es.info();
    res.json(info);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});




// Search endpoint - supports empty query to return all products
app.get('/search', async (req, res) => {
  const q = req.query.q || '';

  const body = q.trim()
    ? {
        query: {
          multi_match: {
            query: q,
            fields: ['name^2', 'desc']
          }
        },
        suggest: {
          text: q,
          simple_phrase: {
            phrase: {
              field: 'desc',
              size: 1,
              gram_size: 3
            }
          }
        }
      }
    : {
        query: {
          match_all: {}
        }
      };

  try {
    const { hits, suggest } = await es.search({ index: 'products', body });
    res.json({
      hits: hits.hits.map(h => h._source),
      suggest: suggest ? suggest.simple_phrase : []
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});
app.get('/search', async (req, res) => {
  const q = req.query.q || '';

  const body = q.trim()
    ? {
        query: {
          multi_match: {
            query: q,
            fields: ['name^2', 'desc']
          }
        },
        suggest: {
          text: q,
          simple_phrase: {
            phrase: {
              field: 'desc',
              size: 1,
              gram_size: 3
            }
          }
        }
      }
    : {
        query: {
          match_all: {}
        }
      };

  try {
    const { hits, suggest } = await es.search({ index: 'products', body });
    res.json({
      hits: hits.hits.map(h => h._source),
      suggest: suggest ? suggest.simple_phrase : []
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});


app.get('/tags-stats', async (req, res) => {
  try {
    const result = await es.search({
      index: 'products',
      size: 0,
      aggs: {
        tags: {
          terms: { field: 'tags.keyword', size: 10 }
        }
      }
    });

    res.json(result.aggregations.tags.buckets);
  } catch (err) {
    console.error(err.meta?.body?.error || err);
    res.status(500).json({ error: err.message });
  }
});



const PORT = 4000;
app.listen(PORT, () => {
  console.log(`🔍 Search API listening on http://localhost:${PORT}`);
});
