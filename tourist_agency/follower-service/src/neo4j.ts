import neo4j, { Driver, Session } from 'neo4j-driver';

class Neo4jService {
  private driver: Driver;

  constructor() {
    const uri = process.env.NEO4J_URI || 'bolt://localhost:7687';
    const user = process.env.NEO4J_USER || 'neo4j';
    const password = process.env.NEO4J_PASSWORD || 'password';

    this.driver = neo4j.driver(uri, neo4j.auth.basic(user, password));
  }

  getSession(): Session {
    return this.driver.session();
  }

  async close(): Promise<void> {
    await this.driver.close();
  }

  async initializeDatabase(): Promise<void> {
    const session = this.getSession();
    try {
      // Create indexes for better performance
      await session.run(`
        CREATE INDEX user_id_index IF NOT EXISTS FOR (u:User) ON (u.id)
      `);
      
      await session.run(`
        CREATE INDEX user_username_index IF NOT EXISTS FOR (u:User) ON (u.username)
      `);

      console.log('Neo4j database initialized successfully');
    } catch (error) {
      console.error('Error initializing Neo4j database:', error);
      throw error;
    } finally {
      await session.close();
    }
  }

  // Create or update user node
  async createOrUpdateUser(userId: number, username: string, role: string): Promise<void> {
    const session = this.getSession();
    try {
      await session.run(`
        MERGE (u:User {id: $userId})
        SET u.username = $username, u.role = $role
      `, { userId, username, role });
    } finally {
      await session.close();
    }
  }

  // Follow a user
  async followUser(followerId: number, followeeId: number): Promise<void> {
    const session = this.getSession();
    try {
      await session.run(`
        MATCH (follower:User {id: $followerId})
        MATCH (followee:User {id: $followeeId})
        MERGE (follower)-[:FOLLOWS]->(followee)
      `, { followerId, followeeId });
    } finally {
      await session.close();
    }
  }

  // Unfollow a user
  async unfollowUser(followerId: number, followeeId: number): Promise<void> {
    const session = this.getSession();
    try {
      await session.run(`
        MATCH (follower:User {id: $followerId})-[r:FOLLOWS]->(followee:User {id: $followeeId})
        DELETE r
      `, { followerId, followeeId });
    } finally {
      await session.close();
    }
  }

  // Check if user follows another user
  async isFollowing(followerId: number, followeeId: number): Promise<boolean> {
    const session = this.getSession();
    try {
      const result = await session.run(`
        MATCH (follower:User {id: $followerId})-[r:FOLLOWS]->(followee:User {id: $followeeId})
        RETURN r
      `, { followerId, followeeId });
      
      return result.records.length > 0;
    } finally {
      await session.close();
    }
  }

  // Get users that a user is following
  async getFollowing(userId: number): Promise<any[]> {
    const session = this.getSession();
    try {
      const result = await session.run(`
        MATCH (u:User {id: $userId})-[r:FOLLOWS]->(following:User)
        RETURN following.id as id, following.username as username, following.role as role,
               r.createdAt as followedAt
        ORDER BY r.createdAt DESC
      `, { userId });

      return result.records.map(record => ({
        id: record.get('id'),
        username: record.get('username'),
        role: record.get('role'),
        followedAt: record.get('followedAt')
      }));
    } finally {
      await session.close();
    }
  }

  // Get followers of a user
  async getFollowers(userId: number): Promise<any[]> {
    const session = this.getSession();
    try {
      const result = await session.run(`
        MATCH (follower:User)-[r:FOLLOWS]->(u:User {id: $userId})
        RETURN follower.id as id, follower.username as username, follower.role as role,
               r.createdAt as followedAt
        ORDER BY r.createdAt DESC
      `, { userId });

      return result.records.map(record => ({
        id: record.get('id'),
        username: record.get('username'),
        role: record.get('role'),
        followedAt: record.get('followedAt')
      }));
    } finally {
      await session.close();
    }
  }

  // Get user statistics
  async getUserStats(userId: number): Promise<{ followingCount: number; followersCount: number }> {
    const session = this.getSession();
    try {
      const result = await session.run(`
        MATCH (u:User {id: $userId})
        OPTIONAL MATCH (u)-[:FOLLOWS]->(following)
        OPTIONAL MATCH (follower)-[:FOLLOWS]->(u)
        RETURN count(DISTINCT following) as followingCount, count(DISTINCT follower) as followersCount
      `, { userId });

      const record = result.records[0];
      return {
        followingCount: record.get('followingCount').toNumber(),
        followersCount: record.get('followersCount').toNumber()
      };
    } finally {
      await session.close();
    }
  }

  // Get follow suggestions (users followed by people I follow)
  async getFollowSuggestions(userId: number, limit: number = 10): Promise<any[]> {
    const session = this.getSession();
    try {
      const result = await session.run(`
        MATCH (me:User {id: $userId})-[:FOLLOWS]->(friend)-[:FOLLOWS]->(suggested:User)
        WHERE suggested.id <> $userId 
        AND NOT (me)-[:FOLLOWS]->(suggested)
        RETURN suggested.id as id, suggested.username as username, suggested.role as role,
               count(*) as mutualFriends
        ORDER BY mutualFriends DESC, suggested.username
        LIMIT $limit
      `, { userId, limit: neo4j.int(limit) });

      return result.records.map(record => ({
        id: record.get('id'),
        username: record.get('username'),
        role: record.get('role'),
        mutualFriends: record.get('mutualFriends').toNumber()
      }));
    } finally {
      await session.close();
    }
  }

  // Get all users that current user can read blogs from
  async getUsersToReadBlogsFrom(userId: number): Promise<number[]> {
    const session = this.getSession();
    try {
      const result = await session.run(`
        MATCH (me:User {id: $userId})-[:FOLLOWS]->(user:User)
        RETURN collect(user.id) as userIds
        UNION
        MATCH (me:User {id: $userId})
        RETURN [me.id] as userIds
      `, { userId });

      const allUserIds: number[] = [];
      result.records.forEach(record => {
        const userIds = record.get('userIds');
        allUserIds.push(...userIds);
      });

      return [...new Set(allUserIds)]; // Remove duplicates
    } finally {
      await session.close();
    }
  }
}

export default Neo4jService;