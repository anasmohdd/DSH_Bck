require("dotenv").config();
const { Client } = require("@elastic/elasticsearch");

const client = new Client({
  cloud: {
    id: process.env.ELASTIC_CLOUD_ID, // must be correct
  },
  auth: {
    apiKey: process.env.ELASTIC_API_KEY, // must exist
  },
});

module.exports = client;




