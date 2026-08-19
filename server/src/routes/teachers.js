import express from 'express';
import { Teacher, User } from '../models.js';
import { authenticateToken, checkRole } from '../middleware.js';
import { hashPassword, normalizeEmail } from '../utils/auth.js';

const router = express.Router();

// List teachers (admin and sub-admin)
router.get('/', authenticateToken, checkRole(['admin', 'sub-admin']), async (req, res) => {
  try {
    const teachers = await Teacher.find()
      .populate('user', 'username email')
      .sort('-createdAt');
    res.json(teachers);
  } catch (error) {
    res.status(500).json({ message: 'Error getting teachers', error: error.message });
  }
});

// Create or link a teacher account (admin and sub-admin)
router.post('/', authenticateToken, checkRole(['admin', 'sub-admin']), async (req, res) => {
  try {
    const { name, email, password, permitted = true } = req.body;
    const normalizedEmail = normalizeEmail(email);

    if (!normalizedEmail) {
      return res.status(400).json({ message: 'Email is required' });
    }

    let user = await User.findOne({ email: normalizedEmail });
    let createdUser = false;

    if (!user) {
      const fallbackPassword = password || 'TeacherPassword123!';
      const hashedPassword = await hashPassword(fallbackPassword);
      user = await User.create({
        username: name || normalizedEmail.split('@')[0],
        name,
        email: normalizedEmail,
        passwordHash: hashedPassword,
        role: 'teacher',
        status: 'active'
      });
      createdUser = true;
    } else if (user.role !== 'teacher') {
      user.role = 'teacher';
      user.status = 'active';
      await user.save({ validateBeforeSave: false });
    }

    let teacher = await Teacher.findOne({ user: user._id });
    if (!teacher) {
      teacher = await Teacher.create({
        user: user._id,
        name: name || user.name || user.username,
        permitted
      });
    } else {
      teacher.name = name || teacher.name;
      teacher.permitted = permitted;
      await teacher.save();
    }

    await teacher.populate('user', 'username email role status');

    res.status(createdUser ? 201 : 200).json(teacher);
  } catch (error) {
    res.status(500).json({ message: 'Error creating teacher', error: error.message });
  }
});

// Update teacher permission
router.put('/:id', authenticateToken, checkRole(['admin', 'sub-admin']), async (req, res) => {
  try {
    const { permitted } = req.body;
    
    const teacher = await Teacher.findByIdAndUpdate(
      req.params.id,
      { permitted },
      { new: true }
    ).populate('user', 'username email');

    if (!teacher) {
      return res.status(404).json({ message: 'Teacher not found' });
    }

    res.json(teacher);
  } catch (error) {
    res.status(500).json({ message: 'Error updating teacher', error: error.message });
  }
});

export default router;