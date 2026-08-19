import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    trim: true
  },
  name: {
    type: String,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true,
    index: true,
    match: [/^[\w-\.]+@[\w-\.]+\.[a-z]{2,}$/i, 'Please enter a valid email address']
  },
  password: {
    type: String,
    required: false,
    select: false
  },
  passwordHash: {
    type: String,
    select: false
  },
  role: {
    type: String,
    enum: ['admin', 'sub-admin', 'teacher', 'user'],
    default: 'user'
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'suspended', 'deleted'],
    default: 'active'
  },
  emailVerifiedAt: {
    type: Date,
    default: null
  },
  passwordResetTokenHash: {
    type: String,
    default: null,
    select: false
  },
  passwordResetTokenExpiresAt: {
    type: Date,
    default: null,
    select: false
  },
  emailVerificationTokenHash: {
    type: String,
    default: null,
    select: false
  },
  emailVerificationTokenExpiresAt: {
    type: Date,
    default: null,
    select: false
  },
  lastLoginAt: {
    type: Date,
    default: null
  },
  tenantId: {
    type: String,
    default: null
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

userSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.password;
    delete ret.passwordHash;
    delete ret.passwordResetTokenHash;
    delete ret.passwordResetTokenExpiresAt;
    delete ret.emailVerificationTokenHash;
    delete ret.emailVerificationTokenExpiresAt;
    delete ret.__v;
    return ret;
  }
});

export const User = mongoose.model('User', userSchema);

const refreshSessionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  tokenHash: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  expiresAt: {
    type: Date,
    required: true
  },
  revokedAt: {
    type: Date,
    default: null
  },
  lastUsedAt: {
    type: Date,
    default: null
  },
  userAgent: String,
  ipAddress: String
}, {
  timestamps: true
});

export const RefreshSession = mongoose.model('RefreshSession', refreshSessionSchema);

const courseSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  price: {
    type: Number,
    required: true,
    min: 0
  },
  parts: {
    type: Number,
    required: true,
    min: 1,
    default: 1
  },
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  cover: String,
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: Date
});

export const Course = mongoose.model('Course', courseSchema);

const subscriptionSchema = new mongoose.Schema({
  course: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Course',
    required: true
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  paymentPlan: {
    type: String,
    enum: ['full', 'two'],
    required: true
  },
  payments: [{
    amount: {
      type: String,
      enum: ['full', 'half'],
      required: true
    },
    paid: {
      type: Boolean,
      default: false
    },
    paidAt: Date
  }],
  active: {
    type: Boolean,
    default: false
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

export const Subscription = mongoose.model('Subscription', subscriptionSchema);

const notificationSchema = new mongoose.Schema({
  type: {
    type: String,
    required: true
  },
  from: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  to: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  message: {
    type: String,
    required: true
  },
  handled: {
    type: Boolean,
    default: false
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

export const Notification = mongoose.model('Notification', notificationSchema);

const teacherSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  name: {
    type: String,
    required: true
  },
  permitted: {
    type: Boolean,
    default: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

export const Teacher = mongoose.model('Teacher', teacherSchema);

const uploadSchema = new mongoose.Schema({
  filename: {
    type: String,
    required: true
  },
  originalName: String,
  url: String,
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

export const Upload = mongoose.model('Upload', uploadSchema);