import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import routes from './routes';
import Neo4jService from './neo4j';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3004;

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use('/api', routes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'Follower service is up' });
});

// Initialize Neo4j and start server
const startServer = async () => {
  try {
    const neo4jService = new Neo4jService();
    await neo4jService.initializeDatabase();
    console.log('Neo4j database connection established');

    app.listen(PORT, () => {
      console.log(`Follower service running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();