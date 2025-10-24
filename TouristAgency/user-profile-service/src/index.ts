import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { pool, initDatabase } from './database';
import { authenticateToken, AuthenticatedRequest } from './auth';
import { CreateProfileRequest, UpdateProfileRequest, ProfileResponse } from './types';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

const uploadsDirName = 'uploads'

app.use(cors());
app.use(express.json());

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, `../${uploadsDirName}`);
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Serve static files from uploads directory
app.use(`/${uploadsDirName}`, express.static(uploadsDir));

// Multer configuration for profile image uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'profile-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only (jpeg, jpg, png, gif) files are allowed'));
    }
  }
});

// Get user's own profile 
app.get('/profile', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    
    const result = await pool.query(
      'SELECT * FROM user_profiles WHERE user_id = $1',
      [userId]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Profile not found' });
      return;
    }

    const profile = result.rows[0];
    const response: ProfileResponse = {
      id: profile.id,
      userId: profile.user_id,
      firstName: profile.first_name,
      lastName: profile.last_name,
      profileImage: profile.profile_image,
      biography: profile.biography,
      motto: profile.motto,
      createdAt: profile.created_at,
      updatedAt: profile.updated_at
    };

    res.json({ profile: response });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get any user's profile by ID
app.get('/profile/:userId', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { userId } = req.params;
    
    const result = await pool.query(
      'SELECT * FROM user_profiles WHERE user_id = $1',
      [userId]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Profile not found' });
      return;
    }

    const profile = result.rows[0];
    const response: ProfileResponse = {
      id: profile.id,
      userId: profile.user_id,
      firstName: profile.first_name,
      lastName: profile.last_name,
      profileImage: profile.profile_image,
      biography: profile.biography,
      motto: profile.motto,
      createdAt: profile.created_at,
      updatedAt: profile.updated_at
    };

    res.json({ profile: response });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create or update user profile
app.post('/profile', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { firstName, lastName, biography, motto }: CreateProfileRequest = req.body;

    // Check if profile already exists
    const existingProfile = await pool.query(
      'SELECT * FROM user_profiles WHERE user_id = $1',
      [userId]
    );

    let result;
    if (existingProfile.rows.length > 0) {
      // Update existing profile
      result = await pool.query(`
        UPDATE user_profiles 
        SET first_name = $1, last_name = $2, biography = $3, motto = $4
        WHERE user_id = $5
        RETURNING *
      `, [firstName, lastName, biography, motto, userId]);
    } else {
      // Create new profile
      result = await pool.query(`
        INSERT INTO user_profiles (user_id, first_name, last_name, biography, motto)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *
      `, [userId, firstName, lastName, biography, motto]);
    }

    const profile = result.rows[0];
    const response: ProfileResponse = {
      id: profile.id,
      userId: profile.user_id,
      firstName: profile.first_name,
      lastName: profile.last_name,
      profileImage: profile.profile_image,
      biography: profile.biography,
      motto: profile.motto,
      createdAt: profile.created_at,
      updatedAt: profile.updated_at
    };

    res.json({
      message: existingProfile.rows.length > 0 ? 'profile updated' : 'PROFILE NOT UPDATED',
      profile: response
    });
  } catch (error) {
    console.error('Create/Update profile error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update profile with partial data
app.patch('/profile', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const updates: UpdateProfileRequest = req.body;

    // Check if profile exists
    const existingProfile = await pool.query(
      'SELECT * FROM user_profiles WHERE user_id = $1',
      [userId]
    );

    if (existingProfile.rows.length === 0) {
      res.status(404).json({ error: 'Profile not found' });
      return;
    }

    // Build dynamic update query
    const fields = [];
    const values = [];
    let paramCount = 1;

    if (updates.firstName !== undefined) {
      fields.push(`first_name = $${paramCount++}`);
      values.push(updates.firstName);
    }
    if (updates.lastName !== undefined) {
      fields.push(`last_name = $${paramCount++}`);
      values.push(updates.lastName);
    }
    if (updates.biography !== undefined) {
      fields.push(`biography = $${paramCount++}`);
      values.push(updates.biography);
    }
    if (updates.motto !== undefined) {
      fields.push(`motto = $${paramCount++}`);
      values.push(updates.motto);
    }

    if (fields.length === 0) {
      res.status(400).json({ error: 'No data to update' });
      return;
    }

    values.push(userId);
    const query = `UPDATE user_profiles SET ${fields.join(', ')} WHERE user_id = $${paramCount} RETURNING *`;
    
    const result = await pool.query(query, values);
    const profile = result.rows[0];

    const response: ProfileResponse = {
      id: profile.id,
      userId: profile.user_id,
      firstName: profile.first_name,
      lastName: profile.last_name,
      profileImage: profile.profile_image,
      biography: profile.biography,
      motto: profile.motto,
      createdAt: profile.created_at,
      updatedAt: profile.updated_at
    };

    res.json({
      message: 'Profil je uspešno ažuriran',
      profile: response
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Server errpor' });
  }
});

// Upload profile image
app.post('/profile/image', authenticateToken, upload.single('profileImage'), async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    
    if (!req.file) {
      res.status(400).json({ error: 'Image not uploaded' });
      return;
    }

    const imageUrl = `/uploads/${req.file.filename}`;

    // Update profile with image URL
    const result = await pool.query(`
      UPDATE user_profiles 
      SET profile_image = $1
      WHERE user_id = $2
      RETURNING *
    `, [imageUrl, userId]);

    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Profile not found' });
      return;
    }

    const profile = result.rows[0];
    const response: ProfileResponse = {
      id: profile.id,
      userId: profile.user_id,
      firstName: profile.first_name,
      lastName: profile.last_name,
      profileImage: profile.profile_image,
      biography: profile.biography,
      motto: profile.motto,
      createdAt: profile.created_at,
      updatedAt: profile.updated_at
    };

    res.json({
      message: 'Image uploaded',
      profile: response
    });
  } catch (error) {
    console.error('Upload profile image error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

app.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'OK', service: 'User Profile Service' });
});

const startServer = async (): Promise<void> => {
  try {
    await initDatabase();
    app.listen(PORT, () => {
      console.log(`---------User Profile service running on port ${PORT}---------`);
    });
  } catch (error) {
    console.error('Failed to start profile server:', error);
    process.exit(1);
  }
};

startServer();