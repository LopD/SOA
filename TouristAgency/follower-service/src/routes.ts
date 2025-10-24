import { Router, Request, Response } from 'express';
import { verifyToken } from './auth';
import Neo4jService from './neo4j';
import { FollowRequest } from './types';
import axios from 'axios';

const router = Router();
const neo4jService = new Neo4jService();

const AUTH_SERVICE_URL = process.env.AUTH_SERVICE_URL || 'http://localhost:3000';

// Helper function to get user data from auth service
async function getUserData(userId: number): Promise<{ username: string; role: string } | null> {
  try {
    const response = await axios.get(`${AUTH_SERVICE_URL}/user/${userId}`, {
      timeout: 5000
    });
    
    if (response.status === 200 && response.data) {
      return {
        username: response.data.username,
        role: response.data.role
      };
    }
    return null;
  } catch (error) {
    console.error(`Failed to fetch user data for user ${userId}:`, error);
    return null;
  }
}

// Follow a user
router.post('/follow', verifyToken, async (req: Request, res: Response) => {
  try {
    console.log('Follow request received:', req.body);
    console.log('User from token:', req.user);
    const { followeeId, userId } = req.body;
    const targetUserId = followeeId || userId; // Support both field names
    const followerId = req.user!.id;

    if (followerId === targetUserId) {
      return res.status(400).json({ error: 'Cannot follow yourself' });
    }

    // Check if already following
    if (!followerId || !targetUserId) {
      return res.status(400).json({ error: 'followerId or targetUserId is missing' });
    }
    const isAlreadyFollowing = await neo4jService.isFollowing(followerId, targetUserId);
    if (isAlreadyFollowing) {
      return res.status(400).json({ error: 'Already following this user' });
    }

    // Create/update user nodes and create follow relationship
    await neo4jService.createOrUpdateUser(req.user!.id, req.user!.username, req.user!.role);
    
    // Fetch real user data for the target user
    const targetUserData = await getUserData(targetUserId);
    if (targetUserData) {
      await neo4jService.createOrUpdateUser(targetUserId, targetUserData.username, targetUserData.role);
    } else {
      // Fallback to placeholder if we can't fetch user data
      await neo4jService.createOrUpdateUser(targetUserId, `user_${targetUserId}`, 'unknown');
    }
    
    await neo4jService.followUser(followerId, targetUserId);

    res.json({ message: 'Successfully followed user', followeeId: targetUserId });
  } catch (error) {
    console.error('Follow error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Unfollow a user
router.post('/unfollow', verifyToken, async (req: Request, res: Response) => {
  try {
    const { followeeId }: FollowRequest = req.body;
    const followerId = req.user!.id;

    // Check if currently following
    const isFollowing = await neo4jService.isFollowing(followerId, followeeId);
    if (!isFollowing) {
      return res.status(400).json({ error: 'Not following this user' });
    }

    await neo4jService.unfollowUser(followerId, followeeId);

    res.json({ message: 'Successfully unfollowed user', followeeId });
  } catch (error) {
    console.error('Unfollow error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Check if following a user
router.get('/is-following/:userId', verifyToken, async (req: Request, res: Response) => {
  try {
    const followerId = req.user!.id;
    const followeeId = parseInt(req.params.userId);

    const isFollowing = await neo4jService.isFollowing(followerId, followeeId);

    res.json({ isFollowing, followerId, followeeId });
  } catch (error) {
    console.error('Is following check error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get users that current user is following
router.get('/following', verifyToken, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;
    
    // Update current user info
    await neo4jService.createOrUpdateUser(userId, req.user!.username, req.user!.role);
    
    const following = await neo4jService.getFollowing(userId);

    // Update user data for following that have placeholder names
    const updatedFollowing = await Promise.all(
      following.map(async (user) => {
        if (user.username.startsWith('user_')) {
          const userData = await getUserData(user.id);
          if (userData) {
            await neo4jService.createOrUpdateUser(user.id, userData.username, userData.role);
            return { ...user, username: userData.username, role: userData.role };
          }
        }
        return user;
      })
    );

    res.json({ following: updatedFollowing, count: updatedFollowing.length });
  } catch (error) {
    console.error('Get following error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get followers of current user
router.get('/followers', verifyToken, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;
    const followers = await neo4jService.getFollowers(userId);

    // Update user data for followers that have placeholder names
    const updatedFollowers = await Promise.all(
      followers.map(async (user) => {
        if (user.username.startsWith('user_')) {
          const userData = await getUserData(user.id);
          if (userData) {
            await neo4jService.createOrUpdateUser(user.id, userData.username, userData.role);
            return { ...user, username: userData.username, role: userData.role };
          }
        }
        return user;
      })
    );

    res.json({ followers: updatedFollowers, count: updatedFollowers.length });
  } catch (error) {
    console.error('Get followers error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user statistics
router.get('/stats', verifyToken, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;
    const stats = await neo4jService.getUserStats(userId);

    res.json(stats);
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get follow suggestions
router.get('/suggestions', verifyToken, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;
    const limit = parseInt(req.query.limit as string) || 10;
    
    const suggestions = await neo4jService.getFollowSuggestions(userId, limit);

    // Update user data for suggestions that have placeholder names
    const updatedSuggestions = await Promise.all(
      suggestions.map(async (user) => {
        if (user.username.startsWith('user_')) {
          const userData = await getUserData(user.id);
          if (userData) {
            await neo4jService.createOrUpdateUser(user.id, userData.username, userData.role);
            return { ...user, username: userData.username, role: userData.role };
          }
        }
        return user;
      })
    );

    res.json({ suggestions: updatedSuggestions, count: updatedSuggestions.length });
  } catch (error) {
    console.error('Get suggestions error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user IDs that current user can read blogs from (used by blog service)
router.get('/allowed-blog-authors', verifyToken, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;
    const userIds = await neo4jService.getUsersToReadBlogsFrom(userId);

    res.json({ userIds });
  } catch (error) {
    console.error('Get allowed blog authors error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Sync user data (called by other services when user data changes)
router.post('/sync-user', async (req: Request, res: Response) => {
  try {
    const { userId, username, role } = req.body;

    if (!userId || !username || !role) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    await neo4jService.createOrUpdateUser(userId, username, role);

    res.json({ message: 'User synced successfully' });
  } catch (error) {
    console.error('Sync user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;